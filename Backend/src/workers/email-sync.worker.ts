import { prisma } from '../database/prisma'
import { integrationService } from '../services/integration.service'
import { gmailService } from '../services/email-providers/gmail.service'
import { outlookService } from '../services/email-providers/outlook.service'
import { imapService } from '../services/email-providers/imap.service'
import { extractAllURLs } from '../utils/url-extractor'
import crypto from 'crypto'

/**
 * Email Sync Worker
 * Runs every 1 minute to fetch new emails from connected providers
 * For each user with active integrations
 */

export interface RawEmail {
  id: string
  from: string
  to: string
  subject: string
  date: Date
  body: string
  html?: string
  provider?: string
  attachments?: Array<{
    filename: string
    mimeType: string
    data: Buffer
  }>
  headers?: Record<string, string>
}

export class EmailSyncWorker {
  private static lastReportTime: Map<string, number> = new Map() // Track last report time per org
  private static syncIntervalMs: number = 60000 // 1 minute for real-time email fetching
  private static retryCount: number = 0
  private static maxRetries: number = 5
  private static rateLimitBackoffUntil: Map<string, number> = new Map() // Track rate limit backoff per provider

  /**
   * Start the cron job with configurable interval
   */
  static start() {
    console.log('📧 Email Sync Worker started - runs every 1 minute')
    console.log('📧 Admin reports sent every 12 hours')
    console.log('🔄 Rate limit handling: Exponential backoff enabled')

    // Run immediately on startup
    this.executeSync()

    // Then run every 1 minute (60000 ms) for real-time email fetching
    setInterval(() => {
      this.executeSync()
    }, this.syncIntervalMs)
  }

  /**
   * Main execution cycle - runs every 1 minute
   */
  private static async executeSync() {
    try {
      const cycleTime = new Date().toISOString()
      console.log(`\n⏰ [${cycleTime}] Starting email sync cycle...`)

      // DEBUG: Check how many emails are in the database
      const databaseEmailCount = await prisma.emailScan.count()
      console.log(`📧 [DEBUG] Total emails in database: ${databaseEmailCount}`)
      
      // Get all users with at least one active integration
      const usersWithIntegrations = await prisma.user.findMany({
        where: {
          connected: true,
        },
        include: {
          integrations: {
            where: {
              isActive: true,
            },
          },
        },
      })

      if (usersWithIntegrations.length === 0) {
        console.log(`ℹ️  No users with active integrations found`)
        await this.sendAdminReport()
        console.log(`📊 Cycle completed with no active users\n`)
        return
      }

      console.log(`👥 Found ${usersWithIntegrations.length} user(s) with active integrations`)
      usersWithIntegrations.forEach((u: any) => console.log(`  - ${u.email} (${u.integrations.length} integration(s))`))

      // Process each user
      let totalEmails = 0
      let processedEmails = 0

      for (const user of usersWithIntegrations) {
        console.log(`\n👤 Processing user: ${user.email}`)

        // Process each integration for this user
        for (const integration of user.integrations) {
          try {
            await this.syncUserIntegration(user.id, integration.id, integration.provider as 'gmail' | 'outlook' | 'imap')
          } catch (error) {
            console.error(`❌ Error syncing ${integration.provider} for user ${user.email}:`, error instanceof Error ? error.message : error)
          }
        }
      }

      console.log(`\n✅ Email sync cycle completed at ${new Date().toISOString()}`)

      // Send admin reports (12-hour throttling per org)
      await this.sendAdminReport()

      console.log(`📊 Admin dashboard available for organization statistics\n`)
    } catch (error) {
      console.error('❌ Email sync worker error:', error instanceof Error ? error.message : error)
    }
  }

