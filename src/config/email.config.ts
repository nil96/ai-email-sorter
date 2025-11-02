// Email processing configuration
export const EMAIL_CONFIG = {
  // Maximum number of emails to fetch per account in one operation
  MAX_EMAILS_PER_FETCH: 10000, // Increased limit for production use
  
  // Maximum content length to store (to prevent database bloat)
  MAX_CONTENT_LENGTH: 5000,
  MAX_HTML_CONTENT_LENGTH: 10000,
  
  // Gmail API settings - fetch from inbox only
  GMAIL_QUERY: 'in:inbox', // Fetch emails from inbox only
  
  // Rate limiting
  DELAY_BETWEEN_ACCOUNTS_MS: 1000, // 1 second delay between processing accounts
}

// Helper function to get email fetch limit
export function getEmailFetchLimit(): number {
  return EMAIL_CONFIG.MAX_EMAILS_PER_FETCH
}

// Helper function to get Gmail query
export function getGmailQuery(): string {
  return EMAIL_CONFIG.GMAIL_QUERY
}