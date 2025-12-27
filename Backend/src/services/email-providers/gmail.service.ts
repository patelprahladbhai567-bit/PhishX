import axios from 'axios'
import { RawEmail } from '../../workers/email-sync.worker'
import { GoogleOAuthService } from '../oauth/google-oauth.service'

/**
 * Gmail Email Service
 * Fetch emails using Gmail API
 */

export class GmailService {
  private readonly GMAIL_API_BASE = 'https://www.googleapis.com/gmail/v1/users/me'
  private readonly SCOPES = ['https://www.googleapis.com/auth/gmail.readonly']
  private googleOAuth: GoogleOAuthService
  private retryCount: number = 0
  private maxRetries: number = 5 // Increased from 3 to 5
  private readonly BACKOFF_MS: number = 3000 // Start with 3 second backoff

  constructor() {
    this.googleOAuth = new GoogleOAuthService({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:8000/auth/google/callback',
    })
  }

  /**
   * Fetch new emails from Gmail with retry logic for rate limits
   */
  async fetchNewEmails(accessToken: string): Promise<RawEmail[]> {
    return this.fetchWithRetry(accessToken, 0)
  }

  /**
   * Recursive retry function with exponential backoff
   */
  private async fetchWithRetry(accessToken: string, retryAttempt: number): Promise<RawEmail[]> {
    try {
      console.log(`🔍 Gmail API: Fetching emails from inbox...`)
      const query = `newer_than:5m` // Changed from 1m to 5m to reduce API calls
      console.log(`   Query: ${query}`)
      console.log(`   Time window: last 5 minutes`)

      // List messages
      console.log(`   Making API request to Gmail...`)
      const messagesResponse = await axios.get(`${this.GMAIL_API_BASE}/messages`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        params: {
          q: query,
          maxResults: 10,
        },
      })

      const rawMessageIds = messagesResponse.data.messages?.map((m: any) => m.id) || []
      // Remove duplicates in case Gmail API returns same message ID multiple times
      const messageIds = [...new Set(rawMessageIds)]
      console.log(`   ✅ Gmail API returned ${rawMessageIds.length} messages (${messageIds.length} unique)`)

      if (messageIds.length === 0) {
        console.log(`   ℹ️  No new emails found in the last 5 minutes`)
        return []
      }

      // Fetch full messages
      console.log(`   📥 Fetching full message details for ${messageIds.length} emails...`)
      const emails: RawEmail[] = []

      for (const messageId of messageIds) {
        try {
          const messageResponse = await axios.get(`${this.GMAIL_API_BASE}/messages/${String(messageId)}`, {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
            params: {
              format: 'full',
            },
          })

          const message = messageResponse.data
          const headers = message.payload.headers

          // Parse headers
          const getHeader = (name: string) => headers.find((h: any) => h.name === name)?.value || ''

          // Parse email body
          const body = this.getMessageBody(message.payload)

          const email: RawEmail = {
            id: String(messageId),
            from: getHeader('From'),
            to: getHeader('To'),
            subject: getHeader('Subject'),
            date: new Date(parseInt(message.internalDate)),
            body: body.text,
            html: body.html,
            headers: Object.fromEntries(headers.map((h: any) => [h.name, h.value])),
            attachments: this.parseAttachments(message.payload),
          }

          emails.push(email)
          console.log(`     ✅ Fetched: "${email.subject.substring(0, 50)}" from ${email.from.substring(0, 30)}`)
        } catch (error) {
          console.error(`     ❌ Failed to fetch message ${messageId}:`, error instanceof Error ? error.message : error)
        }
      }

      console.log(`   ✅ Successfully parsed ${emails.length}/${messageIds.length} emails`)
      return emails
    } catch (error) {
      // Handle rate limit with retry
      if (axios.isAxiosError(error) && error.response?.status === 429) {
        const retryAfter = error.response?.data?.error?.message || ''
        console.warn(`⚠️  Gmail API rate limit hit (429)`)
        console.warn(`   Message: ${retryAfter}`)
        
        if (retryAttempt < this.maxRetries) {
          // Use longer backoff to respect Google's rate limit
          const delayMs = Math.min(5000 * Math.pow(2, retryAttempt), 120000) // exponential backoff, max 120s
          console.warn(`   ⏳ Retrying in ${delayMs}ms... (attempt ${retryAttempt + 1}/${this.maxRetries})`)
          console.warn(`   💡 Tip: Sync interval is 5 minutes to respect API quotas`)
          
          await new Promise(resolve => setTimeout(resolve, delayMs))
          return this.fetchWithRetry(accessToken, retryAttempt + 1)
        } else {
          console.error(`❌ Gmail API rate limit - max retries (${this.maxRetries}) exceeded`)
          console.error(`   📌 Rate limits reset at: ${retryAfter}`)
          console.error(`   💡 Next sync attempt in 5 minutes`)
          return []
        }
      }

      console.error(`❌ Gmail API error:`, error instanceof Error ? error.message : error)
      if (axios.isAxiosError(error)) {
        console.error(`   HTTP Status: ${error.response?.status}`)
        console.error(`   Response: ${JSON.stringify(error.response?.data)}`)
      }
      return []
    }
  }

  /**
   * Extract body from message payload
   */
  private getMessageBody(payload: any): { text: string; html?: string } {
    let text = ''
    let html = undefined

    if (payload.parts) {
      for (const part of payload.parts) {
        if (part.mimeType === 'text/plain') {
          text = this.decodeBody(part.body.data)
        } else if (part.mimeType === 'text/html') {
          html = this.decodeBody(part.body.data)
        }
      }
    } else if (payload.body.data) {
      text = this.decodeBody(payload.body.data)
    }

    return { text, html }
  }

  /**
   * Decode base64 body
   */
  private decodeBody(data?: string): string {
    if (!data) return ''
    return Buffer.from(data, 'base64').toString('utf-8')
  }

  /**
   * Parse attachments from message
   */
  private parseAttachments(payload: any): RawEmail['attachments'] {
    const attachments: RawEmail['attachments'] = []

    if (!payload.parts) return attachments

    for (const part of payload.parts) {
      if (part.filename) {
        attachments.push({
          filename: part.filename,
          mimeType: part.mimeType,
          data: Buffer.from(part.body.data || '', 'base64'),
        })
      }
    }

    return attachments
  }

  /**
   * Refresh access token
   */
  async refreshAccessToken(refreshToken: string): Promise<{ access_token: string; expires_in: number }> {
    try {
      const tokenResponse = await this.googleOAuth.refreshAccessToken(refreshToken)
      return {
        access_token: tokenResponse.access_token,
        expires_in: tokenResponse.expires_in,
      }
    } catch (error) {
      console.error('Failed to refresh Gmail access token:', error)
      throw error
    }
  }
}

export const gmailService = new GmailService()
