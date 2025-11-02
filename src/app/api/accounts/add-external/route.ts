import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    const { target_user_id, email, display_name, access_token, refresh_token } = body

    if (!target_user_id || !email || !access_token) {
      return NextResponse.json({ 
        error: 'Missing required fields' 
      }, { status: 400 })
    }

    // Verify the target user exists (security check)
    const { data: targetUser, error: userError } = await supabase.auth.admin.getUserById(target_user_id)
    if (userError || !targetUser) {
      return NextResponse.json({ 
        error: 'Invalid target user' 
      }, { status: 400 })
    }

    // Check if this email is already connected to this user
    const { data: existingAccount } = await supabase
      .from('connected_accounts')
      .select('*')
      .eq('user_id', target_user_id)
      .eq('email', email)
      .single()

    if (existingAccount) {
      return NextResponse.json({ 
        error: 'Email already connected to this user' 
      }, { status: 400 })
    }

    // Check if user has any accounts to determine if this should be primary
    const { data: userAccounts } = await supabase
      .from('connected_accounts')
      .select('*')
      .eq('user_id', target_user_id)

    const isFirstAccount = !userAccounts || userAccounts.length === 0

    // Create the connected account
    const { data: newAccount, error: insertError } = await supabase
      .from('connected_accounts')
      .insert({
        user_id: target_user_id,
        email,
        display_name: display_name || email,
        provider_token: access_token,
        refresh_token: refresh_token,
        is_primary: isFirstAccount,
        is_active: true
      })
      .select()
      .single()

    if (insertError) {
      console.error('Error creating connected account:', insertError)
      return NextResponse.json({ 
        error: 'Failed to create connected account' 
      }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      account: newAccount 
    })

  } catch (error) {
    console.error('Error in add-external API:', error)
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 })
  }
}