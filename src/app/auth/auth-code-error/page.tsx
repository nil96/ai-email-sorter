'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClientComponentClient } from '@/lib/supabase'

function AuthCodeErrorContent() {
  const [isProcessing, setIsProcessing] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClientComponentClient()

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // Get the hash fragment from the URL (contains access_token, etc.)
        const hash = window.location.hash.substring(1)
        const params = new URLSearchParams(hash)
        
        const accessToken = params.get('access_token')
        const refreshToken = params.get('refresh_token')
        const providerToken = params.get('provider_token')
        
        console.log('Auth tokens found:', { 
          hasAccessToken: !!accessToken, 
          hasRefreshToken: !!refreshToken,
          hasProviderToken: !!providerToken 
        })
        
        if (accessToken && refreshToken) {
          // Set the session using the tokens
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          })
          
          if (!error && data.user) {
            console.log('✅ Session set successfully:', data.user.email)
            
            // Wait a moment for session to propagate
            await new Promise(resolve => setTimeout(resolve, 1000))
            
            // Force a page refresh to ensure session cookies are set
            window.location.href = '/dashboard'
            return
          } else {
            console.error('❌ Session error:', error)
            setError(`Session error: ${error?.message}`)
          }
        } else {
          setError('Missing authentication tokens in URL')
        }
        
        setIsProcessing(false)
      } catch (error) {
        console.error('❌ Auth callback error:', error)
        setError(`Callback error: ${error}`)
        setIsProcessing(false)
      }
    }

    handleAuthCallback()
  }, [router, supabase.auth])

  if (isProcessing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Processing Authentication...</h2>
          <p className="text-gray-600">Please wait while we complete your sign-in.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-pink-100">
      <div className="max-w-md w-full space-y-8 p-8 bg-white rounded-xl shadow-lg text-center">
        <div>
          <h1 className="text-2xl font-bold text-red-600 mb-2">Authentication Error</h1>
          <p className="text-gray-600 mb-6">
            There was an issue completing your sign-in. Please try again.
          </p>
          
          <button
            onClick={() => router.push('/login')}
            className="w-full flex justify-center items-center px-4 py-3 border border-transparent text-base font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Back to Sign In
          </button>
          
          <div className="mt-4 text-sm text-gray-500">
            <details className="text-left">
              <summary className="cursor-pointer font-medium">Debug Info</summary>
              <pre className="mt-2 p-2 bg-gray-100 rounded text-xs overflow-auto">
                {JSON.stringify(Object.fromEntries(searchParams.entries()), null, 2)}
              </pre>
            </details>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AuthCodeError() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    }>
      <AuthCodeErrorContent />
    </Suspense>
  )
}