import { createClient } from '@/lib/supabase-server'
import { summarizeEmail } from '@/lib/openai'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  console.log('📝 Starting bulk AI summarization...')

  try {
    const supabase = await createClient()
    
    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      console.error('❌ Authentication error:', userError)
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    console.log('👤 Bulk summarizing for user:', user.email)

    // Get all emails without summaries
    const { data: emails, error: emailsError } = await supabase
      .from('emails')
      .select(`
        id,
        subject,
        sender,
        content,
        ai_summary,
        connected_accounts!inner(user_id)
      `)
      .eq('connected_accounts.user_id', user.id)
      .is('ai_summary', null)
      .order('email_date', { ascending: false })

    if (emailsError) {
      console.error('❌ Failed to fetch emails:', emailsError)
      return NextResponse.json({ error: 'Failed to fetch emails' }, { status: 500 })
    }

    if (!emails || emails.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No emails found that need summarization',
        stats: {
          total: 0,
          processed: 0,
          succeeded: 0,
          failed: 0,
          skipped: 0
        }
      })
    }

    console.log(`📊 Found ${emails.length} emails to summarize`)

    // Initialize stats
    const stats = {
      total: emails.length,
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: 0
    }

    const batchSize = 5 // Process 5 emails at a time to respect API limits
    const delayBetweenBatches = 1000 // 1 second delay between batches

    // Process emails in batches
    for (let i = 0; i < emails.length; i += batchSize) {
      const batch = emails.slice(i, i + batchSize)
      
      console.log(`🔄 Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(emails.length / batchSize)} (${batch.length} emails)`)

      // Process batch in parallel
      const batchPromises = batch.map(async (email) => {
        try {
          console.log(`📝 Summarizing email: ${email.subject?.substring(0, 50)}...`)
          
          // Prepare content for summarization
          let contentToSummarize = ''
          
          if (email.content && email.content.trim().length > 0) {
            contentToSummarize = email.content
          } else {
            // For emails with no content, use subject and sender info
            contentToSummarize = `Subject: ${email.subject || 'No Subject'}\nFrom: ${email.sender || 'Unknown Sender'}\n\nThis email appears to have no body content.`
          }

          // Generate AI summary
          const summary = await summarizeEmail(contentToSummarize, email.subject || 'No Subject')
          
          // Create summary data structure
          const summaryData = {
            summary: summary.summary,
            keyPoints: summary.keyPoints,
            actionRequired: summary.actionRequired,
            sentiment: summary.sentiment,
            generatedAt: new Date().toISOString(),
            emailId: email.id
          }

          // Update email with summary
          const { error: updateError } = await supabase
            .from('emails')
            .update({ ai_summary: summaryData })
            .eq('id', email.id)

          if (updateError) {
            console.error(`❌ Failed to save summary for email ${email.id}:`, updateError)
            stats.failed++
            return { success: false, reason: 'Database save failed' }
          }

          stats.succeeded++
          console.log(`✅ Successfully summarized email ${email.id}`)
          return { success: true }

        } catch (error) {
          console.error(`❌ Failed to summarize email ${email.id}:`, error)
          stats.failed++
          return { success: false, reason: error instanceof Error ? error.message : 'Unknown error' }
        } finally {
          stats.processed++
        }
      })

      // Wait for batch to complete
      await Promise.all(batchPromises)

      // Add delay between batches (except for the last batch)
      if (i + batchSize < emails.length) {
        console.log(`⏳ Waiting ${delayBetweenBatches}ms before next batch...`)
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches))
      }
    }

    console.log('✅ Bulk summarization completed:', stats)

    // Generate success message
    const message = stats.succeeded === emails.length 
      ? `🎉 All ${stats.succeeded} emails summarized successfully!`
      : `📊 Bulk summarization completed: ${stats.succeeded} succeeded, ${stats.failed} failed, ${stats.skipped} skipped`

    return NextResponse.json({
      success: true,
      message,
      stats,
      details: {
        totalEmails: stats.total,
        successfulSummaries: stats.succeeded,
        failedSummaries: stats.failed,
        skippedEmails: stats.skipped
      }
    })

  } catch (error) {
    console.error('❌ Bulk summarization error:', error)
    return NextResponse.json(
      { 
        error: 'Failed to generate bulk summaries', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      }, 
      { status: 500 }
    )
  }
}