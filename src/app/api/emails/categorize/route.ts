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

    const { emailId, categoryId, action = 'toggle' } = await request.json()

    if (!emailId) {
      return NextResponse.json({ error: 'Email ID is required' }, { status: 400 })
    }

    // Verify email belongs to user
    const { data: emailCheck } = await supabase
      .from('emails')
      .select('id')
      .eq('id', emailId)
      .eq('user_id', user.id)
      .single()

    if (!emailCheck) {
      return NextResponse.json({ error: 'Email not found or access denied' }, { status: 404 })
    }

    if (action === 'add' && categoryId) {
      console.log(`📧 Adding category: Email ${emailId} → Category ${categoryId}`)
      
      // Add category to email (ignore if already exists)
      const { error } = await supabase
        .from('email_categories')
        .upsert({ email_id: emailId, category_id: categoryId })

      if (error) {
        console.error('❌ Database error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      // Update processed timestamp
      await supabase
        .from('emails')
        .update({ processed_at: new Date().toISOString() })
        .eq('id', emailId)

    } else if (action === 'remove' && categoryId) {
      console.log(`📧 Removing category: Email ${emailId} ← Category ${categoryId}`)
      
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
      console.log(`📧 Removing all categories: Email ${emailId}`)
      
      // Remove all categories from email
      const { error } = await supabase
        .from('email_categories')
        .delete()
        .eq('email_id', emailId)

      if (error) {
        console.error('❌ Database error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      // Clear processed timestamp
      await supabase
        .from('emails')
        .update({ processed_at: null })
        .eq('id', emailId)

    } else if (action === 'toggle' && categoryId) {
      // Check if category exists for this email
      const { data: existing } = await supabase
        .from('email_categories')
        .select('id')
        .eq('email_id', emailId)
        .eq('category_id', categoryId)
        .single()

      if (existing) {
        // Remove if exists
        await supabase
          .from('email_categories')
          .delete()
          .eq('email_id', emailId)
          .eq('category_id', categoryId)
        console.log(`📧 Toggled OFF: Email ${emailId} ← Category ${categoryId}`)
      } else {
        // Add if doesn't exist
        await supabase
          .from('email_categories')
          .insert({ email_id: emailId, category_id: categoryId })
        
        await supabase
          .from('emails')
          .update({ processed_at: new Date().toISOString() })
          .eq('id', emailId)
        console.log(`📧 Toggled ON: Email ${emailId} → Category ${categoryId}`)
      }
    } else {
      return NextResponse.json({ error: 'Invalid action or missing categoryId' }, { status: 400 })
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