import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { openaiClient } from '@/lib/openai'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { emailId } = await request.json()

    if (!emailId) {
      return NextResponse.json({ 
        error: 'Email ID is required' 
      }, { status: 400 })
    }

    // Get the email
    const { data: email, error: emailError } = await supabase
      .from('emails')
      .select('*')
      .eq('id', emailId)
      .eq('user_id', user.id)
      .single()

    if (emailError || !email) {
      return NextResponse.json({ 
        error: 'Email not found' 
      }, { status: 404 })
    }

    // Get user's categories
    const { data: categories } = await supabase
      .from('categories')
      .select('name')
      .eq('user_id', user.id)

    const categoryNames = categories?.map(c => c.name) || ['Other']

    console.log('🤖 Processing email with AI:', email.subject)

    // Generate AI summary and categorization
    const [summary, categorization, embedding] = await Promise.all([
      openaiClient.summarizeEmail(email.subject, email.content),
      openaiClient.categorizeEmail(email.subject, email.content, categoryNames),
      openaiClient.generateEmbedding(`${email.subject} ${email.content}`)
    ])

    console.log('✅ AI processing complete:', {
      category: categorization.category,
      confidence: categorization.confidence,
      summaryLength: summary.summary.length
    })

    // Find the category ID
    let categoryId = null
    if (categorization.category !== 'Other') {
      const { data: category } = await supabase
        .from('categories')
        .select('id')
        .eq('name', categorization.category)
        .eq('user_id', user.id)
        .single()
      
      categoryId = category?.id || null
    }

    // Update email with AI results
    const { data: updatedEmail, error: updateError } = await supabase
      .from('emails')
      .update({
        category_id: categoryId,
        ai_summary: JSON.stringify({
          summary: summary.summary,
          keyPoints: summary.keyPoints,
          actionRequired: summary.actionRequired,
          sentiment: summary.sentiment,
          categorization: {
            category: categorization.category,
            confidence: categorization.confidence,
            reasoning: categorization.reasoning
          }
        }),
        embedding: embedding,
        processed_at: new Date().toISOString()
      })
      .eq('id', emailId)
      .select()
      .single()

    if (updateError) {
      console.error('Email update error:', updateError)
      return NextResponse.json({ 
        error: 'Failed to update email with AI results' 
      }, { status: 500 })
    }

    return NextResponse.json({ 
      message: 'Email processed successfully',
      summary,
      categorization,
      email: updatedEmail
    })

  } catch (error) {
    console.error('AI processing error:', error)
    return NextResponse.json({ 
      error: 'AI processing failed' 
    }, { status: 500 })
  }
}