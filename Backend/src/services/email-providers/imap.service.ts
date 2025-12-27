import Imap from 'imap'
import { simpleParser } from 'mailparser'
import { RawEmail } from '../../workers/email-sync.worker'

/**
 * IMAP Email Service
 * Fetch emails using IMAP protocol (for generic email accounts)
 */

export class IMAPService {
  /**
   * Fetch new emails via IMAP
   */
  async fetchNewEmails(email: string, password: string): Promise<RawEmail[]> {
    return new Promise((resolve, reject) => {
      const imap = new Imap({
        user: email,
        password: password,
        host: 'imap.gmail.com', // Default to Gmail, can be made dynamic
        port: 993,
        tls: true,
      })

      const emails: RawEmail[] = []

      imap.openBox('INBOX', false, async (err, mailbox) => {
        if (err) {
          reject(err)
          return
        }

        try {
          // Search for emails from the last 1 minute
          const oneDayAgo = new Date(Date.now() - 86400000)
          const searchCriteria = ['UNSEEN', ['SINCE', oneDayAgo]]

          imap.search(searchCriteria, async (err, results) => {
            if (err) {
              reject(err)
              return
            }

            if (!results || results.length === 0) {
              imap.end()
              resolve([])
              return
            }

            const f = imap.fetch(results, { bodies: '' })

            f.on('message', (msg: Imap.ImapMessage) => {
              simpleParser(msg as any, async (err: Error | null, parsed: any) => {
                if (err) {
                  console.error('Error parsing email:', err)
                  return
                }

                // Extract all headers from parsed email (mailparser provides headers object)
                const allHeaders: Record<string, string> = {
                  'Subject': parsed.subject || '',
                  'From': parsed.from?.text || '',
                  'To': parsed.to?.text || '',
                  'Date': parsed.date?.toISOString() || '',
                  'Message-ID': parsed.messageId || '',
                }

                // Add authentication headers if available
                if (parsed.headers) {
                  // mailparser headers object contains all email headers
                  const headerKeys = Object.keys(parsed.headers)
                  for (const key of headerKeys) {
                    const headerValue = parsed.headers[key]
                    if (Array.isArray(headerValue)) {
                      allHeaders[key] = headerValue.join(', ')
                    } else if (typeof headerValue === 'string') {
                      allHeaders[key] = headerValue
                    } else if (headerValue?.text) {
                      allHeaders[key] = headerValue.text
                    }
                  }
                }

                const email: RawEmail = {
                  id: parsed.messageId || Date.now().toString(),
                  from: parsed.from?.text || '',
                  to: parsed.to?.text || '',
                  subject: parsed.subject || '',
                  date: parsed.date || new Date(),
                  body: parsed.text || '',
                  html: parsed.html || undefined,
                  attachments: parsed.attachments?.map((att: any) => ({
                    filename: att.filename || 'attachment',
                    mimeType: att.contentType,
                    data: att.content,
                  })),
                  headers: allHeaders,
                }

                emails.push(email)
              })
            })

            f.on('error', (err) => {
              reject(err)
            })

            f.on('end', () => {
              imap.end()
              resolve(emails)
            })
          })
        } catch (error) {
          reject(error)
        }
      })

      imap.end()
    })
  }
}

export const imapService = new IMAPService()
