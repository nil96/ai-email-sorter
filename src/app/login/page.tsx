'use client'

import { createClientComponentClient } from '@/lib/supabase'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, Suspense } from 'react'

function LoginContent() {
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState('')
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClientComponentClient()
  
  // Check if this is for adding an account
  const mode = searchParams.get('mode')
  const isAddAccountMode = mode === 'add_account'
  
  // Check for messages
  const urlMessage = searchParams.get('message')
  const urlError = searchParams.get('error')

  useEffect(() => {
    // Show messages from URL params
    if (urlMessage === 'account_added_successfully') {
      setMessage('✅ Account added successfully! Please log in as your original user to see both accounts.')
    } else if (urlError === 'failed_to_add_account' || urlError === 'account_add_failed') {
      setMessage('❌ Failed to add account. Please try again.')
    }
    
    const checkUser = async () => {
      // Skip user check if in add account mode
      if (isAddAccountMode) return
      
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        router.push('/dashboard')
      }
    }
    checkUser()
  }, [router, supabase.auth, isAddAccountMode, urlMessage, urlError])

  const handleGoogleSignIn = async () => {
    setIsLoading(true)
    
    // Add mode parameter to callback URL if in add account mode
    const callbackUrl = isAddAccountMode 
      ? `${window.location.origin}/auth/callback?mode=add_account`
      : `${window.location.origin}/auth/callback`
    
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'email profile https://mail.google.com/',
        redirectTo: callbackUrl,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    })

    if (error) {
      console.error('Error signing in:', error)
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md w-full space-y-8 p-8 bg-white rounded-xl shadow-lg">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {isAddAccountMode ? 'Connect Additional Account' : 'AI Email Sorter'}
          </h1>
          <p className="text-gray-600">
            {isAddAccountMode 
              ? 'Sign in with a different Gmail account to add it to your connected accounts.'
              : 'Automatically categorize and summarize your emails with AI. Connect multiple Gmail accounts to manage all your emails in one place.'
            }
          </p>
        </div>

        {message && (
          <div className={`p-4 rounded-lg ${message.includes('✅') ? 'bg-green-100 border border-green-400 text-green-700' : 'bg-red-100 border border-red-400 text-red-700'}`}>
            {message}
          </div>
        )}

        <div className="mt-8">
          <button
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="w-full flex justify-center items-center px-4 py-3 border border-transparent text-base font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
            ) : (
              <>
                <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="currentColor"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                {isAddAccountMode ? 'Connect Account' : 'Sign in with Google'}
              </>
            )}
          </button>

          <div className="mt-6 text-sm text-gray-500 text-center">
            <p>We'll request permission to:</p>
            <ul className="mt-2 space-y-1">
              <li>• Read your Gmail messages</li>
              <li>• Archive processed emails</li>
              <li>• Access your email metadata</li>
            </ul>
            <p className="mt-4 text-xs">
              After signing in, you can connect additional Gmail accounts from your dashboard.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Login() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    }>
      <LoginContent />
    </Suspense>
  )
}