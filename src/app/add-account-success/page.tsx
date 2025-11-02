'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'

function AddAccountSuccessContent() {
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing')
  const [message, setMessage] = useState('Processing account connection...')
  const searchParams = useSearchParams()

  useEffect(() => {
    const handleAccountAddition = async () => {
      // Check for direct success/error parameters
      const success = searchParams.get('success')
      const error = searchParams.get('error')
      
      if (success === 'true') {
        setStatus('success')
        setMessage('Account added successfully!')
        // Close popup and refresh parent
        if (window.opener) {
          window.opener.postMessage({ type: 'ACCOUNT_ADDED', success: true }, '*')
          setTimeout(() => window.close(), 2000)
        }
        return
      }
      
      if (error) {
        setStatus('error')
        setMessage(error)
        if (window.opener) {
          window.opener.postMessage({ type: 'ACCOUNT_ADDED', success: false, error }, '*')
          setTimeout(() => window.close(), 3000)
        }
        return
      }

      // If we reach here without success or error, something went wrong
      setStatus('error')
      setMessage('Unknown error occurred')
    }

    handleAccountAddition()
  }, [searchParams])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-8 bg-white rounded-xl shadow-lg text-center">
        {status === 'processing' && (
          <>
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <h2 className="text-xl font-medium text-gray-900">{message}</h2>
          </>
        )}
        
        {status === 'success' && (
          <>
            <div className="text-green-600 text-4xl">✓</div>
            <h2 className="text-xl font-medium text-green-900">{message}</h2>
            <p className="text-sm text-gray-600">This window will close automatically.</p>
          </>
        )}
        
        {status === 'error' && (
          <>
            <div className="text-red-600 text-4xl">✗</div>
            <h2 className="text-xl font-medium text-red-900">{message}</h2>
            <button
              onClick={() => window.close()}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-medium"
            >
              Close
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default function AddAccountSuccess() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    }>
      <AddAccountSuccessContent />
    </Suspense>
  )
}