import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Get user and session
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()
    
    return NextResponse.json({
      debug: {
        hasUser: !!user,
        userEmail: user?.email,
        userError: userError?.message,
        hasSession: !!session,
        sessionError: sessionError?.message,
        hasAccessToken: !!session?.access_token,
        hasRefreshToken: !!session?.refresh_token,
        hasProviderToken: !!session?.provider_token,
        sessionKeys: session ? Object.keys(session) : [],
        accessTokenLength: session?.access_token?.length || 0,
        providerTokenLength: session?.provider_token?.length || 0,
      }
    })
  } catch (error) {
    return NextResponse.json({ 
      error: 'Debug failed', 
      message: error instanceof Error ? error.message : 'Unknown error' 
    })
  }
}