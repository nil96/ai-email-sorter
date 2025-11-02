import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get all connected accounts for the user
    const { data: accounts, error } = await supabase
      .from('connected_accounts')
      .select('*')
      .eq('user_id', user.id)
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Error fetching connected accounts:', error)
      return NextResponse.json({ error: 'Failed to fetch accounts' }, { status: 500 })
    }

    return NextResponse.json({ accounts: accounts || [] })
  } catch (error) {
    console.error('Error in accounts API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { email, display_name, is_primary = false } = body

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    // Check if user already has this email connected
    const { data: existingAccount } = await supabase
      .from('connected_accounts')
      .select('*')
      .eq('user_id', user.id)
      .eq('email', email)
      .single()

    if (existingAccount) {
      return NextResponse.json({ error: 'Email already connected' }, { status: 400 })
    }

    // If setting as primary, make sure no other account is primary for this user
    if (is_primary) {
      await supabase
        .from('connected_accounts')
        .update({ is_primary: false })
        .eq('user_id', user.id)
    }

    // Create connected account
    const { data: account, error } = await supabase
      .from('connected_accounts')
      .insert({
        user_id: user.id,
        email,
        display_name,
        is_primary,
        is_active: true
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating connected account:', error)
      return NextResponse.json({ error: 'Failed to connect account' }, { status: 500 })
    }

    return NextResponse.json({ account })
  } catch (error) {
    console.error('Error in accounts POST API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}