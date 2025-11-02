import { createClient } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Get the authenticated user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { emailId, categoryId, action } = await request.json()

    if (!emailId || !action) {
      return NextResponse.json({ error: 'Email ID and action are required' }, { status: 400 })
    }

    console.log(`📧 Multi-category ${action}: Email ${emailId} → Category ${categoryId}`)

    if (action === 'add') {
      if (!categoryId) {
        return NextResponse.json({ error: 'Category ID required for add action' }, { status: 400 })
      }

      // Check if email belongs to user
      const { data: emailCheck } = await supabase
        .from('emails')
        .select('id')
        .eq('id', emailId)
        .eq('user_id', user.id)
        .single()

      if (!emailCheck) {
        return NextResponse.json({ error: 'Email not found or access denied' }, { status: 404 })
      }

      // Add category (ignore if already exists due to UNIQUE constraint)
      const { error } = await supabase
        .from('email_categories')
        .upsert({ email_id: emailId, category_id: categoryId })

      if (error) {
        console.error('❌ Database error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      // Update processed_at timestamp
      await supabase
        .from('emails')
        .update({ processed_at: new Date().toISOString() })
        .eq('id', emailId)

    } else if (action === 'remove') {
      if (!categoryId) {
        return NextResponse.json({ error: 'Category ID required for remove action' }, { status: 400 })
      }

      // Remove specific category
      const { error } = await supabase
        .from('email_categories')
        .delete()
        .eq('email_id', emailId)
        .eq('category_id', categoryId)

      if (error) {
        console.error('❌ Database error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

    } else if (action === 'removeAll') {
      // Remove all categories from email
      const { error } = await supabase
        .from('email_categories')
        .delete()
        .eq('email_id', emailId)

      if (error) {
        console.error('❌ Database error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      // Clear processed_at timestamp
      await supabase
        .from('emails')
        .update({ processed_at: null })
        .eq('id', emailId)

    } else {
      return NextResponse.json({ error: 'Invalid action. Use: add, remove, or removeAll' }, { status: 400 })
    }

    console.log('✅ Multi-category operation completed successfully')
    
    return NextResponse.json({ 
      success: true,
      action,
      emailId,
      categoryId
    })

  } catch (error) {
    console.error('❌ Multi-category operation error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}