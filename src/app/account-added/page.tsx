'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, Suspense } from 'react'

function AccountAddedContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [addedEmail, setAddedEmail] = useState('')
  
  useEffect(() => {
    const email = searchParams.get('email')
    if (email) {
      setAddedEmail(email)
    }
  }, [searchParams])

  const handleGoToLogin = () => {
    router.push('/login')
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          {/* Success Icon */}
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
            <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
            </svg>
          </div>

          {/* Title */}
          <h2 className="text-3xl font-extrabold text-gray-900 mb-2">
            🎉 Account Added Successfully!
          </h2>
          
          {/* Added Email */}
          {addedEmail && (
            <p className="text-lg text-gray-600 mb-4">
              <span className="font-medium text-green-600">{addedEmail}</span> has been connected to your account.
            </p>
          )}
          
          {/* Instructions */}
          <p className="text-gray-500 mb-8">
            Now please sign in with your original account to access both email accounts.
          </p>

          {/* Login Button */}
          <button
            onClick={handleGoToLogin}
            className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-150 ease-in-out"
          >
            Sign In With Your Original Account
          </button>

          {/* Additional Info */}
          <p className="mt-4 text-xs text-gray-400">
            You can manage all your connected accounts from the dashboard after signing in.
          </p>
        </div>
      </div>
    </div>
  )
}

export default function AccountAdded() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center"><div className="text-gray-600">Loading...</div></div>}>
      <AccountAddedContent />
    </Suspense>
  )
}