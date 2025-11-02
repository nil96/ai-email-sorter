import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { GmailClient } from '@/lib/gmail'

export async function POST(request: NextRequest) {
  try {
    const { emailId } = await request.json()

    if (!emailId) {
      return NextResponse.json({ error: 'Email ID is required' }, { status: 400 })
    }

    const supabase = await createClient()

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get the user's session to access the Google access token
    const { data: { session } } = await supabase.auth.getSession()
    
    if (!session?.provider_token) {
      return NextResponse.json({ error: 'No Google access token found' }, { status: 400 })
    }

    // Get the email from database to get gmail_id
    const { data: email, error: emailError } = await supabase
      .from('emails')
      .select('gmail_id')
      .eq('id', emailId)
      .eq('user_id', user.id)
      .single()

    if (emailError || !email) {
      return NextResponse.json({ error: 'Email not found' }, { status: 404 })
    }

    // Initialize Gmail client and archive the email
    const gmail = new GmailClient(session.provider_token)
    await gmail.archiveMessage(email.gmail_id)

    // Update the email status in database
    const { error: updateError } = await supabase
      .from('emails')
      .update({ processed_at: new Date().toISOString() })
      .eq('id', emailId)

    if (updateError) {
      console.error('Error updating email status:', updateError)
      return NextResponse.json({ error: 'Failed to update email status' }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: 'Email archived successfully' })

  } catch (error) {
    console.error('Error archiving email:', error)
    return NextResponse.json({ 
      error: 'Failed to archive email',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}