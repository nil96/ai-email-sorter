import { createClient } from '@/lib/supabase-server'
import { categorizeEmail, type Category, type EmailData } from '@/lib/openai'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  console.log('🤖 Starting categorize-selected process...')

  try {
    const body = await request.json()
    const { emailIds } = body

    if (!emailIds || !Array.isArray(emailIds) || emailIds.length === 0) {
      return NextResponse.json({ error: 'Email IDs are required' }, { status: 400 })
    }

    console.log(`📧 Processing ${emailIds.length} selected emails`)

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

    // Get selected emails for the user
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
      .in('id', emailIds)

    if (emailsError) {
      console.error('❌ Failed to fetch emails:', emailsError)
      return NextResponse.json({ error: 'Failed to fetch emails' }, { status: 500 })
    }

    if (!emails || emails.length === 0) {
      console.log('⚠️ No emails found for the provided IDs')
      return NextResponse.json({ 
        error: 'No emails found for the provided IDs'
      }, { status: 404 })
    }

    console.log(`📧 Found ${emails.length} emails to categorize`)

    // Process selected emails
    const results = {
      processed: 0,
      categorized: 0,
      failed: 0,
      errors: [] as string[]
    }

    // Process emails in parallel (since this is a smaller set)
    const emailPromises = emails.map(async (email) => {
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
          return { 
            email: email.id, 
            subject: email.subject,
            success: false, 
            error: categorizationResult.error || 'No suitable categories found'
          }
        }

        // Remove existing categories for this email
        const { error: deleteError } = await supabase
          .from('email_categories')
          .delete()
          .eq('email_id', email.id)

        if (deleteError) {
          console.error(`❌ Failed to delete existing categories for email ${email.id}:`, deleteError)
          return { 
            email: email.id, 
            subject: email.subject,
            success: false, 
            error: 'Failed to delete existing categories' 
          }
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
          return { 
            email: email.id, 
            subject: email.subject,
            success: false, 
            error: 'Failed to insert categories' 
          }
        }

        console.log(`✅ Email categorized: ${email.subject} → [${categorizationResult.categoryIds.join(', ')}]`)
        results.categorized++
        
        return { 
          email: email.id, 
          subject: email.subject,
          success: true, 
          categories: categorizationResult.categoryIds,
          reasoning: categorizationResult.reasoning
        }

      } catch (error) {
        console.error(`❌ Failed to process email ${email.id}:`, error)
        results.failed++
        return { 
          email: email.id, 
          subject: email.subject || 'Unknown',
          success: false, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        }
      }
    })

    // Wait for all emails to be processed
    const emailResults = await Promise.all(emailPromises)
    
    // Collect errors and successful categorizations
    const successfulCategorizations = emailResults.filter(result => result.success)
    const failedCategorizations = emailResults.filter(result => !result.success)

    failedCategorizations.forEach(result => {
      if (result.error) {
        results.errors.push(`${result.subject}: ${result.error}`)
      }
    })

    console.log('🎉 Selected emails categorization complete:', results)

    return NextResponse.json({
      success: true,
      message: `Categorized ${results.categorized} of ${emailIds.length} selected emails`,
      stats: {
        requested: emailIds.length,
        found: emails.length,
        processed: results.processed,
        categorized: results.categorized,
        failed: results.failed,
        uncategorized: results.processed - results.categorized
      },
      results: {
        successful: successfulCategorizations.map(r => ({
          email: r.email,
          subject: r.subject,
          categories: r.categories,
          reasoning: r.reasoning
        })),
        failed: failedCategorizations.map(r => ({
          email: r.email,
          subject: r.subject,
          error: r.error
        }))
      },
      errors: results.errors.slice(0, 10) // Return first 10 errors
    })

  } catch (error) {
    console.error('❌ Categorize-selected error:', error)
    return NextResponse.json(
      { error: 'Internal server error during categorization' },
      { status: 500 }
    )
  }
}