import { createClient } from '@/lib/supabase-server'
import { summarizeEmail } from '@/lib/openai'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  console.log('📝 Starting email summarization for ID:', id)

  try {
    const supabase = await createClient()
    
    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      console.error('❌ Authentication error:', userError)
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    console.log('👤 Generating summary for user:', user.email)

    // Get the specific email for the user
    const { data: email, error: emailError } = await supabase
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
      .eq('id', id)
      .single()

    if (emailError || !email) {
      console.error('❌ Email not found or access denied:', emailError)
      return NextResponse.json({ error: 'Email not found or access denied' }, { status: 404 })
    }

    console.log('📧 Found email:', email.subject)

    // Check if summary already exists
    if (email.ai_summary && typeof email.ai_summary === 'object' && email.ai_summary.summary) {
      console.log('✅ Summary already exists, returning cached version')
      return NextResponse.json({
        success: true,
        summary: email.ai_summary,
        cached: true,
        message: 'Summary retrieved from cache'
      })
    }

    // Generate new summary using OpenAI
    console.log('🤖 Generating new summary with OpenAI...')
    
    const summaryResult = await summarizeEmail(
      email.subject || 'No Subject',
      email.content || 'No content available'
    )

    console.log('🤖 OpenAI summary result:', summaryResult)

    // Prepare the summary object with additional metadata
    const summaryData = {
      ...summaryResult,
      generatedAt: new Date().toISOString(),
      emailId: email.id
    }

    // Update the email with the generated summary
    const { error: updateError } = await supabase
      .from('emails')
      .update({ ai_summary: summaryData })
      .eq('id', id)

    if (updateError) {
      console.error('❌ Failed to save summary to database:', updateError)
      // Still return the summary even if saving fails
      return NextResponse.json({
        success: true,
        summary: summaryData,
        cached: false,
        warning: 'Summary generated but not saved to database',
        message: 'Summary generated successfully'
      })
    }

    console.log('✅ Summary generated and saved successfully')

    return NextResponse.json({
      success: true,
      summary: summaryData,
      cached: false,
      message: 'Summary generated and saved successfully'
    })

  } catch (error) {
    console.error('❌ Email summarization error:', error)
    return NextResponse.json(
      { 
        error: 'Failed to generate email summary',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}