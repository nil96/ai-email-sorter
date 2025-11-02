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

interface ConnectedAccount {
  id: string
  email: string
  display_name: string
  access_type: 'owner' | 'monitor' | 'delegate'
  is_primary: boolean
  is_active: boolean
  created_at: string
}

interface Email {
  id: string
  subject: string
  sender: string
  recipient: string
  content: string
  email_date: string
  created_at: string
  processed_at: string | null
  ai_summary: any
  ai_categorization: any
  categories: Category | null
  account: ConnectedAccount | null
}

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [categories, setCategories] = useState<Category[]>([])
  const [connectedAccounts, setConnectedAccounts] = useState<ConnectedAccount[]>([])
  const [emails, setEmails] = useState<Email[]>([])
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null)
  const [showCreateCategory, setShowCreateCategory] = useState(false)
  const [showConnectAccount, setShowConnectAccount] = useState(false)
  const [newCategory, setNewCategory] = useState({ name: '', description: '' })
  const [processingEmailId, setProcessingEmailId] = useState<string | null>(null)
  const [newAccountType, setNewAccountType] = useState<'owner' | 'monitor' | 'delegate'>('owner')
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
        loadConnectedAccounts()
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

  const loadConnectedAccounts = async () => {
    try {
      const response = await fetch('/api/accounts')
      const result = await response.json()
      if (response.ok) {
        setConnectedAccounts(result.accounts || [])
      }
    } catch (error) {
      console.error('Failed to load connected accounts:', error)
    }
  }

  const loadEmails = async () => {
    try {
      const url = selectedAccountId 
        ? `/api/emails/list?account_id=${selectedAccountId}`
        : '/api/emails/list'
      
      const response = await fetch(url)
      const result = await response.json()
      if (response.ok) {
        setEmails(result.emails || [])
      }
    } catch (error) {
      console.error('Failed to load emails:', error)
    }
  }

  // Reload emails when selected account changes
  useEffect(() => {
    if (user) {
      loadEmails()
    }
  }, [selectedAccountId, user])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const handleFetchEmails = async () => {
    try {
      const url = selectedAccountId 
        ? `/api/emails/fetch?account_id=${selectedAccountId}`
        : '/api/emails/fetch'
        
      const response = await fetch(url)
      const result = await response.json()
      
      if (response.ok) {
        alert(`✅ Fetched emails from ${result.accountsProcessed} accounts successfully!`)
        loadEmails() // Refresh email list
      } else {
        alert(`❌ Error: ${result.error}`)
      }
    } catch (error) {
      alert(`❌ Failed to fetch emails: ${error}`)
    }
  }

  const handleConnectAccount = async () => {
    try {
      // Redirect to OAuth with access type parameter
      const params = new URLSearchParams({
        access_type: newAccountType
      })
      
      window.location.href = `/login?${params.toString()}`
    } catch (error) {
      alert(`❌ Failed to connect account: ${error}`)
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
        alert(`✅ Email processed! Category: ${result.categorization?.category || 'Uncategorized'}`)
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

  const getAccessTypeLabel = (accessType: string) => {
    switch (accessType) {
      case 'owner': return 'Full Access'
      case 'monitor': return 'View Only'
      case 'delegate': return 'Limited Access'
      default: return accessType
    }
  }

  const getAccessTypeColor = (accessType: string) => {
    switch (accessType) {
      case 'owner': return 'bg-green-100 text-green-800'
      case 'monitor': return 'bg-blue-100 text-blue-800'
      case 'delegate': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  const primaryAccount = connectedAccounts.find(acc => acc.is_primary)
  const filteredEmails = selectedAccountId 
    ? emails.filter(email => email.account?.id === selectedAccountId)
    : emails

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-2xl font-bold text-gray-900">AI Email Sorter</h1>
            <div className="flex items-center space-x-4">
              <span className="text-gray-700">Welcome, {primaryAccount?.email || user?.email}</span>
              {primaryAccount && primaryAccount.email !== user?.email && (
                <span className="text-sm text-blue-600">
                  (via {user?.email})
                </span>
              )}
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
          {/* Account Selector */}
          {connectedAccounts.length > 1 && (
            <div className="mb-6 bg-white rounded-lg shadow p-4">
              <h3 className="text-sm font-medium text-gray-900 mb-3">View emails from:</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setSelectedAccountId(null)}
                  className={`px-3 py-1 text-sm rounded-md border ${
                    selectedAccountId === null 
                      ? 'bg-blue-600 text-white border-blue-600' 
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  All Accounts ({emails.length})
                </button>
                {connectedAccounts.map((account) => (
                  <button
                    key={account.id}
                    onClick={() => setSelectedAccountId(account.id)}
                    className={`px-3 py-1 text-sm rounded-md border ${
                      selectedAccountId === account.id 
                        ? 'bg-blue-600 text-white border-blue-600' 
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {account.email} ({emails.filter(e => e.account?.id === account.id).length})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Connected Accounts Section */}
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-medium text-gray-900">Connected Accounts</h2>
                <button
                  onClick={() => setShowConnectAccount(true)}
                  className="px-3 py-1 text-sm font-medium text-blue-600 bg-blue-100 rounded-md hover:bg-blue-200"
                >
                  + Connect
                </button>
              </div>
              
              <div className="space-y-4">
                {connectedAccounts.length === 0 ? (
                  <div className="text-center py-4">
                    <p className="text-gray-500 mb-2">No accounts connected yet.</p>
                    <p className="text-sm text-gray-400">Connect your Gmail account to get started.</p>
                  </div>
                ) : (
                  connectedAccounts.map((account) => (
                    <div key={account.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                      <div className="flex items-center">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-.887.732-1.636 1.636-1.636h3.819l6.545 4.91 6.545-4.91h3.819A1.636 1.636 0 0 1 24 5.457z"/>
                          </svg>
                        </div>
                        <div className="ml-3">
                          <p className="text-sm font-medium text-gray-900">{account.email}</p>
                          <div className="flex items-center space-x-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getAccessTypeColor(account.access_type)}`}>
                              {getAccessTypeLabel(account.access_type)}
                            </span>
                            {account.is_primary && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                Primary
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        Connected
                      </span>
                    </div>
                  ))
                )}
              </div>
              
              <button
                onClick={handleFetchEmails}
                disabled={connectedAccounts.length === 0}
                className="w-full mt-4 px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-gray-400"
              >
                Fetch Emails
              </button>
            </div>

            {/* Email Categories Section */}
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-medium text-gray-900">Email Categories</h2>
                <button
                  onClick={() => setShowCreateCategory(true)}
                  className="px-3 py-1 text-sm font-medium text-blue-600 bg-blue-100 rounded-md hover:bg-blue-200"
                >
                  + Add
                </button>
              </div>
              
              {categories.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-gray-500 mb-2">No categories created yet.</p>
                  <p className="text-sm text-gray-400">Categories will help AI sort your emails automatically.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {categories.map((category) => (
                    <div key={category.id} className="p-3 border border-gray-200 rounded-lg">
                      <h3 className="font-medium text-gray-900">{category.name}</h3>
                      <p className="text-sm text-gray-500">{category.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add New Category Section */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h2>
              <div className="space-y-3">
                <button
                  onClick={() => setShowCreateCategory(true)}
                  className="w-full px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  Create Category
                </button>
                <button
                  onClick={() => setShowConnectAccount(true)}
                  className="w-full px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                >
                  Connect Account
                </button>
                <button
                  onClick={handleFetchEmails}
                  disabled={connectedAccounts.length === 0}
                  className="w-full px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:bg-gray-100 disabled:text-gray-400"
                >
                  Refresh Emails
                </button>
              </div>
              <p className="mt-4 text-xs text-gray-500">
                Create categories and connect accounts to organize your emails with AI assistance.
              </p>
            </div>
          </div>

          {/* Recent Emails Section */}
          <div className="mt-8">
            <div className="bg-white rounded-lg shadow">
              <div className="px-6 py-4 border-b border-gray-200">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-lg font-medium text-gray-900">
                      {selectedAccountId ? 'Emails from Selected Account' : 'All Emails'}
                    </h2>
                    <p className="text-sm text-gray-500">
                      {filteredEmails.length > 0 ? `${filteredEmails.length} emails` : 'No emails found'}
                    </p>
                  </div>
                  {selectedAccountId && (
                    <button
                      onClick={() => setSelectedAccountId(null)}
                      className="text-sm text-blue-600 hover:text-blue-800"
                    >
                      View All Accounts
                    </button>
                  )}
                </div>
              </div>
              
              {filteredEmails.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-24 h-24 mx-auto mb-4 text-gray-400">
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No emails found</h3>
                  <p className="text-gray-500 mb-4">
                    {connectedAccounts.length === 0 
                      ? 'Connect a Gmail account to start fetching emails.' 
                      : 'Click "Fetch Emails" to load your latest messages.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-200">
                  {filteredEmails.map((email) => (
                    <div key={email.id} className="px-6 py-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-3 mb-2">
                            <h3 className="text-sm font-medium text-gray-900 truncate">
                              {email.subject}
                            </h3>
                            {email.categories && (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                {email.categories.name}
                              </span>
                            )}
                            {email.processed_at && (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                AI Processed
                              </span>
                            )}
                          </div>
                          
                          <div className="text-sm text-gray-500 space-y-1">
                            <p>From: {email.sender}</p>
                            {email.recipient && <p>To: {email.recipient}</p>}
                            {email.account && (
                              <div className="flex items-center space-x-2">
                                <span>Account: {email.account.email}</span>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getAccessTypeColor(email.account.access_type)}`}>
                                  {getAccessTypeLabel(email.account.access_type)}
                                </span>
                              </div>
                            )}
                            {email.email_date && (
                              <p>Date: {new Date(email.email_date).toLocaleString()}</p>
                            )}
                          </div>
                          
                          {email.ai_summary && (
                            <div className="mt-2 p-2 bg-gray-50 rounded">
                              <p className="text-sm text-gray-700">{email.ai_summary.summary}</p>
                              {email.ai_summary.keyPoints && (
                                <ul className="mt-1 text-xs text-gray-600">
                                  {email.ai_summary.keyPoints.map((point: string, idx: number) => (
                                    <li key={idx}>• {point}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="ml-4 flex-shrink-0">
                          {!email.processed_at && email.account?.access_type === 'owner' ? (
                            <button
                              onClick={() => handleProcessEmail(email.id)}
                              disabled={processingEmailId === email.id}
                              className="px-3 py-1 text-sm font-medium text-white bg-green-600 rounded hover:bg-green-700 disabled:bg-gray-400"
                            >
                              {processingEmailId === email.id ? 'Processing...' : 'Process with AI'}
                            </button>
                          ) : email.account?.access_type !== 'owner' ? (
                            <span className="text-xs text-gray-500">
                              View Only
                            </span>
                          ) : (
                            <span className="text-xs text-gray-500">
                              Processed {new Date(email.processed_at!).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Connect Account Modal */}
      {showConnectAccount && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Connect New Account</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Access Type
                  </label>
                  <select
                    value={newAccountType}
                    onChange={(e) => setNewAccountType(e.target.value as 'owner' | 'monitor' | 'delegate')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="owner">Owner - Full access to emails</option>
                    <option value="monitor">Monitor - View only access</option>
                    <option value="delegate">Delegate - Limited access</option>
                  </select>
                  <p className="mt-1 text-xs text-gray-500">
                    {newAccountType === 'owner' && 'You can read, process, and manage all emails.'}
                    {newAccountType === 'monitor' && 'You can only view emails, no modifications allowed.'}
                    {newAccountType === 'delegate' && 'You can view and categorize emails, but not modify them.'}
                  </p>
                </div>
                <div className="flex space-x-3">
                  <button
                    onClick={handleConnectAccount}
                    className="flex-1 px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    Connect with Gmail
                  </button>
                  <button
                    onClick={() => setShowConnectAccount(false)}
                    className="flex-1 px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Category Modal */}
      {showCreateCategory && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Create New Category</h3>
              <form onSubmit={handleCreateCategory} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Category Name
                  </label>
                  <input
                    type="text"
                    value={newCategory.name}
                    onChange={(e) => setNewCategory({...newCategory, name: e.target.value})}
                    placeholder="e.g., Work, Personal, Promotions"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    value={newCategory.description}
                    onChange={(e) => setNewCategory({...newCategory, description: e.target.value})}
                    placeholder="Describe what emails belong in this category..."
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div className="flex space-x-3">
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    Create Category
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateCategory(false)
                      setNewCategory({ name: '', description: '' })
                    }}
                    className="flex-1 px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}