  /**
   * Send email scan results to organization admin (every 12 hours)
   */
  private static async sendAdminReport() {
    try {
      const now = Date.now()
      const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000 // 12 hours in milliseconds

      // Get today's scans with user info to get orgId
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      const scans = await prisma.emailScan.findMany({
        where: {
          createdAt: {
            gte: today,
          },
          status: 'COMPLETED',
        },
        orderBy: {
          riskLevel: 'desc',
        },
        take: 100,
      })

      if (scans.length === 0) {
        return
      }

      // Group scans by user first to get orgId
      const scansByOrg = new Map<string, any[]>()
      for (const scan of scans) {
        const user = await prisma.user.findUnique({ where: { id: scan.userId } })
        if (!user) continue

        if (!scansByOrg.has(user.orgId)) {
          scansByOrg.set(user.orgId, [])
        }
        scansByOrg.get(user.orgId)!.push(scan)
      }

      const { sendScanResultEmailToAdmin } = await import('../services/email.service')

      // Send email to each organization's admin (only if 12 hours have passed)
      for (const [orgId, orgScans] of scansByOrg) {
        const lastReportTimeForOrg = this.lastReportTime.get(orgId) || 0
        const timeSinceLastReport = now - lastReportTimeForOrg

        // Only send if 12 hours have passed since last report
        if (timeSinceLastReport < TWELVE_HOURS_MS) {
          const hoursRemaining = Math.ceil((TWELVE_HOURS_MS - timeSinceLastReport) / (60 * 60 * 1000))
          console.log(`⏳ Skipping report for org ${orgId} - next report in ${hoursRemaining}h`)
          continue
        }

        // Find org admin
        const admin = await prisma.user.findFirst({
          where: {
            orgId: orgId,
            role: 'ADMIN',
          },
        })

        if (!admin?.email) {
          continue
        }

        // Calculate statistics for this org
        const highRiskCount = orgScans.filter(s => s.riskLevel === 'HIGH' || s.riskLevel === 'CRITICAL').length
        const mediumRiskCount = orgScans.filter(s => s.riskLevel === 'MEDIUM').length
        const lowRiskCount = orgScans.filter(s => s.riskLevel === 'LOW').length

        // Calculate high risk count per user
        const userRiskMap = new Map<string, { userName: string; userEmail: string; highRiskCount: number }>()
        for (const scan of orgScans) {
          const user = await prisma.user.findUnique({ where: { id: scan.userId } })
          if (!user) continue

          if (!userRiskMap.has(scan.userId)) {
            userRiskMap.set(scan.userId, {
              userName: user.name || 'Unknown',
              userEmail: user.email,
              highRiskCount: 0,
            })
          }

          if (scan.riskLevel === 'HIGH' || scan.riskLevel === 'CRITICAL') {
            const userData = userRiskMap.get(scan.userId)!
            userData.highRiskCount++
          }
        }

        const userRiskCounts = Array.from(userRiskMap.values()).sort(
          (a, b) => b.highRiskCount - a.highRiskCount
        )

        // Get top threats for this org
        const topThreats = orgScans
          .filter(s => s.riskLevel === 'HIGH' || s.riskLevel === 'CRITICAL' || s.riskLevel === 'MEDIUM')
          .slice(0, 5)
          .map(s => ({
            from: s.from,
            subject: s.subject,
            riskLevel: s.riskLevel || 'UNKNOWN',
          }))

        await sendScanResultEmailToAdmin(admin.email, {
          totalScanned: orgScans.length,
          highRiskCount,
          mediumRiskCount,
          lowRiskCount,
          topThreats,
          userRiskCounts,
        })

        // Update the last report time for this org
        this.lastReportTime.set(orgId, now)
        console.log(`📧 Admin report sent to ${admin.email} for org ${orgId} (${orgScans.length} scans, ${highRiskCount} high risk)`)
      }
    } catch (error) {
      console.error('Error sending admin report:', error)
    }
  }

