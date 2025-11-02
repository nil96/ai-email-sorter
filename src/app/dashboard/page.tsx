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
  provider: string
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
  categories: Category[] // Changed to array for multi-category support
  email_date: string | null
  account?: ConnectedAccount
}

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [categories, setCategories] = useState<Category[]>([])
  const [emails, setEmails] = useState<Email[]>([])
  const [connectedAccounts, setConnectedAccounts] = useState<ConnectedAccount[]>([])
  const [selectedAccountId, setSelectedAccountId] = useState<string>('')
  const [showCreateCategory, setShowCreateCategory] = useState(false)
  const [newCategory, setNewCategory] = useState({ name: '', description: '' })
  const [processingEmailId, setProcessingEmailId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const emailsPerPage = 10
  
  // New state for Milestone 2.2
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null)
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false)
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string | null>(null)
  
  // Bulk Actions state (Milestone 4.2)
  const [isSelectMode, setIsSelectMode] = useState(false)
  const [selectedEmails, setSelectedEmails] = useState<string[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [isCategorizing, setIsCategorizing] = useState(false)
  
  // AI Summary state (Milestone 3.2)
  const [isSummarizing, setIsSummarizing] = useState(false)
  const [summaryError, setSummaryError] = useState<string | null>(null)
  
  // Bulk AI Summary state
  const [isBulkSummarizing, setIsBulkSummarizing] = useState(false)
  const [bulkSummaryError, setBulkSummaryError] = useState<string | null>(null)
  
  const router = useRouter()
  const supabase = createClientComponentClient()

  const fetchCategories = async () => {
    console.log('📂 Fetching categories...')
    try {
      const response = await fetch('/api/categories')
      const result = await response.json()
      if (response.ok) {
        console.log('✅ Categories loaded:', result.categories?.length || 0)
        setCategories(result.categories || [])
      }
    } catch (error) {
      console.error('❌ Failed to load categories:', error)
    }
  }

  const fetchEmails = async () => {
    console.log('📧 Fetching emails...')
    try {
      const response = await fetch('/api/emails/list')
      const result = await response.json()
      if (response.ok) {
        console.log('✅ Emails loaded:', result.emails?.length || 0)
        setEmails(result.emails || [])
      }
    } catch (error) {
      console.error('❌ Failed to load emails:', error)
    }
  }

  const fetchConnectedAccounts = async () => {
    if (!user?.id) {
      console.log('❌ No user ID available for fetching accounts')
      return
    }
    
    console.log('🔍 Fetching connected accounts for user:', user.id)
    const { data } = await supabase
      .from('connected_accounts')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    
    console.log('📧 Connected accounts for current user:', data)
    if (data) setConnectedAccounts(data)
  }

  useEffect(() => {
    const getUser = async () => {
      console.log('🔍 Dashboard: Getting user...')
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        console.log('❌ Dashboard: No user found, redirecting to login')
        router.push('/login')
      } else {
        console.log('✅ Dashboard: User found:', user.email)
        setUser(user)
        
        // Fetch data after user is set
        await Promise.all([
          fetchCategories(),
          fetchEmails()
        ])
        
        // Fetch connected accounts separately since it needs user.id
        console.log('🔍 Fetching connected accounts for user:', user.id)
        const { data } = await supabase
          .from('connected_accounts')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
        
        console.log('📧 Connected accounts for current user:', data)
        if (data) setConnectedAccounts(data)
        
        console.log('✅ Dashboard: All data loaded')
      }
      setIsLoading(false)
    }

    getUser()
  }, [router, supabase.auth])

  const handleConnectAccount = async () => {
    try {
      console.log('🚀 Starting account connection process...')
      
      // Set cookie to track this is for adding account
      const addingAccountForUserCookie = `addingAccountForUser=${user?.id}; path=/; max-age=3600`
      document.cookie = addingAccountForUserCookie
      console.log('🍪 Set cookie:', addingAccountForUserCookie)
      
      // Redirect to Supabase Google OAuth directly
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          scopes: 'email profile https://mail.google.com/',
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent'
          }
        }
      })
      
      if (error) {
        console.error('❌ OAuth redirect failed:', error)
        setMessage('Failed to start OAuth flow')
      } else {
        console.log('🔄 Redirecting to Google OAuth...')
      }
    } catch (error) {
      console.error('❌ Connect account error:', error)
      setMessage('Failed to connect account')
    }
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const handleFetchEmails = async () => {
    console.log('🔄 Manually fetching new emails from all accounts')
    try {
      const response = await fetch('/api/emails/fetch')
      const result = await response.json()
      
      if (response.ok) {
        console.log(`✅ Fetched emails from ${result.accountsProcessed} accounts`)
        
        // Create detailed success message
        let message = `✅ Import Complete!\n\n`
        message += `📊 Summary:\n`
        message += `• ${result.summary.totalEmailsImported} emails imported\n`
        message += `• ${result.summary.totalEmailsArchived} emails archived on Gmail\n`
        message += `• ${result.accountsProcessed} of ${result.totalAccounts} accounts processed\n\n`
        
        if (result.accountStats && result.accountStats.length > 0) {
          message += `📧 Per Account Details:\n`
          result.accountStats.forEach((stat: any) => {
            if (stat.success) {
              message += `• ${stat.email}: ${stat.emailsImported} imported, ${stat.emailsArchived} archived`
              if (stat.archiveErrors > 0) {
                message += ` (${stat.archiveErrors} archive failures)`
              }
              message += `\n`
            } else {
              message += `• ${stat.email}: Failed (${stat.error})\n`
            }
          })
        }
        
        alert(message)
        fetchEmails() // Refresh email list
      } else {
        console.error('❌ Fetch failed:', result.error)
        alert(`❌ Error: ${result.error}`)
      }
    } catch (error) {
      console.error('❌ Fetch emails error:', error)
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
        setNewCategory({ name: '', description: '' })
        setShowCreateCategory(false)
        fetchCategories() // Refresh categories
      } else {
        alert(`❌ Error: ${result.error}`)
      }
    } catch (error) {
      alert(`❌ Failed to create category: ${error}`)
    }
  }

  const handleProcessEmail = async (emailId: string) => {
    console.log('🤖 Processing email:', emailId)
    setProcessingEmailId(emailId)
    
    try {
      const response = await fetch('/api/emails/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailId })
      })

      const result = await response.json()
      
      if (response.ok) {
        console.log('✅ Email processed successfully:', result.categorization)
        alert(`✅ Email processed! Category: ${result.categorization.category}`)
        fetchEmails() // Refresh email list
      } else {
        console.error('❌ Processing failed:', result.error)
        alert(`❌ Processing failed: ${result.error}`)
      }
    } catch (error) {
      console.error('❌ Process email error:', error)
      alert(`❌ Failed to process email: ${error}`)
    } finally {
      setProcessingEmailId(null)
    }
  }

  // New functions for Milestone 2.2
  const openEmailModal = (email: Email) => {
    setSelectedEmail(email)
    setIsEmailModalOpen(true)
  }

  const closeEmailModal = () => {
    setSelectedEmail(null)
    setIsEmailModalOpen(false)
  }

  // Update selected email when emails list changes (after category operations)
  useEffect(() => {
    if (selectedEmail && emails.length > 0) {
      const updatedEmail = emails.find(email => email.id === selectedEmail.id)
      if (updatedEmail && JSON.stringify(updatedEmail.categories) !== JSON.stringify(selectedEmail.categories)) {
        setSelectedEmail(updatedEmail)
      }
    }
  }, [emails, selectedEmail])

  const handleCategoryFilter = (categoryId: string | null) => {
    setSelectedCategoryFilter(categoryId)
    setCurrentPage(1) // Reset to first page when filtering
  }

  const handleManualCategorization = async (emailId: string, categoryId: string) => {
    try {
      const response = await fetch('/api/emails/categorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailId, categoryId, action: 'add' })
      })

      const result = await response.json()
      
      if (response.ok) {
        await fetchEmails() // Refresh email list
        
        // Update selectedEmail immediately for modal
        if (selectedEmail && selectedEmail.id === emailId) {
          const updatedEmail = emails.find(email => email.id === emailId)
          if (updatedEmail) {
            setSelectedEmail(updatedEmail)
          }
        }
      } else {
        alert(`❌ Error: ${result.error}`)
      }
    } catch (error) {
      alert(`❌ Failed to add category: ${error}`)
    }
  }

  const handleRemoveCategory = async (emailId: string, categoryId: string) => {
    try {
      const response = await fetch('/api/emails/categorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailId, categoryId, action: 'remove' })
      })

      const result = await response.json()
      
      if (response.ok) {
        await fetchEmails() // Refresh email list
        
        // Update selectedEmail immediately for modal
        if (selectedEmail && selectedEmail.id === emailId) {
          const updatedEmail = emails.find(email => email.id === emailId)
          if (updatedEmail) {
            setSelectedEmail(updatedEmail)
          }
        }
      } else {
        alert(`❌ Error: ${result.error}`)
      }
    } catch (error) {
      alert(`❌ Failed to remove category: ${error}`)
    }
  }

  const handleUncategorizeEmail = async (emailId: string) => {
    try {
      const response = await fetch('/api/emails/categorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailId, action: 'removeAll' })
      })

      const result = await response.json()
      
      if (response.ok) {
        fetchEmails() // Refresh email list
      } else {
        alert(`❌ Error: ${result.error}`)
      }
    } catch (error) {
      alert(`❌ Failed to remove categories: ${error}`)
    }
  }

  const handleToggleCategory = async (emailId: string, categoryId: string) => {
    try {
      const response = await fetch('/api/emails/categorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailId, categoryId, action: 'toggle' })
      })

      const result = await response.json()
      
      if (response.ok) {
        fetchEmails() // Refresh email list
      } else {
        alert(`❌ Error: ${result.error}`)
      }
    } catch (error) {
      alert(`❌ Failed to toggle category: ${error}`)
    }
  }

  // Aliases for consistency in multi-category UI
  const handleAddCategory = handleManualCategorization
  const handleRemoveAllCategories = handleUncategorizeEmail

  // Bulk Actions Functions (Milestone 4.2)
  const toggleSelectMode = () => {
    setIsSelectMode(!isSelectMode)
    setSelectedEmails([]) // Clear selection when toggling mode
  }

  const toggleEmailSelection = (emailId: string) => {
    setSelectedEmails(prev => 
      prev.includes(emailId) 
        ? prev.filter(id => id !== emailId)
        : [...prev, emailId]
    )
  }

  const selectAllEmails = () => {
    const currentPageEmails = filteredEmails.slice((currentPage - 1) * emailsPerPage, currentPage * emailsPerPage)
    setSelectedEmails(currentPageEmails.map(email => email.id))
  }

  const clearSelection = () => {
    setSelectedEmails([])
  }

  const handleBulkDelete = async () => {
    if (selectedEmails.length === 0) return

    const confirmMessage = `Are you sure you want to delete ${selectedEmails.length} ${selectedEmails.length === 1 ? 'email' : 'emails'}? This action cannot be undone.`
    
    if (!confirm(confirmMessage)) return

    setIsProcessing(true)
    try {
      const response = await fetch('/api/emails/bulk-delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailIds: selectedEmails })
      })

      const result = await response.json()
      
      if (response.ok) {
        console.log(`✅ Bulk delete successful: ${result.deletedCount} emails deleted`)
        
        // Refresh emails and clear selection
        await fetchEmails()
        clearSelection()
        setIsSelectMode(false)
        
        // Show success message (you can replace this with a toast notification later)
        alert(`Successfully deleted ${result.deletedCount} emails`)
      } else {
        console.error('❌ Bulk delete failed:', result.error)
        alert(`Failed to delete emails: ${result.error}`)
      }
    } catch (error) {
      console.error('❌ Bulk delete error:', error)
      alert('Failed to delete emails. Please try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleCategorizeAllEmails = async () => {
    if (categories.length === 0) {
      alert('Please create categories first before using AI categorization.')
      return
    }

    const confirmMessage = `AI will categorize all emails using your current categories:\n\n${categories.map(c => `• ${c.name}`).join('\n')}\n\nThis may take a few minutes. Continue?`
    
    if (!confirm(confirmMessage)) return

    setIsCategorizing(true)
    try {
      console.log('🤖 Starting AI categorization of all emails...')
      
      const response = await fetch('/api/emails/categorize-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      const result = await response.json()
      
      if (response.ok) {
        console.log('✅ AI categorization completed:', result)
        
        // Refresh emails to show new categorizations
        await fetchEmails()
        
        // Show detailed success message
        const message = `🤖 AI Categorization Complete!\n\n` +
          `📊 Results:\n` +
          `• ${result.stats.categorized} emails categorized successfully\n` +
          `• ${result.stats.uncategorized} emails left uncategorized\n` +
          `• ${result.stats.failed} emails failed to process\n\n` +
          `Total processed: ${result.stats.processed}/${result.stats.totalEmails} emails`
        
        alert(message)
      } else {
        console.error('❌ AI categorization failed:', result.error)
        alert(`❌ AI Categorization Failed\n\n${result.error}`)
      }
    } catch (error) {
      console.error('❌ AI categorization error:', error)
      alert('❌ AI categorization failed. Please check your internet connection and try again.')
    } finally {
      setIsCategorizing(false)
    }
  }

  const handleCategorizeSelected = async () => {
    if (selectedEmails.length === 0) return
    
    if (categories.length === 0) {
      alert('Please create categories first before using AI categorization.')
      return
    }

    const confirmMessage = `AI will categorize ${selectedEmails.length} selected ${selectedEmails.length === 1 ? 'email' : 'emails'} using your current categories. Continue?`
    
    if (!confirm(confirmMessage)) return

    setIsProcessing(true)
    try {
      console.log(`🤖 Starting AI categorization of ${selectedEmails.length} selected emails...`)
      
      const response = await fetch('/api/emails/categorize-selected', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailIds: selectedEmails })
      })

      const result = await response.json()
      
      if (response.ok) {
        console.log('✅ AI categorization of selected emails completed:', result)
        
        // Refresh emails and clear selection
        await fetchEmails()
        clearSelection()
        setIsSelectMode(false)
        
        // Show success message
        const message = `🤖 AI Categorization Complete!\n\n` +
          `📊 Results:\n` +
          `• ${result.stats.categorized} emails categorized successfully\n` +
          `• ${result.stats.uncategorized} emails left uncategorized\n` +
          `• ${result.stats.failed} emails failed to process\n\n` +
          `Processed: ${result.stats.processed}/${result.stats.requested} selected emails`
        
        alert(message)
      } else {
        console.error('❌ AI categorization failed:', result.error)
        alert(`❌ AI Categorization Failed\n\n${result.error}`)
      }
    } catch (error) {
      console.error('❌ AI categorization error:', error)
      alert('❌ AI categorization failed. Please check your internet connection and try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleGenerateSummary = async (emailId: string) => {
    console.log('📝 Generating summary for email:', emailId)
    setIsSummarizing(true)
    setSummaryError(null)
    
    try {
      const response = await fetch(`/api/emails/${emailId}/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      const result = await response.json()
      
      if (response.ok) {
        console.log('✅ Summary generated successfully:', result)
        
        // Update the selected email with the new summary
        if (selectedEmail && selectedEmail.id === emailId) {
          setSelectedEmail({
            ...selectedEmail,
            ai_summary: result.summary
          })
        }
        
        // Refresh the emails list to show summary indicators
        await fetchEmails()
        
        // Show success message
        const message = result.cached 
          ? '✅ Summary retrieved from cache!' 
          : '✅ AI summary generated successfully!'
        
        console.log(message)
      } else {
        console.error('❌ Summary generation failed:', result.error)
        setSummaryError(result.error || 'Failed to generate summary')
      }
    } catch (error) {
      console.error('❌ Summary generation error:', error)
      setSummaryError('Failed to generate summary. Please try again.')
    } finally {
      setIsSummarizing(false)
    }
  }

  const handleBulkSummarize = async () => {
    // Count emails without summaries
    const emailsWithoutSummaries = emails.filter(email => !email.ai_summary?.summary)
    
    if (emailsWithoutSummaries.length === 0) {
      alert('📝 All emails already have AI summaries!')
      return
    }

    // Confirm with user
    const confirmMessage = `🤖 AI will generate summaries for ${emailsWithoutSummaries.length} email${emailsWithoutSummaries.length === 1 ? '' : 's'} that don't have summaries yet.\n\n` +
      `⚠️ This will use OpenAI API credits.\n\n` +
      `Continue with bulk summarization?`
    
    if (!confirm(confirmMessage)) return

    setIsBulkSummarizing(true)
    setBulkSummaryError(null)
    
    try {
      console.log(`📝 Starting bulk summarization of ${emailsWithoutSummaries.length} emails...`)
      
      const response = await fetch('/api/emails/summarize-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      const result = await response.json()
      
      if (response.ok) {
        console.log('✅ Bulk summarization completed:', result)
        
        // Refresh emails to show new summaries
        await fetchEmails()
        
        // Update selected email if it was summarized
        if (selectedEmail && emailsWithoutSummaries.some(email => email.id === selectedEmail.id)) {
          const updatedEmail = emails.find(email => email.id === selectedEmail.id)
          if (updatedEmail) {
            setSelectedEmail(updatedEmail)
          }
        }
        
        // Show detailed success message
        const message = `🤖 Bulk AI Summarization Complete!\n\n` +
          `📊 Results:\n` +
          `• ${result.stats.succeeded} summaries generated successfully\n` +
          `• ${result.stats.failed} emails failed to process\n` +
          `• ${result.stats.skipped} emails skipped (no content)\n\n` +
          `Total processed: ${result.stats.processed}/${result.stats.total} emails`
        
        alert(message)
      } else {
        console.error('❌ Bulk summarization failed:', result.error)
        setBulkSummaryError(result.error || 'Failed to generate bulk summaries')
      }
    } catch (error) {
      console.error('❌ Bulk summarization error:', error)
      setBulkSummaryError('Failed to generate bulk summaries. Please check your internet connection and try again.')
    } finally {
      setIsBulkSummarizing(false)
    }
  }

  // Filter emails based on selected category
  const filteredEmails = selectedCategoryFilter 
    ? emails.filter(email => email.categories?.some(cat => cat.id === selectedCategoryFilter))
    : emails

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
      <main className="max-w-5xl mx-auto py-4 sm:px-4 lg:px-6">
        <div className="px-4 py-4 sm:px-0">
          {message && (
            <div className="mb-4 p-4 bg-blue-100 border border-blue-400 rounded">
              {message}
            </div>
          )}
          
          {bulkSummaryError && (
            <div className="mb-4 p-4 bg-red-100 border border-red-400 rounded">
              <div className="flex justify-between items-center">
                <span className="text-red-700">❌ {bulkSummaryError}</span>
                <button
                  onClick={() => setBulkSummaryError(null)}
                  className="text-red-500 hover:text-red-700 text-sm underline"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 md:grid-cols-2 gap-4">
            
            {/* Quick Actions Bar */}
            <div className="lg:col-span-3 md:col-span-2 bg-white rounded-lg shadow p-4">
              <h2 className="text-base font-medium text-gray-900 mb-3">⚡ Quick Actions</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleFetchEmails}
                  className="px-3 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
                >
                  📧 Fetch Emails
                </button>
                <button
                  onClick={handleCategorizeAllEmails}
                  disabled={isCategorizing || categories.length === 0}
                  className="px-3 py-2 text-sm font-medium text-white bg-purple-600 border border-transparent rounded-md hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isCategorizing ? '🤖 Categorizing...' : '🤖 Categorize All'}
                </button>
                <button
                  onClick={handleBulkSummarize}
                  disabled={isBulkSummarizing || emails.filter(email => !email.ai_summary?.summary).length === 0}
                  className="px-3 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isBulkSummarizing ? '📝 Generating...' : `📝 Summarize (${emails.filter(email => !email.ai_summary?.summary).length})`}
                </button>
                <button
                  onClick={handleConnectAccount}
                  className="px-3 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700"
                >
                  + Add Account
                </button>
                {filteredEmails.length > 0 && (
                  <button
                    onClick={toggleSelectMode}
                    className={`px-3 py-2 text-sm font-medium border rounded-md transition-colors ${
                      isSelectMode 
                        ? 'text-gray-700 bg-gray-100 border-gray-300 hover:bg-gray-200' 
                        : 'text-white bg-orange-600 border-orange-600 hover:bg-orange-700'
                    }`}
                  >
                    {isSelectMode ? '✖️ Cancel' : '☑️ Bulk Actions'}
                  </button>
                )}
              </div>
            </div>
            
            {/* Connected Accounts Section */}
            <div className="bg-white rounded-lg shadow p-4">
              <h2 className="text-base font-medium text-gray-900 mb-3">Connected Accounts</h2>
              <div className="space-y-3">
                {connectedAccounts.map((account) => (
                  <div key={account.id} className="p-3 border border-gray-200 rounded-lg">
                    <div className="flex items-center">
                      <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                        <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-.887.732-1.636 1.636-1.636h3.819l6.545 4.91 6.545-4.91h3.819A1.636 1.636 0 0 1 24 5.457z"/>
                        </svg>
                      </div>
                      <div className="ml-3 flex-1">
                        <p className="text-sm font-medium text-gray-900">{account.email}</p>
                        <p className="text-xs text-gray-500">Gmail Account</p>
                      </div>
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        Connected
                      </span>
                    </div>
                  </div>
                ))}
                
                {connectedAccounts.length === 0 && (
                  <p className="text-gray-500 text-sm">No accounts connected yet.</p>
                )}
              </div>
            </div>

            {/* Categories Section */}
            <div className="bg-white rounded-lg shadow p-4">
              <h2 className="text-base font-medium text-gray-900 mb-3">Email Categories</h2>
              <div className="space-y-3">
                {categories.length === 0 ? (
                  <>
                    <p className="text-gray-500 text-sm">No categories created yet.</p>
                    <p className="text-gray-400 text-xs">
                      Categories help AI sort emails automatically.
                    </p>
                  </>
                ) : (
                  <div className="space-y-2">
                    {categories.map((category) => (
                      <div 
                        key={category.id} 
                        className={`border rounded-lg p-3 cursor-pointer transition-colors ${
                          selectedCategoryFilter === category.id 
                            ? 'border-blue-500 bg-blue-50' 
                            : 'border-gray-200 hover:border-blue-300'
                        }`}
                        onClick={() => handleCategoryFilter(selectedCategoryFilter === category.id ? null : category.id)}
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <h3 className="text-sm font-medium text-gray-900">{category.name}</h3>
                            <p className="text-xs text-gray-500 mt-1">{category.description}</p>
                            <p className="text-xs text-blue-600 mt-1">
                              {emails.filter(email => email.categories?.some(cat => cat.id === category.id)).length} emails
                            </p>
                          </div>
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            selectedCategoryFilter === category.id 
                              ? 'bg-blue-200 text-blue-800' 
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {selectedCategoryFilter === category.id ? 'Selected' : 'Active'}
                          </span>
                        </div>
                      </div>
                    ))}
                    
                    {/* Show all emails option */}
                    <div 
                      className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        selectedCategoryFilter === null 
                          ? 'border-green-500 bg-green-50' 
                          : 'border-gray-200 hover:border-green-300'
                      }`}
                      onClick={() => handleCategoryFilter(null)}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h3 className="text-sm font-medium text-gray-900">All Emails</h3>
                          <p className="text-xs text-gray-500 mt-1">View all imported emails</p>
                          <p className="text-xs text-green-600 mt-2">
                            {emails.length} total emails
                          </p>
                        </div>
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                          selectedCategoryFilter === null 
                            ? 'bg-green-200 text-green-800' 
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {selectedCategoryFilter === null ? 'Selected' : 'View All'}
                        </span>
                      </div>
                    </div>
                    
                    <div className="pt-2 border-t border-gray-100">
                      <p className="text-xs text-gray-400">
                        {categories.length} categor{categories.length === 1 ? 'y' : 'ies'} created • Click to filter
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Add Category Section */}
            <div className="bg-white rounded-lg shadow p-4">
              <h2 className="text-base font-medium text-gray-900 mb-3">Add New Category</h2>
              <div className="space-y-3">
                {!showCreateCategory ? (
                  <button 
                    onClick={() => setShowCreateCategory(true)}
                    className="w-full px-3 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
                  >
                    Create Category
                  </button>
                ) : (
                  <form onSubmit={handleCreateCategory} className="space-y-3">
                    <div>
                      <label htmlFor="categoryName" className="block text-sm font-medium text-gray-700 mb-1">
                        Category Name
                      </label>
                      <input
                        type="text"
                        id="categoryName"
                        value={newCategory.name}
                        onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                        placeholder="e.g., Work, Personal, Newsletters"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="categoryDescription" className="block text-sm font-medium text-gray-700 mb-1">
                        Description
                      </label>
                      <textarea
                        id="categoryDescription"
                        value={newCategory.description}
                        onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })}
                        placeholder="Describe what emails belong in this category to help AI understand..."
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        required
                      />
                    </div>
                    <div className="flex space-x-2">
                      <button
                        type="submit"
                        className="flex-1 px-3 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700"
                      >
                        Save Category
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateCategory(false)
                          setNewCategory({ name: '', description: '' })
                        }}
                        className="flex-1 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
                <p className="text-gray-400 text-xs">
                  Create categories with descriptions to help AI understand how to sort your emails.
                </p>
              </div>
            </div>
          </div>

          {/* Email Processing Status */}
          <div className="mt-6 bg-white rounded-lg shadow p-4">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-base font-medium text-gray-900">
                {selectedCategoryFilter ? `Emails in Category` : '📧 Recent Activity'}
              </h2>
              <div className="text-sm text-gray-500">
                {filteredEmails.length} email{filteredEmails.length !== 1 ? 's' : ''}
                {selectedCategoryFilter && ' in this category'}
              </div>
            </div>
            
            {/* Bulk Actions Bar */}
            {isSelectMode && (
              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-4">
                    <span className="text-sm font-medium text-blue-900">
                      {selectedEmails.length} email{selectedEmails.length !== 1 ? 's' : ''} selected
                    </span>
                    <div className="flex space-x-2">
                      <button
                        onClick={selectAllEmails}
                        className="text-xs text-blue-600 hover:text-blue-800 underline"
                      >
                        Select All ({filteredEmails.slice((currentPage - 1) * emailsPerPage, currentPage * emailsPerPage).length})
                      </button>
                      <button
                        onClick={clearSelection}
                        className="text-xs text-blue-600 hover:text-blue-800 underline"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>
                  {selectedEmails.length > 0 && (
                    <div className="flex space-x-2">
                      <button
                        onClick={handleBulkDelete}
                        className="px-3 py-1 text-sm font-medium text-red-600 bg-red-100 border border-red-200 rounded hover:bg-red-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={isProcessing}
                      >
                        {isProcessing ? '⏳ Deleting...' : `🗑️ Delete (${selectedEmails.length})`}
                      </button>
                      <button
                        onClick={handleCategorizeSelected}
                        className="px-3 py-1 text-sm font-medium text-purple-600 bg-purple-100 border border-purple-200 rounded hover:bg-purple-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={isProcessing || categories.length === 0}
                      >
                        {isProcessing ? '⏳ Categorizing...' : `🤖 Categorize (${selectedEmails.length})`}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {filteredEmails.length === 0 ? (
              <div className="text-center py-8">
                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 002 2v10a2 2 0 002 2z" />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">
                  {selectedCategoryFilter ? 'No emails in this category' : 'No emails processed yet'}
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  {selectedCategoryFilter ? 'Try selecting a different category.' : 'Start by creating categories and fetching your emails.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {filteredEmails.slice((currentPage - 1) * emailsPerPage, currentPage * emailsPerPage).map((email, index) => (
                    <div 
                      key={email.id} 
                      className={`border-l-4 border-blue-200 pl-4 py-2 cursor-pointer hover:bg-gray-50 transition-colors ${
                        isSelectMode && selectedEmails.includes(email.id) ? 'bg-blue-50 border-blue-400' : ''
                      }`}
                      onClick={() => isSelectMode ? toggleEmailSelection(email.id) : openEmailModal(email)}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex items-start flex-1">
                          {isSelectMode && (
                            <input
                              type="checkbox"
                              checked={selectedEmails.includes(email.id)}
                              onChange={() => toggleEmailSelection(email.id)}
                              className="mt-1 mr-3"
                              onClick={(e) => e.stopPropagation()}
                            />
                          )}
                          <div className="flex-1">
                            <h4 className="text-sm font-medium text-gray-900 truncate">
                              {email.subject || 'No Subject'}
                            </h4>
                            <p className="text-xs text-gray-500 mt-1">
                              From: {email.sender} • {email.account?.email}
                            </p>
                            <p className="text-xs text-gray-400 mt-1">
                              {email.email_date ? new Date(email.email_date).toLocaleString() : 'No date'}
                            </p>
                            {email.categories && email.categories.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {email.categories.map((category) => (
                                  <span 
                                    key={category.id}
                                    className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200"
                                  >
                                    📁 {category.name}
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleRemoveCategory(email.id, category.id)
                                      }}
                                      className="ml-1 text-red-500 hover:text-red-700 text-xs"
                                    >
                                      ✕
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                            
                            {/* AI Summary Indicator */}
                            {email.ai_summary?.summary && (
                              <div className="mt-2">
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800 border border-purple-200">
                                  📝 AI Summary Available
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="ml-4 flex items-center space-x-2">
                          {!isSelectMode && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                openEmailModal(email)
                              }}
                              className="text-xs text-blue-600 hover:text-blue-800"
                            >
                              Read
                            </button>
                          )}
                          {email.categories && email.categories.length > 0 ? (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              ✅ {email.categories.length} {email.categories.length === 1 ? 'Category' : 'Categories'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                              ⏳ Uncategorized
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                
                {/* Pagination Controls */}
                {filteredEmails.length > emailsPerPage && (
                  <div className="flex items-center justify-between border-t pt-4">
                    <div className="text-sm text-gray-700">
                      Showing {(currentPage - 1) * emailsPerPage + 1} to {Math.min(currentPage * emailsPerPage, filteredEmails.length)} of {filteredEmails.length} emails
                    </div>
                    
                    <div className="flex space-x-2">
                      <button
                        onClick={() => setCurrentPage(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="px-3 py-1 text-sm border rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Previous
                      </button>
                      
                      <div className="flex space-x-1">
                        {Array.from({ length: Math.ceil(filteredEmails.length / emailsPerPage) }, (_, i) => i + 1).map((pageNum) => (
                          <button
                            key={pageNum}
                            onClick={() => setCurrentPage(pageNum)}
                            className={`px-3 py-1 text-sm border rounded ${
                              currentPage === pageNum 
                                ? 'bg-blue-600 text-white border-blue-600' 
                                : 'hover:bg-gray-50'
                            }`}
                          >
                            {pageNum}
                          </button>
                        ))}
                      </div>
                      
                      <button
                        onClick={() => setCurrentPage(currentPage + 1)}
                        disabled={currentPage === Math.ceil(filteredEmails.length / emailsPerPage)}
                        className="px-3 py-1 text-sm border rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Email Reading Modal */}
      {selectedEmail && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h2 className="text-xl font-semibold text-gray-900">
                    {selectedEmail.subject || 'No Subject'}
                  </h2>
                  <div className="mt-2 space-y-1">
                    <p className="text-sm text-gray-600">
                      <span className="font-medium">From:</span> {selectedEmail.sender}
                    </p>
                    <p className="text-sm text-gray-600">
                      <span className="font-medium">Account:</span> {selectedEmail.account?.email}
                    </p>
                    <p className="text-sm text-gray-600">
                      <span className="font-medium">Date:</span> {
                        selectedEmail.email_date 
                          ? new Date(selectedEmail.email_date).toLocaleString() 
                          : 'No date'
                      }
                    </p>
                    {selectedEmail.categories && selectedEmail.categories.length > 0 && (
                      <p className="text-sm text-gray-600 mb-2">
                        <span className="font-medium">Categories:</span> 
                        <div className="ml-1 inline-flex flex-wrap gap-1">
                          {selectedEmail.categories.map((category) => (
                            <span key={category.id} className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              {category.name}
                            </span>
                          ))}
                        </div>
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={closeEmailModal}
                  className="ml-4 text-gray-400 hover:text-gray-600"
                >
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            {/* AI Summary Section */}
            <div className="p-6 border-t border-gray-200">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-gray-900">📝 AI Summary</h3>
                {!selectedEmail.ai_summary?.summary && (
                  <button
                    onClick={() => handleGenerateSummary(selectedEmail.id)}
                    disabled={isSummarizing}
                    className="px-4 py-2 text-sm font-medium text-white bg-purple-600 border border-transparent rounded-md hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSummarizing ? '🤖 Generating...' : '📝 Generate Summary'}
                  </button>
                )}
              </div>
              
              {summaryError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
                  <p className="text-sm text-red-600">❌ {summaryError}</p>
                  <button
                    onClick={() => setSummaryError(null)}
                    className="mt-2 text-xs text-red-500 hover:text-red-700 underline"
                  >
                    Dismiss
                  </button>
                </div>
              )}
              
              {isSummarizing && (
                <div className="mb-4 p-4 bg-purple-50 border border-purple-200 rounded-lg">
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600 mr-3"></div>
                    <p className="text-sm text-purple-700">AI is analyzing the email content...</p>
                  </div>
                </div>
              )}
              
              {selectedEmail.ai_summary?.summary ? (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  {/* Summary Text */}
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-blue-900 mb-2">Summary</h4>
                    <p className="text-sm text-blue-800">{selectedEmail.ai_summary.summary}</p>
                  </div>
                  
                  {/* Key Points */}
                  {selectedEmail.ai_summary.keyPoints && selectedEmail.ai_summary.keyPoints.length > 0 && (
                    <div className="mb-4">
                      <h4 className="text-sm font-medium text-blue-900 mb-2">Key Points</h4>
                      <ul className="list-disc list-inside space-y-1">
                        {selectedEmail.ai_summary.keyPoints.map((point: string, index: number) => (
                          <li key={index} className="text-sm text-blue-800">{point}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {/* Status Indicators */}
                  <div className="flex flex-wrap gap-2">
                    {selectedEmail.ai_summary.actionRequired && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                        🔴 Action Required
                      </span>
                    )}
                    {selectedEmail.ai_summary.sentiment && (
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        selectedEmail.ai_summary.sentiment === 'positive' ? 'bg-green-100 text-green-800' :
                        selectedEmail.ai_summary.sentiment === 'negative' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {selectedEmail.ai_summary.sentiment === 'positive' ? '😊 Positive' :
                         selectedEmail.ai_summary.sentiment === 'negative' ? '😟 Negative' :
                         '😐 Neutral'}
                      </span>
                    )}
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                      🤖 AI Generated
                    </span>
                  </div>
                  
                  {/* Regenerate Option */}
                  <div className="mt-3 pt-3 border-t border-blue-200">
                    <button
                      onClick={() => {
                        // Clear existing summary and regenerate
                        setSelectedEmail({...selectedEmail, ai_summary: null})
                        handleGenerateSummary(selectedEmail.id)
                      }}
                      disabled={isSummarizing}
                      className="text-xs text-blue-600 hover:text-blue-800 underline disabled:opacity-50"
                    >
                      🔄 Regenerate Summary
                    </button>
                  </div>
                </div>
              ) : !isSummarizing && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                  <p className="text-sm text-gray-600 mb-2">No AI summary available for this email.</p>
                  <p className="text-xs text-gray-500">Click "Generate Summary" to create an AI-powered summary with key points and insights.</p>
                </div>
              )}
            </div>
            
            <div className="p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Email Content</h3>
              <div className="bg-gray-50 rounded-lg p-4 max-h-96 overflow-y-auto">
                <div className="prose prose-sm max-w-none">
                  {selectedEmail.content ? (
                    <div 
                      className="whitespace-pre-wrap text-sm text-gray-700"
                      dangerouslySetInnerHTML={{ 
                        __html: selectedEmail.content.replace(/\n/g, '<br>') 
                      }}
                    />
                  ) : (
                    <p className="text-gray-500 italic">No content available</p>
                  )}
                </div>
              </div>
            </div>
            
            {/* Manual Categorization Section */}
            {categories.length > 0 && (
              <div className="p-6 border-t border-gray-200 bg-gray-50">
                <h4 className="text-md font-medium text-gray-900 mb-3">Email Category Management</h4>
                
                {/* Current Categories */}
                {selectedEmail.categories && selectedEmail.categories.length > 0 ? (
                  <div className="mb-4">
                    <h5 className="text-sm font-medium text-gray-700 mb-2">Current Categories:</h5>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {selectedEmail.categories.map((category) => (
                        <div key={category.id} className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800 border border-blue-200">
                          📁 {category.name}
                          <button
                            onClick={() => handleRemoveCategory(selectedEmail.id, category.id)}
                            className="ml-2 text-blue-600 hover:text-blue-800 transition-colors"
                            title="Remove category"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() => handleRemoveAllCategories(selectedEmail.id)}
                      className="px-3 py-2 text-sm font-medium text-red-600 bg-red-100 border border-red-200 rounded-md hover:bg-red-200 transition-colors"
                    >
                      🗑️ Remove All Categories
                    </button>
                  </div>
                ) : (
                  <div className="mb-4">
                    <p className="text-sm text-gray-500 mb-3">This email has no categories assigned.</p>
                  </div>
                )}
                
                {/* Available Categories to Add */}
                <div>
                  <h5 className="text-sm font-medium text-gray-700 mb-2">
                    {selectedEmail.categories && selectedEmail.categories.length > 0 ? 'Add More Categories:' : 'Add Categories:'}
                  </h5>
                  <div className="flex flex-wrap gap-2">
                    {categories
                      .filter(cat => !selectedEmail.categories?.some(assigned => assigned.id === cat.id))
                      .map((category) => (
                        <button
                          key={category.id}
                          onClick={() => handleAddCategory(selectedEmail.id, category.id)}
                          className="px-3 py-2 text-sm font-medium text-green-600 bg-green-100 border border-green-200 rounded-md hover:bg-green-200 transition-colors"
                        >
                          ➕ {category.name}
                        </button>
                      ))}
                  </div>
                  {categories.filter(cat => !selectedEmail.categories?.some(assigned => assigned.id === cat.id)).length === 0 && (
                    <p className="text-sm text-gray-500 italic">All available categories are already assigned to this email.</p>
                  )}
                </div>
              </div>
            )}
            
            <div className="p-6 border-t border-gray-200 flex justify-end">
              <button
                onClick={closeEmailModal}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}