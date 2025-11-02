import { google } from 'googleapis'
import { EMAIL_CONFIG, getGmailQuery } from '@/config/email.config'

export interface GmailMessage {
  id: string
  messageId?: string
  threadId?: string
  subject: string
  sender: string
  recipient?: string
  content: string
  htmlContent?: string
  date: string
}

export class GmailClient {
  private gmail: any

  constructor(accessToken: string) {
    const auth = new google.auth.OAuth2()
    auth.setCredentials({ access_token: accessToken })
    this.gmail = google.gmail({ version: 'v1', auth })
  }

  async getMessages(maxResults: number = EMAIL_CONFIG.MAX_EMAILS_PER_FETCH): Promise<GmailMessage[]> {
    try {
      const response = await this.gmail.users.messages.list({
        userId: 'me',
        maxResults,
        q: getGmailQuery(),
      })

      const messages = response.data.messages || []
      const emailPromises = messages.map((message: any) => this.getMessage(message.id))
      
      return Promise.all(emailPromises)
    } catch (error) {
      console.error('Error fetching messages:', error)
      throw error
    }
  }

  async getMessage(messageId: string): Promise<GmailMessage> {
    try {
      const response = await this.gmail.users.messages.get({
        userId: 'me',
        id: messageId,
        format: 'full',
      })

      const message = response.data
      const headers = message.payload.headers || []
      
      const subject = headers.find((h: any) => h.name === 'Subject')?.value || 'No Subject'
      const from = headers.find((h: any) => h.name === 'From')?.value || 'Unknown Sender'
      const to = headers.find((h: any) => h.name === 'To')?.value || ''
      const date = headers.find((h: any) => h.name === 'Date')?.value || new Date().toISOString()

      // Extract email content
      let content = ''
      let htmlContent = ''
      
      if (message.payload.body?.data) {
        content = Buffer.from(message.payload.body.data, 'base64').toString('utf-8')
      } else if (message.payload.parts) {
        // Handle multipart messages
        const textPart = message.payload.parts.find((part: any) => 
          part.mimeType === 'text/plain'
        )
        const htmlPart = message.payload.parts.find((part: any) => 
          part.mimeType === 'text/html'
        )
        
        if (textPart?.body?.data) {
          content = Buffer.from(textPart.body.data, 'base64').toString('utf-8')
        }
        if (htmlPart?.body?.data) {
          htmlContent = Buffer.from(htmlPart.body.data, 'base64').toString('utf-8')
        }
      }

      return {
        id: messageId,
        messageId: message.id,
        threadId: message.threadId,
        subject,
        sender: from,
        recipient: to,
        content: content.substring(0, EMAIL_CONFIG.MAX_CONTENT_LENGTH),
        htmlContent: htmlContent ? htmlContent.substring(0, EMAIL_CONFIG.MAX_HTML_CONTENT_LENGTH) : undefined,
        date,
      }
    } catch (error) {
      console.error('Error fetching message:', error)
      throw error
    }
  }

  async archiveMessage(messageId: string): Promise<void> {
    try {
      await this.gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: {
          removeLabelIds: ['INBOX'],
        },
      })
    } catch (error) {
      console.error('Error archiving message:', error)
      throw error
    }
  }

  async deleteMessage(messageId: string): Promise<void> {
    try {
      await this.gmail.users.messages.delete({
        userId: 'me',
        id: messageId,
      })
      console.log(`🗑️ Successfully deleted message ${messageId} from Gmail`)
    } catch (error) {
      console.error('Error deleting message:', error)
      throw error
    }
  }

  async markAsSpam(messageId: string): Promise<void> {
    try {
      await this.gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: {
          addLabelIds: ['SPAM'],
          removeLabelIds: ['INBOX']
        }
      })
      console.log(`🚫 Successfully marked message ${messageId} as spam`)
    } catch (error) {
      console.error('Error marking message as spam:', error)
      throw error
    }
  }
}