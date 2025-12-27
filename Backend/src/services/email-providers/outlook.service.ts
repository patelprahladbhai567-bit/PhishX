import axios from 'axios'
import { RawEmail } from '../../workers/email-sync.worker'
import { MicrosoftOAuthService } from '../oauth/microsoft-oauth.service'

/**
 * Outlook Email Service
 * Fetch emails using Microsoft Graph API
 */

export class OutlookService {
  private readonly GRAPH_API_BASE = 'https://graph.microsoft.com/v1.0'
  private microsoftOAuth: MicrosoftOAuthService
  private retryCount: number = 0
  private maxRetries: number = 3

  constructor() {
    this.microsoftOAuth = new MicrosoftOAuthService({
      clientId: process.env.MICROSOFT_CLIENT_ID || '',
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET || '',
      redirectUri: process.env.MICROSOFT_REDIRECT_URI || 'http://localhost:8000/auth/outlook/callback',
      tenantId: process.env.MICROSOFT_TENANT_ID || 'common',
    })
  }

  /**
   * Fetch new emails from Outlook with retry logic
   */
  async fetchNewEmails(accessToken: string): Promise<RawEmail[]> {
    return this.fetchWithRetry(accessToken, 0)
  }

  /**
   * Recursive retry function with exponential backoff
   */
  private async fetchWithRetry(accessToken: string, retryAttempt: number): Promise<RawEmail[]> {
    try {
      const oneMinuteAgo = new Date(Date.now() - 60000).toISOString()

      // Filter: messages received in last minute, from inbox
      const filter = `receivedDateTime ge ${oneMinuteAgo}`

      const response = await axios.get(`${this.GRAPH_API_BASE}/me/mailFolders/inbox/messages`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        params: {
          $filter: filter,
          $select: 'id,subject,from,toRecipients,receivedDateTime,bodyPreview,uniqueBody,hasAttachments',
          $top: 10,
          $orderby: 'receivedDateTime desc',
        },
      })

      const messages = response.data.value || []
      const emails: RawEmail[] = []

      for (const message of messages) {
        try {
          // Fetch full message including body and headers
          const fullMessageResponse = await axios.get(`${this.GRAPH_API_BASE}/me/messages/${message.id}`, {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
            params: {
              $select: 'id,subject,from,toRecipients,receivedDateTime,bodyPreview,uniqueBody,hasAttachments,internetMessageHeaders,internetMessageId',
            },
          })

          const fullMessage = fullMessageResponse.data

          // Extract headers from Outlook message
          // Outlook Graph API provides internetMessageHeaders array
          const headers: Record<string, string> = {
            'Subject': fullMessage.subject || '',
            'From': fullMessage.from?.emailAddress?.address || '',
            'To': fullMessage.toRecipients?.map((r: any) => r.emailAddress.address).join(', ') || '',
            'Date': fullMessage.receivedDateTime || '',
            'Message-ID': fullMessage.internetMessageId || fullMessage.id || '',
          }

          // Add internetMessageHeaders if available (contains SPF, DKIM, DMARC headers)
          if (fullMessage.internetMessageHeaders && Array.isArray(fullMessage.internetMessageHeaders)) {
            for (const header of fullMessage.internetMessageHeaders) {
              if (header.name && header.value) {
                // Combine multiple values for same header name
                if (headers[header.name]) {
                  headers[header.name] += ', ' + header.value
                } else {
                  headers[header.name] = header.value
                }
              }
            }
          }

          const email: RawEmail = {
            id: message.id,
            from: fullMessage.from?.emailAddress?.address || '',
            to: fullMessage.toRecipients?.map((r: any) => r.emailAddress.address).join(', ') || '',
            subject: fullMessage.subject || '',
            date: new Date(fullMessage.receivedDateTime),
            body: fullMessage.bodyPreview || '',
            html: fullMessage.uniqueBody?.content || undefined,
            attachments: await this.fetchAttachments(accessToken, message.id),
            headers: headers,
          }

          emails.push(email)
        } catch (error) {
          console.error(`Failed to fetch full Outlook message ${message.id}:`, error)
        }
      }

      return emails
    } catch (error) {
      // Handle rate limit with retry
      if (axios.isAxiosError(error) && error.response?.status === 429) {
        console.warn(`⚠️  Outlook API rate limit hit (429)`)
        
        if (retryAttempt < this.maxRetries) {
          const delayMs = Math.min(1000 * Math.pow(2, retryAttempt), 60000) // exponential backoff
          console.warn(`   ⏳ Retrying in ${delayMs}ms... (attempt ${retryAttempt + 1}/${this.maxRetries})`)
          
          await new Promise(resolve => setTimeout(resolve, delayMs))
          return this.fetchWithRetry(accessToken, retryAttempt + 1)
        } else {
          console.error(`❌ Outlook API rate limit - max retries (${this.maxRetries}) exceeded`)
          return []
        }
      }

      console.error('❌ Failed to fetch Outlook emails:', error instanceof Error ? error.message : error)
      return []
    }
  }

  /**
   * Fetch attachments for a message
   */
  private async fetchAttachments(accessToken: string, messageId: string): Promise<RawEmail['attachments']> {
    try {
      const response = await axios.get(`${this.GRAPH_API_BASE}/me/messages/${messageId}/attachments`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      const attachments: RawEmail['attachments'] = []

      for (const attachment of response.data.value || []) {
        if (attachment['@odata.type'] === '#microsoft.graph.fileAttachment') {
          attachments.push({
            filename: attachment.name,
            mimeType: attachment.contentType,
            data: Buffer.from(attachment.contentBytes, 'base64'),
          })
        }
      }

      return attachments
    } catch (error) {
      console.error(`Failed to fetch attachments for message ${messageId}:`, error)
      return []
    }
  }

  /**
   * Refresh access token
   */
  async refreshAccessToken(refreshToken: string): Promise<{ access_token: string; expires_in: number }> {
    try {
      const tokenResponse = await this.microsoftOAuth.refreshAccessToken(refreshToken)
      return {
        access_token: tokenResponse.access_token,
        expires_in: tokenResponse.expires_in,
      }
    } catch (error) {
      console.error('Failed to refresh Outlook access token:', error)
      throw error
    }
  }
}

export const outlookService = new OutlookService()