  /**
   * Sync a single user's integration
   */
  private static async syncUserIntegration(userId: string, integrationId: string, provider: 'gmail' | 'outlook' | 'imap') {
    const integration = await integrationService.getIntegration(integrationId)

    if (!integration) {
      console.warn(`Integration ${integrationId} not found`)
      return
    }

    console.log(`  📥 Fetching emails from ${provider}...`)

    let emails: RawEmail[] = []

    try {
      // Get access token (with auto-refresh if needed)
      let refreshFn: (refreshToken: string) => Promise<{ access_token: string; expires_in: number }>
      
      if (provider === 'gmail') {
        // For Gmail, we need to use Google OAuth service for token refresh
        refreshFn = async (token) => {
          try {
            const result = await gmailService.refreshAccessToken(token)
            return result
          } catch (err) {
            console.error('Gmail token refresh failed - email provider may be disconnected')
            throw err
          }
        }
      } else if (provider === 'outlook') {
        refreshFn = async (token) => {
          try {
            const result = await outlookService.refreshAccessToken(token)
            return result
          } catch (err) {
            console.error('Outlook token refresh failed - email provider may be disconnected')
            throw err
          }
        }
      } else {
        // IMAP doesn't need token refresh
        refreshFn = (token) => Promise.resolve({ access_token: token, expires_in: 3600 })
      }
      
      const accessToken = await integrationService.getValidAccessToken(integrationId, refreshFn)

      // Fetch new emails based on provider
      console.log(`  🔐 Access token obtained for ${provider} provider`)
      console.log(`  📥 Fetching new emails from ${provider}...`)
      
      if (provider === 'gmail') {
        emails = await gmailService.fetchNewEmails(accessToken)
      } else if (provider === 'outlook') {
        emails = await outlookService.fetchNewEmails(accessToken)
      } else if (provider === 'imap') {
        emails = await imapService.fetchNewEmails(integration.email!, integration.accessToken!)
      }

      // Add provider to each email
      emails = emails.map(e => ({ ...e, provider }))

      console.log(`  ✅ Successfully fetched ${emails.length} email(s) from ${provider}`)
      if (emails.length > 0) {
        console.log(`  📊 Email summary from ${provider}:`)
        emails.slice(0, 3).forEach((e, idx) => {
          console.log(`     ${idx + 1}. From: ${e.from.substring(0, 40)} | Subject: ${e.subject.substring(0, 40)}`)
        })
        if (emails.length > 3) {
          console.log(`     ... and ${emails.length - 3} more email(s)`)
        }
      }

      // Process emails sequentially to ensure deduplication works correctly
      // (parallel processing + deduplication check = race condition)
      if (emails.length > 0) {
        console.log(`  ⚙️  Processing ${emails.length} email(s) for scanning...`)
        for (let idx = 0; idx < emails.length; idx++) {
          const email = emails[idx]
          try {
            console.log(`  📧 [${idx + 1}/${emails.length}] Processing email:`, {
              id: email.id.substring(0, 12),
              from: email.from.substring(0, 40),
              subject: email.subject.substring(0, 50),
              date: email.date.toISOString()
            })
            await this.sendEmailToScanning(userId, integration.id, integration.provider, email)
          } catch (error) {
            console.error(`    ❌ Error processing email from ${email.from}:`, error)
          }
        }
        console.log(`  ✅ All ${emails.length} email(s) processed`)
      }
    } catch (error) {
      console.error(`  ❌ Failed to fetch emails from ${provider}:`, error)
    }
  }

