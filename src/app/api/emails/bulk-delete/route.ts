import { createClient } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'
import { GmailClient } from '@/lib/gmail'

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Get the authenticated user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { emailIds } = await request.json()

    if (!emailIds || !Array.isArray(emailIds) || emailIds.length === 0) {
      return NextResponse.json({ error: 'No email IDs provided' }, { status: 400 })
    }

    console.log(`🗑️ Bulk deleting ${emailIds.length} emails for user ${user.id}`)

    // Get emails with their account information
    const { data: emails, error: fetchError } = await supabase
      .from('emails')
      .select(`
        id,
        gmail_id,
        account_id,
        connected_accounts (
          email,
          provider_token
        )
      `)
      .in('id', emailIds)
      .eq('user_id', user.id)

    if (fetchError) {
      console.error('❌ Error fetching emails:', fetchError)
      return NextResponse.json({ error: 'Failed to fetch emails' }, { status: 500 })
    }

    let successCount = 0
    let errors: string[] = []

    // Delete each email individually (simple loop approach)
    for (const email of emails) {
      try {
        // Delete from Gmail first (skip if token expired)
        if (email.connected_accounts?.provider_token && email.gmail_id) {
          try {
            const gmailClient = new GmailClient(email.connected_accounts.provider_token)
            await gmailClient.deleteMessage(email.gmail_id)
            console.log(`✅ Deleted email ${email.gmail_id} from Gmail`)
          } catch (gmailError: any) {
            // If it's an auth error, skip Gmail delete but continue with database delete
            if (gmailError.status === 401 || gmailError.code === 401) {
              console.log(`⚠️ Skipping Gmail delete for ${email.gmail_id} - token expired`)
            } else {
              console.error(`❌ Gmail delete failed for ${email.gmail_id}:`, gmailError)
              // Continue anyway - we still want to delete from our database
            }
          }
        }

        // Delete email categories from our database
        await supabase
          .from('email_categories')
          .delete()
          .eq('email_id', email.id)

        // Delete email from our database
        const { error: deleteError } = await supabase
          .from('emails')
          .delete()
          .eq('id', email.id)
          .eq('user_id', user.id)

        if (deleteError) {
          console.error(`❌ Error deleting email ${email.id} from database:`, deleteError)
          errors.push(`Failed to delete email ${email.id} from database`)
        } else {
          successCount++
          console.log(`✅ Deleted email ${email.id} from database`)
        }

      } catch (error) {
        console.error(`❌ Error deleting email ${email.id}:`, error)
        errors.push(`Failed to delete email ${email.id}: ${error}`)
      }
    }

    const response = {
      message: `Successfully deleted ${successCount} out of ${emails.length} emails`,
      successCount,
      totalCount: emails.length,
      errors: errors.length > 0 ? errors : undefined
    }

    return NextResponse.json(response)

  } catch (error) {
    console.error('❌ Bulk delete error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}