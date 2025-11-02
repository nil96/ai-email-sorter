import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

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
    const accountId = searchParams.get('account_id')

    // Build query to get emails with categories and account information
    const { data: emails, error } = await supabase
      .from('emails')
      .select(`
        *,
        connected_accounts!emails_account_id_fkey (
          id,
          email,
          display_name,
          is_primary
        )
      `)
      .eq('user_id', user.id)
      .order('email_date', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Emails fetch error:', error)
      return NextResponse.json({ 
        error: 'Failed to fetch emails' 
      }, { status: 500 })
    }

    // Get categories for all emails
    const emailIds = emails?.map(email => email.id) || []
    
    const { data: emailCategories } = await supabase
      .from('email_categories')
      .select(`
        email_id,
        categories (
          id,
          name,
          description,
          color
        )
      `)
      .in('email_id', emailIds)

    // Group categories by email
    const categoriesByEmail = emailCategories?.reduce((acc: any, item) => {
      if (!acc[item.email_id]) {
        acc[item.email_id] = []
      }
      acc[item.email_id].push(item.categories)
      return acc
    }, {}) || {}

    // Parse AI summaries and add account context + categories
    const emailsWithParsedData = emails?.map(email => ({
      ...email,
      categories: categoriesByEmail[email.id] || [],
      ai_summary: email.ai_summary ? (
        typeof email.ai_summary === 'string' ? JSON.parse(email.ai_summary) : email.ai_summary
      ) : null,
      ai_categorization: email.ai_categorization ? (
        typeof email.ai_categorization === 'string' ? JSON.parse(email.ai_categorization) : email.ai_categorization
      ) : null,
      account: email.connected_accounts ? {
        id: email.connected_accounts.id,
        email: email.connected_accounts.email,
        display_name: email.connected_accounts.display_name,
        is_primary: email.connected_accounts.is_primary
      } : null
    })) || []

    // Get summary by account
    const accountSummary = emailsWithParsedData.reduce((acc: any, email) => {
      const accountEmail = email.account?.email || 'Unknown'
      if (!acc[accountEmail]) {
        acc[accountEmail] = {
          account: email.account,
          count: 0,
          processed: 0,
          categorized: 0
        }
      }
      acc[accountEmail].count++
      if (email.processed_at) acc[accountEmail].processed++
      if (email.categories && email.categories.length > 0) acc[accountEmail].categorized++
      return acc
    }, {})

    return NextResponse.json({ 
      emails: emailsWithParsedData,
      count: emailsWithParsedData.length,
      accountSummary
    })

  } catch (error) {
    console.error('Emails API error:', error)
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 })
  }
}