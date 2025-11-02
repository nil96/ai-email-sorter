import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { GmailClient } from '@/lib/gmail'
import { getEmailFetchLimit, EMAIL_CONFIG } from '@/config/email.config'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get query parameters
    const { searchParams } = new URL(request.url)
    
    // Get connected accounts for this user
    const { data: accounts, error: accountsError } = await supabase
      .from('connected_accounts')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)

    if (accountsError || !accounts || accounts.length === 0) {
      return NextResponse.json({ 
        error: 'No connected Gmail accounts found. Please connect a Gmail account first.'
      }, { status: 400 })
    }

    let allEmails: any[] = []
    let processedAccounts = 0
    let accountStats: any[] = []

    // Process each connected account
    for (const account of accounts) {
      try {
        // Get fresh token from current session if this is the primary account
        let accessToken = account.provider_token
        
        if (account.is_primary) {
          const { data: { session } } = await supabase.auth.getSession()
          if (session?.provider_token) {
            accessToken = session.provider_token
            
            // Update the stored token
            await supabase
              .from('connected_accounts')
              .update({ 
                provider_token: session.provider_token,
                token_expires_at: session.expires_at ? new Date(session.expires_at * 1000).toISOString() : null
              })
              .eq('id', account.id)
          }
        }

        if (!accessToken) {
          console.log(`No access token for account: ${account.email}`)
          continue
        }

        console.log(`Processing emails for account: ${account.email}`)

        // Initialize Gmail client with the account's token
        const gmail = new GmailClient(accessToken)
        
        // Fetch emails from Gmail
        const emailLimit = getEmailFetchLimit()
        console.log(`📧 Fetching up to ${emailLimit} emails for ${account.email}`)
        const messages = await gmail.getMessages(emailLimit)

        // Prepare emails for insertion
        const emailsToInsert = messages.map(message => ({
          user_id: user.id,
          account_id: account.id,
          gmail_id: message.id,
          message_id: message.messageId,
          thread_id: message.threadId,
          subject: message.subject,
          sender: message.sender,
          recipient: message.recipient,
          content: message.content,
          html_content: message.htmlContent,
          email_date: message.date ? new Date(message.date).toISOString() : null,
        }))

        // Insert emails, handling duplicates
        const { data: insertedEmails, error: insertError } = await supabase
          .from('emails')
          .upsert(emailsToInsert, { 
            onConflict: 'gmail_id',
            ignoreDuplicates: true 
          })
          .select()

        if (insertError) {
          console.error(`Error inserting emails for ${account.email}:`, insertError)
          
          // Track failed account
          accountStats.push({
            email: account.email,
            emailsImported: 0,
            emailsArchived: 0,
            archiveErrors: 0,
            success: false,
            error: 'Database insertion failed'
          })
        } else {
          console.log(`Processed ${messages.length} emails for ${account.email}`)
          
          // Archive emails on Gmail after successful import
          let archivedCount = 0
          let archiveErrors = 0
          
          for (const message of messages) {
            try {
              await gmail.archiveMessage(message.id)
              archivedCount++
              console.log(`✅ Archived email: ${message.subject} (${message.id})`)
            } catch (archiveError) {
              archiveErrors++
              console.error(`❌ Failed to archive email ${message.id}:`, archiveError)
              // Continue with other emails even if one archive fails
            }
          }
          
          console.log(`📧 Archive results for ${account.email}: ${archivedCount} archived, ${archiveErrors} failed`)
          
          // Track account statistics
          accountStats.push({
            email: account.email,
            emailsImported: messages.length,
            emailsArchived: archivedCount,
            archiveErrors: archiveErrors,
            success: true
          })
          
          allEmails.push(...(insertedEmails || []))
          processedAccounts++
        }

      } catch (accountError) {
        console.error(`Error processing account ${account.email}:`, accountError)
        
        // Track failed account
        accountStats.push({
          email: account.email,
          emailsImported: 0,
          emailsArchived: 0,
          archiveErrors: 0,
          success: false,
          error: accountError instanceof Error ? accountError.message : 'Unknown error'
        })
        
        // Continue with other accounts
      }
      
      // Add delay between accounts to respect rate limits
      if (processedAccounts < accounts.length) {
        await new Promise(resolve => setTimeout(resolve, EMAIL_CONFIG.DELAY_BETWEEN_ACCOUNTS_MS))
      }
    }

    if (processedAccounts === 0) {
      return NextResponse.json({ 
        error: 'Failed to process any accounts. Check your Gmail connections.'
      }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      accountsProcessed: processedAccounts,
      totalAccounts: accounts.length,
      emailsFetched: allEmails.length,
      accountStats: accountStats,
      summary: {
        totalEmailsImported: accountStats.reduce((sum, stat) => sum + stat.emailsImported, 0),
        totalEmailsArchived: accountStats.reduce((sum, stat) => sum + stat.emailsArchived, 0),
        totalArchiveErrors: accountStats.reduce((sum, stat) => sum + stat.archiveErrors, 0)
      }
    })

  } catch (error) {
    console.error('Error fetching emails:', error)
    return NextResponse.json({ 
      error: 'Failed to fetch emails',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}