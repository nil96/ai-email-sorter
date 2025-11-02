import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const error = searchParams.get('error')
  const state = searchParams.get('state')
  
  console.log('Auth callback:', request.url)
  console.log('Code:', code ? 'present' : 'missing')
  console.log('Error:', error || 'none')
  console.log('State:', state || 'none')
  
  // Handle OAuth errors
  if (error) {
    console.error('OAuth error:', error)
    return NextResponse.redirect(`${origin}/auth/auth-code-error?error=${encodeURIComponent(error)}`)
  }
  
  // Handle authorization code
  if (code) {
    const supabase = await createClient()
    
    // Exchange code for session
    const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
    
    if (!exchangeError && data.session && data.user) {
      console.log('Session created for:', data.user.email)
      
      // Check if we're adding a secondary account (stored in cookies from dashboard)
      const addingForUserId = request.cookies.get('addingAccountForUser')?.value
      console.log('Adding for user:', addingForUserId || 'none')
      
      if (addingForUserId && addingForUserId !== data.user.id) {
        // This is a secondary account addition
        console.log('Secondary account detected')
        console.log('Original user:', addingForUserId)
        console.log('New account:', data.user.email)
        
        try {
          // Add new account to original user
          const { error: insertError } = await supabase
            .from('connected_accounts')
            .insert({
              user_id: addingForUserId,
              email: data.user.email,
              display_name: data.user.user_metadata?.full_name || data.user.email,
              provider_token: data.session.provider_token,
              refresh_token: data.session.provider_refresh_token,
              token_expires_at: data.session.expires_at ? new Date(data.session.expires_at * 1000).toISOString() : null,
              is_primary: false,
              is_active: true
            })
          
          if (insertError) {
            console.error('Error adding secondary account:', insertError)
            // Sign out and redirect to login with error
            await supabase.auth.signOut()
            const errorResponse = NextResponse.redirect(`${origin}/login?error=failed_to_add_account`)
            errorResponse.cookies.delete('addingAccountForUser')
            return errorResponse
          } else {
            console.log('Secondary account added successfully')
            // Sign out secondary user and redirect to success page
            await supabase.auth.signOut()
            const successResponse = NextResponse.redirect(`${origin}/account-added?email=${encodeURIComponent(data.user.email)}`)
            successResponse.cookies.delete('addingAccountForUser')
            return successResponse
          }
        } catch (error) {
          console.error('Error in secondary account flow:', error)
          // Sign out and redirect to login with error
          await supabase.auth.signOut()
          const errorResponse = NextResponse.redirect(`${origin}/login?error=account_add_failed`)
          errorResponse.cookies.delete('addingAccountForUser')
          return errorResponse
        }
      }
      
      // Normal primary account login/update
      try {
        const { data: existingAccount } = await supabase
          .from('connected_accounts')
          .select('*')
          .eq('user_id', data.user.id)
          .eq('email', data.user.email)
          .single()

        if (!existingAccount) {
          const { data: userAccounts } = await supabase
            .from('connected_accounts')
            .select('*')
            .eq('user_id', data.user.id)

          const isFirstAccount = !userAccounts || userAccounts.length === 0
          
          const { error: accountError } = await supabase
            .from('connected_accounts')
            .insert({
              user_id: data.user.id,
              email: data.user.email,
              display_name: data.user.user_metadata?.full_name || data.user.email,
              provider_token: data.session.provider_token,
              refresh_token: data.session.provider_refresh_token,
              token_expires_at: data.session.expires_at ? new Date(data.session.expires_at * 1000).toISOString() : null,
              is_primary: isFirstAccount,
              is_active: true
            })

          if (!accountError) {
            console.log('Connected account created')
          }
        } else {
          const { error: updateError } = await supabase
            .from('connected_accounts')
            .update({
              provider_token: data.session.provider_token,
              refresh_token: data.session.provider_refresh_token,
              token_expires_at: data.session.expires_at ? new Date(data.session.expires_at * 1000).toISOString() : null,
              is_active: true
            })
            .eq('id', existingAccount.id)

          if (!updateError) {
            console.log('Connected account updated')
          }
        }
      } catch (error) {
        console.error('Error handling connected account:', error)
      }
      
      return NextResponse.redirect(`${origin}/dashboard`)
    } else {
      console.error('Session exchange error:', exchangeError)
      return NextResponse.redirect(`${origin}/auth/auth-code-error?error=session_exchange_failed`)
    }
  }

  console.error('No authorization code received')
  return NextResponse.redirect(`${origin}/auth/auth-code-error?error=missing_code`)
}
