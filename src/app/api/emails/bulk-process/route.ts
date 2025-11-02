import { createClient } from '@/lib/supabase-server'
import { openaiClient } from '@/lib/openai'
import { GmailClient } from '@/lib/gmail'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    console.log('🔄 Starting bulk email processing...')
    
    // Get authenticated user
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      console.log('❌ Authentication failed:', authError)
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get processing options from request
    const { 
      batchSize = 10, 
      archiveAfterProcessing = false,
      categoryFilter = null 
    } = await request.json()

    // Get unprocessed emails from database
    let query = supabase
      .from('emails')
      .select(`
        *,
        categories (
          id,
          name,
          description
        )
      `)
      .eq('user_id', user.id)
      .is('processed_at', null)
      .order('created_at', { ascending: false })
      .limit(batchSize)

    if (categoryFilter) {
      query = query.eq('category_id', categoryFilter)
    }

    const { data: unprocessedEmails, error: fetchError } = await query

    if (fetchError) {
      console.log('❌ Failed to fetch unprocessed emails:', fetchError)
      return NextResponse.json({ error: 'Failed to fetch emails' }, { status: 500 })
    }

    if (!unprocessedEmails || unprocessedEmails.length === 0) {
      return NextResponse.json({ 
        message: 'No unprocessed emails found',
        processed: 0,
        archived: 0
      })
    }

    console.log(`📧 Found ${unprocessedEmails.length} emails to process`)

    // Get all available categories for AI processing
    const { data: categories, error: categoriesError } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', user.id)

    if (categoriesError || !categories || categories.length === 0) {
      return NextResponse.json({ 
        error: 'No categories found. Please create categories first.' 
      }, { status: 400 })
    }

    // Process emails in parallel (with rate limiting)
    const processedResults = []
    const archivedResults = []
    const batchPromises = []

    // Process in smaller batches to avoid rate limits
    const CONCURRENT_BATCH_SIZE = 3
    
    for (let i = 0; i < unprocessedEmails.length; i += CONCURRENT_BATCH_SIZE) {
      const batch = unprocessedEmails.slice(i, i + CONCURRENT_BATCH_SIZE)
      
      const batchPromise = Promise.all(
        batch.map(async (email) => {
          try {
            console.log(`🤖 Processing email: ${email.subject}`)

            // Step 1: AI Categorization and Summarization
            const [categorization, summary] = await Promise.all([
              openaiClient.categorizeEmail(email.subject, email.content, categories.map(c => c.name)),
              openaiClient.summarizeEmail(email.subject, email.content)
            ])

            console.log(`📂 Categorized as: ${categorization.category}`)
            console.log(`📝 Generated summary`)

            // Step 2: Generate embeddings for search
            const embedding = await openaiClient.generateEmbedding(email.content)
            console.log(`🔍 Generated embeddings`)

            // Step 3: Find matching category
            const matchingCategory = categories.find(cat => 
              cat.name.toLowerCase() === categorization.category.toLowerCase()
            )

            // Step 4: Update email in database
            const { error: updateError } = await supabase
              .from('emails')
              .update({
                category_id: matchingCategory?.id || null,
                ai_summary: summary,
                ai_categorization: categorization,
                embedding: embedding,
                processed_at: new Date().toISOString()
              })
              .eq('id', email.id)

            if (updateError) {
              console.log(`❌ Failed to update email ${email.id}:`, updateError)
              throw updateError
            }

            processedResults.push({
              emailId: email.id,
              subject: email.subject,
              category: categorization.category,
              confidence: categorization.confidence
            })

            // Step 4: Archive in Gmail if requested (disabled for now)
            // if (archiveAfterProcessing && email.gmail_id) {
            //   try {
            //     const gmail = new GmailClient(accessToken) // Need to get access token
            //     await gmail.archiveMessage(email.gmail_id)
            //     archivedResults.push(email.id)
            //     console.log(`📦 Archived email in Gmail: ${email.subject}`)
            //   } catch (archiveError) {
            //     console.log(`⚠️ Failed to archive email ${email.id}:`, archiveError)
            //     // Continue processing even if archiving fails
            //   }
            // }

            return { success: true, emailId: email.id }
          } catch (error) {
            console.log(`❌ Failed to process email ${email.id}:`, error)
            return { success: false, emailId: email.id, error: error.message }
          }
        })
      )

      batchPromises.push(batchPromise)

      // Add delay between batches to respect rate limits
      if (i + CONCURRENT_BATCH_SIZE < unprocessedEmails.length) {
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
    }

    // Wait for all batches to complete
    const allResults = await Promise.all(batchPromises)
    const flatResults = allResults.flat()

    const successCount = flatResults.filter(r => r.success).length
    const failureCount = flatResults.filter(r => !r.success).length

    console.log(`✅ Bulk processing complete: ${successCount} successful, ${failureCount} failed`)

    return NextResponse.json({
      success: true,
      message: `Processed ${successCount} emails successfully`,
      processed: successCount,
      failed: failureCount,
      archived: archivedResults.length,
      results: processedResults,
      errors: flatResults.filter(r => !r.success)
    })

  } catch (error) {
    console.error('❌ Bulk processing error:', error)
    return NextResponse.json({ 
      error: 'Failed to process emails in bulk',
      details: error.message 
    }, { status: 500 })
  }
}