  /**
   * Send email to scanning API
   */
  private static async sendEmailToScanning(userId: string, integrationId: string, provider: string, email: RawEmail) {
    try {
      console.log(`    ✨ NEW EMAIL DETECTED - Creating scan record...`)
      
      // Extract URLs from email body and HTML
      console.log(`    🔗 Extracting URLs from email content...`)
      const { urls, shortUrls, domains } = extractAllURLs(email.body, email.html)
      console.log(`       Found ${urls.length} URLs (${shortUrls.length} short URLs, ${domains.length} domains)`)

      // Get user's organization
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, orgId: true, email: true, pushoverUserKey: true }
      })

      if (!user?.orgId) {
        console.error(`    ❌ User ${userId} has no organization`)
        return
      }

      // Create scan record
      const messageHash = `${provider}-${email.id}`
      
      // Check if this email already exists by messageHash (provider-specific deduplication)
      const existingScan = await prisma.emailScan.findUnique({
        where: { messageHash },
      })
      
      if (existingScan) {
        console.log(`    ⏭️  Email already scanned (messageHash: ${messageHash.substring(0, 20)}...), skipping`)
        return
      }
      
      // ALSO check for content-based duplicates to handle emails appearing in multiple Gmail labels/folders
      // Gmail returns the same email with different IDs when it's in multiple labels
      // So we deduplicate by: from + subject + emailDate (within same organization)
      const emailDate = new Date(email.date)
      emailDate.setHours(0, 0, 0, 0) // Normalize to start of day for comparison
      
      const contentDuplicate = await prisma.emailScan.findFirst({
        where: {
          orgId: user.orgId,
          from: email.from,
          subject: email.subject,
          emailDate: {
            gte: emailDate,
            lt: new Date(emailDate.getTime() + 24 * 60 * 60 * 1000) // Same day
          }
        }
      })
      
      if (contentDuplicate) {
        console.log(`    ⏭️  Email already scanned (from="${email.from}", subject="${email.subject.substring(0, 40)}", same day), skipping (content duplicate)`)
        return
      }
      
      const scan = await prisma.emailScan.create({
        data: {
          userId,
          orgId: user.orgId,
          integrationId,
          provider,
          messageHash,
          from: email.from,
          to: email.to,
          subject: email.subject,
          body: email.body,
          html: email.html,
          headers: email.headers as Record<string, string>,
          emailDate: email.date,
          status: 'PROCESSING',
          createdAt: new Date(),
        },
      })

      console.log(`    ✅ Scan record created: ${scan.id.substring(0, 12)}...`)
      console.log(`    📋 Email Details:`)
      console.log(`       From: ${email.from}`)
      console.log(`       To: ${email.to}`)
      console.log(`       Subject: ${email.subject}`)
      console.log(`       Date: ${email.date.toISOString()}`)
      console.log(`    🚀 Starting automated threat analysis...`)
      console.log(`       ↳ 📬 Pushover notification will be sent upon scan completion`)

      // Perform scan
      try {
        const { emailScanningServiceV2 } = await import('../services/email-scanning-v2.service');
        console.log(`    ⚙️  Starting email scan...`)
        console.log(`       📊 Risk analysis in progress...`)
        
        const scanResult = await emailScanningServiceV2.scanEmail(
          scan.id, 
          email.from, 
          email.to || '', 
          email.subject, 
          email.body, 
          email.html, 
          email.headers as Record<string, string> || {},
          urls,
          userId, 
          user.orgId || undefined
        );
        
        console.log(`    ✅ Scan complete`)
        console.log(`       Detection Score: critical-${scanResult.detectionScore.critical}, high-${scanResult.detectionScore.high}, medium-${scanResult.detectionScore.medium}`)
        console.log(`       Final Risk Level: ${scanResult.finalRiskLevel}`)
        
        // Update scan record with results
        const updatedScan = await prisma.emailScan.update({
          where: { id: scan.id },
          data: {
            status: 'COMPLETED',
            riskLevel: scanResult.finalRiskLevel,
            ...(scanResult.detectionScore && { detectionScore: scanResult.detectionScore as any }),
            ...(scanResult.suggestions && { suggestions: scanResult.suggestions as any }),
            // Map V2 detection results
            ...(scanResult.isInsider && { isInsider: scanResult.isInsider }),
            ...(scanResult.vipSpoofRisk && { vipSpoofRisk: scanResult.vipSpoofRisk }),
            ...(scanResult.blocklistRisk && { blocklistRisk: scanResult.blocklistRisk }),
            ...(scanResult.domainAgeRisk && { domainAgeRisk: scanResult.domainAgeRisk }),
            ...(scanResult.urlScanRisk && { urlScanRisk: scanResult.urlScanRisk }),
            ...(scanResult.shortUrlRisk && { shortUrlRisk: scanResult.shortUrlRisk }),
            ...(scanResult.fraudDomainRisk && { fraudDomainRisk: scanResult.fraudDomainRisk }),
            ...(scanResult.spfResult && { spfResult: scanResult.spfResult }),
            ...(scanResult.dkimResult && { dkimResult: scanResult.dkimResult }),
            ...(scanResult.dmarcResult && { dmarcResult: scanResult.dmarcResult }),
            ...(scanResult.authRisk && { authRisk: scanResult.authRisk }),
            ...(scanResult.keywordRisk && { keywordRisk: scanResult.keywordRisk }),
            reportSentAt: new Date()
          },
        });
        
        console.log(`       ✅ Database updated successfully`)
        
        // TRIGGER ALERTS for internal emails OR risky emails
        if (scanResult.finalRiskLevel !== 'SAFE' || scanResult.isInsider) {
          try {
            const { alertingService } = await import('../services/alerting.service')
            const isInternalEmail = scanResult.isInsider
            const alertMessage = isInternalEmail 
              ? `📧 Internal email from ${email.from}` 
              : `Email scanned - Risk Level: ${scanResult.finalRiskLevel}`

            console.log(`       📲 Sending alert: ${alertMessage}`)

            // Create alert record (which automatically sends Pushover notification)
            const alert = await alertingService.createAlert({
              scanId: updatedScan.id,
              userId: user.id,
              orgId: user.orgId || '',
              riskLevel: scanResult.finalRiskLevel,
              subject: email.subject || 'No subject',
              from: email.from,
              message: alertMessage,
            })

            console.log(`       ✅ Alert created and Pushover notification sent: ${alertMessage}`)
          } catch (alertErr) {
            console.error(`       ⚠️ Alert creation failed:`, alertErr)
          }
        } else {
          console.log(`       ✅ SAFE external email - no notification sent`)
        }
      } catch (scanErr) {
        console.error(`    ❌ Error during email scan:`, scanErr instanceof Error ? scanErr.message : scanErr);
        // Mark as failed
        try {
          await prisma.emailScan.update({
            where: { id: scan.id },
            data: {
              status: 'FAILED',
              riskLevel: 'CRITICAL'
            }
          })
        } catch (updateErr) {
          console.error(`    ❌ Could not update scan status:`, updateErr)
        }
      }

      return scan
    } catch (error) {
      console.error(`    ❌ Error in sendEmailToScanning:`, error instanceof Error ? error.message : error)
      return null
    }
  }
}

// Export singleton instance
export const emailSyncWorker = EmailSyncWorker
