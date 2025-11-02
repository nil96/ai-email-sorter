'use client'

import { createClientComponentClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { User } from '@supabase/supabase-js'

interface Category {
  id: string
  name: string
  description: string
  created_at: string
}

interface Email {
  id: string
  subject: string
  sender: string
  content: string
  created_at: string
  processed_at: string | null
  ai_summary: any
  categories: Category | null
}

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [categories, setCategories] = useState<Category[]>([])
  const [emails, setEmails] = useState<Email[]>([])
  const [showCreateCategory, setShowCreateCategory] = useState(false)
  const [newCategory, setNewCategory] = useState({ name: '', description: '' })
  const [processingEmailId, setProcessingEmailId] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClientComponentClient()

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
      } else {
        setUser(user)
        loadCategories()
        loadEmails()
      }
      setIsLoading(false)
    }

    getUser()
  }, [router, supabase.auth])

  const loadCategories = async () => {
    try {
      const response = await fetch('/api/categories')
      const result = await response.json()
      if (response.ok) {
        setCategories(result.categories || [])
      }
    } catch (error) {
      console.error('Failed to load categories:', error)
    }
  }

  const loadEmails = async () => {
    try {
      const response = await fetch('/api/emails/list')
      const result = await response.json()
      if (response.ok) {
        setEmails(result.emails || [])
      }
    } catch (error) {
      console.error('Failed to load emails:', error)
    }
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const handleFetchEmails = async () => {
    try {
      const response = await fetch('/api/emails/fetch')
      const result = await response.json()
      
      if (response.ok) {
        alert(`✅ Fetched ${result.count} emails successfully!`)
        loadEmails() // Refresh email list
      } else {
        alert(`❌ Error: ${result.error}`)
      }
    } catch (error) {
      alert(`❌ Failed to fetch emails: ${error}`)
    }
  }

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!newCategory.name.trim() || !newCategory.description.trim()) {
      alert('Please fill in both name and description')
      return
    }

    try {
      const response = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCategory)
      })

      const result = await response.json()
      
      if (response.ok) {
        alert('✅ Category created successfully!')
        setNewCategory({ name: '', description: '' })
        setShowCreateCategory(false)
        loadCategories() // Refresh categories
      } else {
        alert(`❌ Error: ${result.error}`)
      }
    } catch (error) {
      alert(`❌ Failed to create category: ${error}`)
    }
  }

  const handleProcessEmail = async (emailId: string) => {
    setProcessingEmailId(emailId)
    
    try {
      const response = await fetch('/api/emails/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailId })
      })

      const result = await response.json()
      
      if (response.ok) {
        alert(`✅ Email processed! Category: ${result.categorization.category}`)
        loadEmails() // Refresh email list
      } else {
        alert(`❌ Processing failed: ${result.error}`)
      }
    } catch (error) {
      alert(`❌ Failed to process email: ${error}`)
    } finally {
      setProcessingEmailId(null)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-2xl font-bold text-gray-900">AI Email Sorter</h1>
            <div className="flex items-center space-x-4">
              <span className="text-gray-700">Welcome, {user?.email}</span>
              <button
                onClick={handleSignOut}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Connected Accounts Section */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Connected Accounts</h2>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                  <div className="flex items-center">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                      <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-.887.732-1.636 1.636-1.636h3.819l6.545 4.91 6.545-4.91h3.819A1.636 1.636 0 0 1 24 5.457z"/>
                      </svg>
                    </div>
                    <div className="ml-3">
                      <p className="text-sm font-medium text-gray-900">{user?.email}</p>
                      <p className="text-sm text-gray-500">Gmail Account</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    Connected
                  </span>
                </div>
                
                <button
                  onClick={handleFetchEmails}
                  className="w-full px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                >
                  Test Gmail Connection
                </button>
              </div>
            </div>

            {/* Categories Section */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Email Categories</h2>
              <div className="space-y-4">
                <p className="text-gray-500 text-sm">No categories created yet.</p>
                <p className="text-gray-400 text-xs">
                  Categories will help AI sort your emails automatically.
                </p>
              </div>
            </div>

            {/* Add Category Section */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Add New Category</h2>
              <div className="space-y-4">
                <button className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700">
                  Create Category
                </button>
                <p className="text-gray-400 text-xs">
                  Create categories with descriptions to help AI understand how to sort your emails.
                </p>
              </div>
            </div>
          </div>

          {/* Email Processing Status */}
          <div className="mt-8 bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Recent Activity</h2>
            <div className="text-center py-8">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-gray-900">No emails processed yet</h3>
              <p className="mt-1 text-sm text-gray-500">
                Start by creating categories and fetching your emails.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}