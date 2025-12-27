import { prisma } from '../../database/prisma'
import { emailScanningServiceV2 } from '../../services/email-scanning-v2.service'
import { alertingService } from '../../services/alerting.service'
import { AuthenticatedRequest, Response } from '../../types/express'

/**
 * Input Validation Helpers
 */
function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email) && email.length <= 254
}

function validateUrl(url: string): boolean {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

function sanitizeString(str: string, maxLength: number = 10000): string {
  return str.substring(0, maxLength).trim()
}

/**
 * Email Scanning API Controller
 * Endpoints for:
 * - Ingesting emails for scanning
 * - Creating and managing custom rules
 * - Retrieving scan results
 */

export class ScanningController {
  /**
   * POST /scan/email
   * Ingest email for scanning
   */
  static async ingestEmail(req: AuthenticatedRequest, res: Response) {
    try {
      const { scanId, from, to, subject, body, html, urls = [], attachments = [] } = req.body

      // Validate required fields
      if (!scanId || !from) {
        return res.status(400).json({
          success: false,
          error: 'Missing required fields: scanId, from',
        })
      }

      // Validate email format
      if (!validateEmail(from)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid sender email format',
        })
      }

      if (to && !validateEmail(to)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid recipient email format',
        })
      }

      // Validate URLs array
      if (!Array.isArray(urls)) {
        return res.status(400).json({
          success: false,
          error: 'URLs must be an array',
        })
      }

      const validUrls = urls.filter(url => {
        if (typeof url !== 'string') return false
        try {
          new URL(url)
          return true
        } catch {
          return false
        }
      })

      if (validUrls.length < urls.length) {
        console.warn(`⚠️ Filtered out ${urls.length - validUrls.length} invalid URLs`)
      }

      // Get scan record
      const scan = await prisma.emailScan.findUnique({
        where: { id: scanId },
      })

      if (!scan) {
        return res.status(404).json({
          success: false,
          error: 'Scan record not found',
        })
      }

      // Verify ownership
      if (scan.userId !== req.user?.userId) {
        return res.status(403).json({
          success: false,
          error: 'Not authorized to scan this email',
        })
      }

      // Perform scanning with V2 service (new pipeline)
      const scanResult = await emailScanningServiceV2.scanEmail(
        scanId,
        from,
        to || '',
        subject || '',
        body || '',
        html,
        scan.headers as Record<string, string> || {},
        validUrls,
        req.user?.userId,
        scan.orgId || undefined
      )

      console.log(`✅ V2 Scan complete: ${scanResult.finalRiskLevel}`)

      // Analyze attachments using V2 service
      const attachmentResults = await emailScanningServiceV2.analyzeAttachments(attachments)

      // Update scan record with results from V2 service
      const updatedScan = await prisma.emailScan.update({
        where: { id: scanId },
        data: {
          status: 'COMPLETED',
          riskLevel: scanResult.finalRiskLevel,
          detectionScore: scanResult.detectionScore as any,
          suggestions: scanResult.suggestions as any,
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
          attachmentAnalysis: attachmentResults,
          scannedAt: new Date(),
        },
      })

      // PHASE 7: Auto-trigger alerts
      // Send alerts for: 1) RISKY emails OR 2) INTERNAL EMAILS with special message
      if (scanResult.finalRiskLevel !== 'SAFE' || scanResult.isInsider) {
        try {
          const isInternalEmail = scanResult.isInsider
          const alertMessage = isInternalEmail 
            ? `📧 Internal email from ${from}` 
            : `Email scanned - Risk Level: ${scanResult.finalRiskLevel}`

          console.log(`📲 SENDING PUSHOVER: ${isInternalEmail ? 'INTERNAL' : scanResult.finalRiskLevel} email from ${from}`)

          // Create alert record (which automatically sends Pushover notification)
          const alert = await alertingService.createAlert({
            scanId: updatedScan.id,
            userId: scan.userId,
            orgId: scan.orgId || '',
            riskLevel: scanResult.finalRiskLevel,
            subject: subject || 'No subject',
            from,
            message: alertMessage,
          })

          console.log(`✅ Alert created: ${alert.id}`)
          console.log(`✅ Pushover notification sent: ${alertMessage}`)

          // Auto-send webhook alert if configured
          const webhookUrl = process.env.WEBHOOK_ALERT_URL
          if (webhookUrl) {
            try {
              await alertingService.sendWebhookAlert(webhookUrl, updatedScan)
              console.log(`✅ Webhook alert sent`)
            } catch (err) {
              console.error(`⚠️ Webhook alert failed:`, err)
            }
          }
        } catch (alertErr) {
          console.error(`⚠️ Alert trigger failed:`, alertErr)
          // Don't fail the scan if alert fails
        }
      } else {
        console.log(`✅ SAFE external email - no notification needed for ${from}`)
      }

      return res.status(200).json({
        success: true,
        message: 'Email scanned successfully',
        data: {
          scan: updatedScan,
          result: {
            finalRiskLevel: scanResult.finalRiskLevel,
            detectionScore: {
              critical: scanResult.detectionScore.critical,
              high: scanResult.detectionScore.high,
              medium: scanResult.detectionScore.medium,
              low: scanResult.detectionScore.low,
            },
            suggestions: scanResult.suggestions,
            detections: scanResult.detections,
            summary: {
              isInsider: scanResult.isInsider,
              vipSpoofRisk: scanResult.vipSpoofRisk,
              blocklistRisk: scanResult.blocklistRisk,
              domainAgeRisk: scanResult.domainAgeRisk,
              authRisk: scanResult.authRisk,
              keywordRisk: scanResult.keywordRisk,
              urlScanRisk: scanResult.urlScanRisk,
              shortUrlRisk: scanResult.shortUrlRisk,
              fraudDomainRisk: scanResult.fraudDomainRisk,
            },
          },
        },
      })
    } catch (error) {
      console.error('Error ingesting email:', error)
      return res.status(500).json({
        success: false,
        error: 'Failed to ingest email',
      })
    }
  }

  /**
   * GET /scan/lookup?provider=gmail&messageId=<id>
   * Lookup a scan by provider message id (used by Gmail add-on / integrations)
   */
  static async lookupByMessage(req: AuthenticatedRequest, res: Response) {
    try {
      const { provider, messageId } = req.query as any

      if (!provider || !messageId) {
        return res.status(400).json({ success: false, error: 'Missing provider or messageId' })
      }

      // messageHash format used by worker: `${provider}-${email.id}-${email.date.getTime()}`
      const prefix = `${provider}-${messageId}-`

      const scan = await prisma.emailScan.findFirst({
        where: {
          messageHash: { startsWith: prefix },
        },
      })

      if (!scan) {
        return res.status(404).json({ success: false, error: 'Scan not found' })
      }

      // Ensure the requesting user owns the scan (admin-only routes assume org-level access)
      if (scan.userId !== req.user?.userId) {
        return res.status(403).json({ success: false, error: 'Not authorized' })
      }

      console.log(`🔎 Scan lookup result: scanId=${scan.id}`);
      return res.status(200).json({ success: true, data: scan })
    } catch (error) {
      console.error('Error in lookupByMessage:', error)
      return res.status(500).json({ success: false, error: 'Lookup failed' })
    }
  }

  /**
   * POST /scan/alerts
   * Trigger alerts (Slack / Jira / Webhook) for a given scan.
   * Body: { scanId, slackWebhookUrl?, jira?: { baseUrl, projectKey, summary, description, username, apiToken }, webhookUrl? }
   */
  static async triggerAlerts(req: AuthenticatedRequest, res: Response) {
    try {
      const { scanId, slackWebhookUrl, jira, webhookUrl } = req.body

      if (!scanId) {
        return res.status(400).json({ success: false, error: 'scanId required' })
      }

      const scan = await prisma.emailScan.findUnique({ where: { id: scanId } })
      if (!scan) return res.status(404).json({ success: false, error: 'Scan not found' })

      if (scan.userId !== req.user?.userId) {
        return res.status(403).json({ success: false, error: 'Not authorized' })
      }

      const results: any = {}

      if (slackWebhookUrl) {
        try {
          await alertingService.sendSlackAlert(slackWebhookUrl, scan)
          results.slack = { success: true }
        } catch (err) {
          results.slack = { success: false, error: String(err) }
        }
      }

      if (jira) {
        try {
          const jiraRes = await alertingService.createJiraIssue(jira, scan)
          results.jira = { success: true, data: jiraRes }
        } catch (err) {
          results.jira = { success: false, error: String(err) }
        }
      }

      if (webhookUrl) {
        try {
          await alertingService.sendWebhookAlert(webhookUrl, scan)
          results.webhook = { success: true }
        } catch (err) {
          results.webhook = { success: false, error: String(err) }
        }
      }

      return res.status(200).json({ success: true, results })
    } catch (error) {
      console.error('Error triggering alerts:', error)
      return res.status(500).json({ success: false, error: 'Failed to trigger alerts' })
    }
  }
  /**
   * POST /scan/create-alert
   * Create an alert for a scan (MEDIUM, HIGH, CRITICAL risk)
   */
  static async createAlert(req: AuthenticatedRequest, res: Response) {
    try {
      const { scanId, riskLevel } = req.body

      if (!scanId) {
        return res.status(400).json({ success: false, error: 'scanId required' })
      }

      if (!riskLevel) {
        return res.status(400).json({ success: false, error: 'riskLevel required' })
      }

      // Validate riskLevel
      if (!['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(riskLevel)) {
        return res.status(400).json({ success: false, error: 'Invalid riskLevel' })
      }

      const scan = await prisma.emailScan.findUnique({ where: { id: scanId } })
      if (!scan) {
        return res.status(404).json({ success: false, error: 'Scan not found' })
      }

      if (scan.userId !== req.user?.userId) {
        return res.status(403).json({ success: false, error: 'Not authorized' })
      }

      // Create alert in database
      const alert = await alertingService.createAlert({
        scanId,
        userId: req.user?.userId!,
        orgId: scan.orgId || req.user?.orgId!,
        riskLevel,
        subject: scan.subject,
        from: scan.from,
        message: `Email scanned and flagged as ${riskLevel} risk`,
      })

      return res.status(201).json({ success: true, data: alert })
    } catch (error) {
      console.error('Error creating alert:', error)
      return res.status(500).json({ success: false, error: 'Failed to create alert' })
    }
  }

  /**
   * GET /scan/alerts
   * Get alerts for user (MEDIUM, HIGH, CRITICAL risk emails)
   */
  static async getAlerts(req: AuthenticatedRequest, res: Response) {
    try {
      const { riskLevel, status, limit = '20', offset = '0' } = req.query as any

      const where: any = {
        userId: req.user?.userId,
      }

      if (riskLevel) {
        where.riskLevel = riskLevel
      }
      if (status) {
        where.status = status
      }

      const alerts = await prisma.alert.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit),
        skip: parseInt(offset),
      })

      const total = await prisma.alert.count({ where })

      return res.status(200).json({
        success: true,
        data: {
          alerts,
          pagination: {
            total,
            limit: parseInt(limit),
            offset: parseInt(offset),
          },
        },
      })
    } catch (error) {
      console.error('Error retrieving alerts:', error)
      return res.status(500).json({ success: false, error: 'Failed to retrieve alerts' })
    }
  }

  /**
   * PUT /scan/alerts/:alertId
   * Update alert status (mark as read, dismissed, etc)
   */
  static async updateAlert(req: AuthenticatedRequest, res: Response) {
    try {
      const { alertId } = req.params
      const { status } = req.body

      if (!alertId) {
        return res.status(400).json({ error: 'Alert ID is required' })
      }

      if (!status) {
        return res.status(400).json({ error: 'Status is required' })
      }

      const validStatuses = ['UNREAD', 'READ', 'DISMISSED']
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` })
      }

      // Verify the alert belongs to the user
      const alert = await prisma.alert.findUnique({ where: { id: alertId } })
      if (!alert || alert.userId !== req.user?.userId) {
        return res.status(403).json({ error: 'Not authorized to update this alert' })
      }

      // Update the alert
      const updatedAlert = await prisma.alert.update({
        where: { id: alertId },
        data: { status },
      })

      return res.status(200).json({
        success: true,
        message: 'Alert updated successfully',
        data: updatedAlert,
      })
    } catch (error: any) {
      console.error('Error updating alert:', error)
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to update alert',
      })
    }
  }

  /**
   * GET /scan/results/:scanId
   * Get scan results for an email
   */
  static async getScanResults(req: AuthenticatedRequest, res: Response) {
    try {
      const { scanId } = req.params

      const scan = await prisma.emailScan.findUnique({
        where: { id: scanId },
      })

      if (!scan) {
        return res.status(404).json({
          success: false,
          error: 'Scan not found',
        })
      }

      if (scan.userId !== req.user?.userId) {
        return res.status(403).json({
          success: false,
          error: 'Not authorized',
        })
      }

      // Transform database record to frontend format
      const transformedScan = {
        id: scan.id,
        from: scan.from,
        to: scan.to,
        subject: scan.subject,
        date: scan.emailDate.toISOString(),
        body: scan.body,
        html: scan.html,
        riskLevel: scan.riskLevel,
        status: scan.status,
        hasAttachments: scan.attachmentAnalysis ? (scan.attachmentAnalysis as any[]).length > 0 : false,
        
        // V1 fields removed - return empty arrays
        detectedKeywords: [],
        
        suspiciousUrls: [],
        
        vipSpoof: { detected: false, spoofedExecutive: '', actualSender: '', confidence: 0 },
        
        customRulesMatched: [],
        
        attachments: scan.attachmentAnalysis ? (scan.attachmentAnalysis as any[]).map(att => ({
          filename: att.filename || 'Unknown',
          riskScore: att.riskScore || 0,
          isExecutable: att.isExecutable || false,
          detected: att.riskScore ? att.riskScore > 30 : false,
        })) : [],
        
        breakdown: {
          keywordDetection: 0,
          urlAnalysis: 0,
          vipSpoof: 0,
          customRules: 0,
          attachmentAnalysis: 0,
        },
        
        // V2 Detection Fields
        isInsider: scan.isInsider || false,
        vipSpoofRisk: scan.vipSpoofRisk || null,
        blocklistRisk: scan.blocklistRisk || null,
        domainAgeRisk: scan.domainAgeRisk || null,
        urlScanRisk: scan.urlScanRisk || null,
        shortUrlRisk: scan.shortUrlRisk || null,
        fraudDomainRisk: scan.fraudDomainRisk || null,
        spfResult: scan.spfResult || null,
        dkimResult: scan.dkimResult || null,
        dmarcResult: scan.dmarcResult || null,
        authRisk: scan.authRisk || null,
        keywordRisk: scan.keywordRisk || null,
        domainAge: scan.domainAge || null,
        domainCreatedDate: scan.domainCreatedDate?.toISOString() || null,
      }

      return res.status(200).json({
        success: true,
        scan: transformedScan,
        data: transformedScan,
      })
    } catch (error) {
      console.error('Error in getScanResults:', error)
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve scan results',
      })
    }
  }

  /**
   * GET /scan/history
   * Get email scan history for user
   */
  static async getScanHistory(req: AuthenticatedRequest, res: Response) {
    try {
      const { limit = '20', offset = '0', riskLevel, status } = req.query

      // Filter by orgId to show all organization scans (not just user's scans)
      const where: any = {
        orgId: (req.user as any)?.orgId,
      }

      if (riskLevel) {
        where.riskLevel = riskLevel
      }
      if (status) {
        where.status = status
      }

      const scans = await prisma.emailScan.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit as string),
        skip: parseInt(offset as string),
        include: {
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      })

      const total = await prisma.emailScan.count({ where })

      // Map EmailScan fields to frontend Scan interface
      const mappedScans = scans.map((scan: any) => {
        // Extract detection scores
        const detections = {
          critical: (scan.detectionScore as any)?.critical || 0,
          high: (scan.detectionScore as any)?.high || 0,
          medium: (scan.detectionScore as any)?.medium || 0,
          low: (scan.detectionScore as any)?.low || 0,
        }
        
        // Recalculate risk level based on actual detections if available
        // Otherwise, use the stored riskLevel (for backward compatibility with old scans)
        let riskLevel = scan.riskLevel || 'LOW'
        
        if (scan.detectionScore) {
          // If we have detectionScore data, recalculate from it
          riskLevel = 
            detections.critical > 0 ? 'CRITICAL' :
            detections.high > 0 ? 'HIGH' :
            detections.medium > 0 ? 'MEDIUM' :
            detections.low > 0 ? 'LOW' :
            'LOW'
        }
        
        // Extract suggestions from stored data
        const suggestions = (scan.suggestions as any) || []
        
        return {
          id: scan.id,
          from: scan.from,
          to: scan.to,
          subject: scan.subject,
          date: scan.createdAt.toISOString(),
          riskLevel: riskLevel,
          riskScore: scan.riskScore || 0,
          status: scan.status,
          hasAttachments: (scan.attachmentAnalysis as any)?.count > 0 || false,
          detectionScore: detections,
          suggestions: suggestions,
          userName: scan.to || 'Unknown',
        }
      })

      return res.status(200).json({
        success: true,
        data: {
          scans: mappedScans,
          pagination: {
            total,
            limit: parseInt(limit as string),
            offset: parseInt(offset as string),
          },
        },
      })
    } catch (error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve scan history',
      })
    }
  }

  /**
   * GET /scan/stats
   * Get scanning statistics for user/organization
   */
  static async getScanStats(req: AuthenticatedRequest, res: Response) {
    try {
      const { orgId } = req.user as any

      // Filter by orgId to show organization-wide statistics
      const totalScans = await prisma.emailScan.count({
        where: { orgId },
      })

      const riskLevelCounts = await prisma.emailScan.groupBy({
        by: ['riskLevel'],
        where: { orgId },
        _count: true,
      })

      const lastScans = await prisma.emailScan.findMany({
        where: { orgId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          from: true,
          subject: true,
          riskLevel: true,
          createdAt: true,
        },
      })

      return res.status(200).json({
        success: true,
        data: {
          totalScans,
          byRiskLevel: Object.fromEntries(
            riskLevelCounts.map((item: any) => [item.riskLevel || 'UNKNOWN', item._count])
          ),
          recentScans: lastScans,
        },
      })
    } catch (error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve scan statistics',
      })
    }
  }

  /**
   * POST /scan/test
   * Test manual scan for debugging
   */
  static async testScan(req: AuthenticatedRequest, res: Response) {
    try {
      const { from = 'test@example.com', subject = 'Test Phishing Email', body = 'Click here immediately to verify your account!', email = 'primal.psy9@gmail.com' } = req.body;

      console.log(`\n🧪 TEST SCAN TRIGGERED`);
      console.log(`   From: ${from}`);
      console.log(`   Subject: ${subject}`);
      console.log(`   Email: ${email}`);
      console.log(`   Auth UserId: ${req.user?.userId}`);

      // Get or use default user (for testing without auth)
      let userId = req.user?.userId;
      let orgId = req.user?.orgId;
      if (!userId) {
        const user = await prisma.user.findUnique({ where: { email } });
        userId = user?.id;
        orgId = user?.orgId;
        if (!userId) {
          return res.status(400).json({
            success: false,
            error: `User not found: ${email}. Please provide a valid email or authenticate.`,
          });
        }
        console.log(`   Using default test user: ${email} (${userId})`);
      }

      // Create test scan record
      const scan = await prisma.emailScan.create({
        data: {
          userId,
          orgId,
          integrationId: 'test',
          provider: 'test',
          messageHash: `test-${Date.now()}`,
          from,
          to: email,
          subject,
          body,
          html: `<p>${body}</p>`,
          emailDate: new Date(),
          status: 'PROCESSING',
          createdAt: new Date(),
        },
      });

      console.log(`   ScanId: ${scan.id}`);

      // Perform scan with the resolved userId
      console.log(`   🚀 Executing scan for userId: ${userId}`);
      const scanResult = await emailScanningServiceV2.scanEmail(
        scan.id,
        from,
        scan.to,
        subject || 'Test Email',
        body,
        undefined,
        {},
        [],
        userId,
        orgId
      );

      // Update scan record
      await prisma.emailScan.update({
        where: { id: scan.id },
        data: {
          status: 'COMPLETED',
          riskLevel: scanResult.finalRiskLevel,
          detectionScore: scanResult.detectionScore as any,
          suggestions: scanResult.suggestions as any,
        },
      });

      console.log(`✅ Test scan completed`);
      console.log(`   Risk Level: ${scanResult.finalRiskLevel}`);

      return res.status(200).json({
        success: true,
        data: {
          scanId: scan.id,
          riskLevel: scanResult.finalRiskLevel,
          message: 'Test scan completed. Check console logs for Pushover notification details.'
        },
      });
    } catch (error) {
      console.error('Test scan error:', error);
      return res.status(500).json({
        success: false,
        error: 'Test scan failed',
      });
    }
  }
}

export const scanningController = new ScanningController()

