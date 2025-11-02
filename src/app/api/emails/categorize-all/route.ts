import { createClient } from '@/lib/supabase-server'
import { categorizeEmail, type Category, type EmailData } from '@/lib/openai'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  console.log('🤖 Starting categorize-all process...')

  try {
    const supabase = await createClient()
    
    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      console.error('❌ Authentication error:', userError)
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    console.log('👤 Processing categorization for user:', user.email)

    // Get user's categories
    const { data: categories, error: categoriesError } = await supabase
      .from('categories')
      .select('id, name, description')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })

    if (categoriesError) {
      console.error('❌ Failed to fetch categories:', categoriesError)
      return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 })
    }

    if (!categories || categories.length === 0) {
      console.log('⚠️ No categories found for user')
      return NextResponse.json({ 
        error: 'No categories found. Please create categories first.' 
      }, { status: 400 })
    }

    console.log('📂 Found categories:', categories.map(c => c.name))

    // Get all emails for the user (from connected accounts)
    const { data: emails, error: emailsError } = await supabase
      .from('emails')
      .select(`
        id,
        subject,
        sender,
        content,
        connected_accounts!inner(user_id)
      `)
      .eq('connected_accounts.user_id', user.id)
      .order('created_at', { ascending: true })

    if (emailsError) {
      console.error('❌ Failed to fetch emails:', emailsError)
      return NextResponse.json({ error: 'Failed to fetch emails' }, { status: 500 })
    }

    if (!emails || emails.length === 0) {
      console.log('⚠️ No emails found for user')
      return NextResponse.json({ 
        message: 'No emails found to categorize',
        stats: { processed: 0, categorized: 0, failed: 0 }
      })
    }

    console.log(`📧 Found ${emails.length} emails to categorize`)

    // Process emails in batches to avoid overwhelming OpenAI API
    const batchSize = 5
    const results = {
      processed: 0,
      categorized: 0,
      failed: 0,
      errors: [] as string[]
    }

    for (let i = 0; i < emails.length; i += batchSize) {
      const batch = emails.slice(i, i + batchSize)
      console.log(`🔄 Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(emails.length / batchSize)}`)

      // Process batch in parallel
      const batchPromises = batch.map(async (email) => {
        try {
          results.processed++
          
          const emailData: EmailData = {
            id: email.id,
            subject: email.subject || '',
            sender: email.sender || '',
            content: email.content || ''
          }

          // Call OpenAI for categorization
          const categorizationResult = await categorizeEmail(emailData, categories as Category[])

          if (!categorizationResult.success || categorizationResult.categoryIds.length === 0) {
            console.log(`⚠️ No categories suggested for email: ${email.subject}`)
            return { email: email.id, success: false, error: categorizationResult.error }
          }

          // Remove existing categories for this email
          const { error: deleteError } = await supabase
            .from('email_categories')
            .delete()
            .eq('email_id', email.id)

          if (deleteError) {
            console.error(`❌ Failed to delete existing categories for email ${email.id}:`, deleteError)
            return { email: email.id, success: false, error: 'Failed to delete existing categories' }
          }

          // Insert new categories
          const categoryInserts = categorizationResult.categoryIds.map(categoryId => ({
            email_id: email.id,
            category_id: categoryId
          }))

          const { error: insertError } = await supabase
            .from('email_categories')
            .insert(categoryInserts)

          if (insertError) {
            console.error(`❌ Failed to insert categories for email ${email.id}:`, insertError)
            return { email: email.id, success: false, error: 'Failed to insert categories' }
          }

          console.log(`✅ Email categorized: ${email.subject} → [${categorizationResult.categoryIds.join(', ')}]`)
          results.categorized++
          
          return { email: email.id, success: true, categories: categorizationResult.categoryIds }

        } catch (error) {
          console.error(`❌ Failed to process email ${email.id}:`, error)
          results.failed++
          return { 
            email: email.id, 
            success: false, 
            error: error instanceof Error ? error.message : 'Unknown error' 
          }
        }
      })

      // Wait for batch to complete
      const batchResults = await Promise.all(batchPromises)
      
      // Collect errors
      batchResults.forEach(result => {
        if (!result.success && result.error) {
          results.errors.push(result.error)
        }
      })

      // Small delay between batches to respect rate limits
      if (i + batchSize < emails.length) {
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
    }

    console.log('🎉 Categorization complete:', results)

    return NextResponse.json({
      success: true,
      message: 'Email categorization completed',
      stats: {
        totalEmails: emails.length,
        processed: results.processed,
        categorized: results.categorized,
        failed: results.failed,
        uncategorized: results.processed - results.categorized
      },
      errors: results.errors.slice(0, 5) // Return only first 5 errors
    })

  } catch (error) {
    console.error('❌ Categorize-all error:', error)
    return NextResponse.json(
      { error: 'Internal server error during categorization' },
      { status: 500 }
    )
  }
}