import axios from 'axios'
import { prisma } from '../database/prisma'

/**
 * Alerting Service
 * - sendSlackAlert(webhookUrl, scan)
 * - sendPushoverAlert(userId, scan)
 * - createJiraIssue(jiraConfig, scan)
 * - sendWebhookAlert(webhookUrl, scan)
 */

export class AlertingService {
  /**
   * Send Pushover push notification for security alerts
   * Supports user's personal Pushover key or organization fallback
   * Returns: true if sent, false if failed, undefined if skipped
   */
  async sendPushoverAlert(userId: string, scan: any, orgId?: string): Promise<boolean | undefined> {
    try {
      console.log(`\n📲 sendPushoverAlert called:`)
      console.log(`   userId: ${userId}`)
      console.log(`   scanId: ${scan.id}`)
      console.log(`   riskLevel: ${scan.riskLevel}`)
      console.log(`   isInsider: ${scan.isInsider}`)
      
      const apiToken = process.env.PUSHOVER_API_TOKEN
      const fallbackUserKey = process.env.PUSHOVER_USER_KEY

      if (!apiToken) {
        console.warn(`⚠️  PUSHOVER_API_TOKEN not configured - skipping Pushover notification`)
        return undefined
      }

      // Get user's Pushover key or use fallback
      let userKey = fallbackUserKey
      let userSource = 'environment (fallback)'

      if (userId) {
        try {
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { pushoverUserKey: true, email: true },
          })
          if (user?.pushoverUserKey) {
            userKey = user.pushoverUserKey
            userSource = `user ${user.email}`
          }
        } catch (err) {
          console.warn(`⚠️  Could not fetch user's Pushover key`)
        }
      }

      if (!userKey) {
        console.warn(`⚠️  No Pushover user key available - skipping notification`)
        return undefined
      }

      // Determine priority and emoji based on risk level
      const riskConfig: { [key: string]: { title: string; priority: number; emoji: string } } = {
        CRITICAL: { title: `🚨 CRITICAL ALERT`, priority: 2, emoji: '🚨' },
        HIGH: { title: `⚠️ HIGH RISK`, priority: 1, emoji: '⚠️' },
        MEDIUM: { title: `📌 MEDIUM RISK`, priority: 0, emoji: '📌' },
        LOW: { title: `ℹ️ LOW RISK`, priority: -1, emoji: 'ℹ️' },
        SAFE: { title: `✅ SAFE`, priority: -1, emoji: '✅' },
        INTERNAL: { title: `📧 INTERNAL EMAIL`, priority: -2, emoji: '📧' },
      }

      // Check if this is an internal member email
      const isInternalMember = scan.isInsider === true
      
      let config = riskConfig[scan.riskLevel] || riskConfig.LOW
      if (isInternalMember) {
        config = riskConfig.INTERNAL
      }

      const scanUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/scan/results/${scan.id}`

      // Build notification message with detections and suggestions
      let message = ''
      message += `📧 FROM: ${(scan.from || 'Unknown').substring(0, 45)}\n`
      message += `📬 TO: ${(scan.to || 'Unknown').substring(0, 45)}\n`
      message += `📋 SUBJECT: ${(scan.subject || 'No subject').substring(0, 50)}\n`

      // Add detection score breakdown if available
      if (scan.detectionScore) {
        let scoreStr = ''
        if (scan.detectionScore.critical > 0) {
          scoreStr += `🔴 CRITICAL: ${scan.detectionScore.critical} | `
        }
        if (scan.detectionScore.high > 0) {
          scoreStr += `🟠 HIGH: ${scan.detectionScore.high} | `
        }
        if (scan.detectionScore.medium > 0) {
          scoreStr += `🟡 MEDIUM: ${scan.detectionScore.medium}`
        }
        if (scoreStr) {
          message += `\n📊 DETECTION SCORE:\n  ${scoreStr.trimEnd().replace(/\s\|\s$/, '')}\n`
        }
      }

      // Add detected threats with their values
      let detectionCount = 0
      if (scan.vipSpoofRisk && scan.vipSpoofRisk !== 'SAFE') {
        if (detectionCount === 0) message += `\n🔍 DETECTIONS:\n`
        message += `  • VIP Spoof: ${scan.vipSpoofRisk}\n`
        detectionCount++
      }
      if (scan.blocklistRisk && scan.blocklistRisk !== 'SAFE') {
        if (detectionCount === 0) message += `\n🔍 DETECTIONS:\n`
        message += `  • Blocklist: ${scan.blocklistRisk}\n`
        detectionCount++
      }
      if (scan.domainAgeRisk && scan.domainAgeRisk !== 'SAFE') {
        if (detectionCount === 0) message += `\n🔍 DETECTIONS:\n`
        message += `  • Domain Age: ${scan.domainAgeRisk}\n`
        detectionCount++
      }
      if (scan.urlScanRisk && scan.urlScanRisk !== 'SAFE') {
        if (detectionCount === 0) message += `\n🔍 DETECTIONS:\n`
        message += `  • URL Scan: ${scan.urlScanRisk}\n`
        detectionCount++
      }
      if (scan.shortUrlRisk && scan.shortUrlRisk !== 'SAFE') {
        if (detectionCount === 0) message += `\n🔍 DETECTIONS:\n`
        message += `  • Short URLs: ${scan.shortUrlRisk}\n`
        detectionCount++
      }
      if (scan.fraudDomainRisk && scan.fraudDomainRisk !== 'SAFE') {
        if (detectionCount === 0) message += `\n🔍 DETECTIONS:\n`
        message += `  • Fraud Domain: ${scan.fraudDomainRisk}\n`
        detectionCount++
      }
      if (scan.authRisk && scan.authRisk !== 'SAFE') {
        if (detectionCount === 0) message += `\n🔍 DETECTIONS:\n`
        message += `  • Auth Check: ${scan.authRisk}\n`
        detectionCount++
      }
      if (scan.keywordRisk && scan.keywordRisk !== 'SAFE') {
        if (detectionCount === 0) message += `\n🔍 DETECTIONS:\n`
        message += `  • Keywords: ${scan.keywordRisk}\n`
        detectionCount++
      }
      if (scan.regexRisk && scan.regexRisk !== 'SAFE') {
        if (detectionCount === 0) message += `\n🔍 DETECTIONS:\n`
        message += `  • Regex Patterns: ${scan.regexRisk}\n`
        detectionCount++
      }

      // Add matched keywords details if available
      let matchedKeywords = scan.matchedKeywords
      if (typeof matchedKeywords === 'string') {
        try {
          matchedKeywords = JSON.parse(matchedKeywords)
        } catch {
          matchedKeywords = null
        }
      }
      
      if (matchedKeywords && Array.isArray(matchedKeywords) && matchedKeywords.length > 0) {
        message += `\n🔑 MATCHED KEYWORDS:\n`
        matchedKeywords.forEach((kw: any) => {
          message += `  📍 "${kw.keyword}" (${kw.level})\n`
        })
      }

      // Add final status message based on risk and insider status
      if (isInternalMember) {
        message += `\n📧 INTERNAL COMMUNICATION\n`
        message += `This email is from an internal team member.\n`
        message += `No threat analysis needed - internal communication.\n`
      } else if (detectionCount === 0 && scan.riskLevel === 'SAFE') {
        // Only show "CLEAN" if absolutely no detections found and risk is SAFE
        message += `\n✅ EMAIL IS CLEAN\n`
        message += `No threats detected in this email.\n`
        message += `It appears to be safe and legitimate.\n`
      } else if (detectionCount > 0) {
        // Add suggestions if there are detections
        if (scan.suggestions && Array.isArray(scan.suggestions) && scan.suggestions.length > 0) {
          message += `\n💡 SUGGESTIONS:\n`
          const suggestionsToShow = scan.suggestions.slice(0, 3) // Limit to 3 suggestions
          suggestionsToShow.forEach((sugg: any) => {
            const suggMsg = sugg.message || sugg
            message += `  • ${suggMsg.substring(0, 60)}\n`
          })
        }
      }

      // Ensure message doesn't exceed Pushover limits
      if (message.length > 1024) {
        message = message.substring(0, 1020) + '...'
      }

      console.log(`📬 Sending Pushover notification...`)
      console.log(`   API Token: ${apiToken ? '✅ SET' : '❌ MISSING'}`)
      console.log(`   User Key: ${userKey ? '✅ SET' : '❌ MISSING'} (${userSource})`)
      console.log(`   Risk Level: ${scan.riskLevel}`)
      console.log(`   Is Insider: ${isInternalMember}`)
      console.log(`   From: ${scan.from}`)
      console.log(`   Message Length: ${message.length} chars`)
      console.log(`   Priority: ${config.priority}`)
      console.log(`   Sound: ${config.priority >= 1 ? 'incoming' : 'silent'}`)
      console.log(`   Title: ${config.title}`)

      console.log(`📤 POST to https://api.pushover.net/1/messages.json`)
      
      const response = await axios.post(
        'https://api.pushover.net/1/messages.json',
        {
          token: apiToken,
          user: userKey,
          title: config.title,
          message: message,
          priority: config.priority,
          sound: config.priority >= 1 ? 'incoming' : 'silent',
        },
        {
          timeout: 10000,
          validateStatus: () => true,
        }
      )

      console.log(`📨 Pushover Response Status: ${response.status}`)
      console.log(`   Response Data:`, response.data)

      if (response.status === 200 && response.data?.status === 1) {
        console.log(`✅ Pushover notification sent successfully`)
        console.log(`   Request ID: ${response.data.request || 'N/A'}`)
        console.log(`📱 Message successfully delivered to user`)
        return true
      }

      if (response.status === 200 && response.data?.status === -1) {
        console.error(`❌ Pushover API error: ${response.data.errors?.join(', ') || 'Unknown error'}`)
        console.error(`❌ Pushover failed to deliver message`)
        return false
      }

      console.error(`❌ Pushover HTTP ${response.status}:`, response.data)
      console.error(`❌ Unexpected Pushover response`)
      return false
    } catch (error) {
      console.error(`❌ Pushover notification error:`, error instanceof Error ? error.message : error)
      return false
    }
  }

  async sendSlackAlert(webhookUrl: string, scan: any) {
    const text = `⚠️ Phishing alert: ${scan.subject || 'No subject'}\nRisk: ${scan.riskLevel || 'UNKNOWN'} (${scan.riskScore || 0})\nFrom: ${scan.from}`

    await axios.post(webhookUrl, { text })
  }

  async createJiraIssue(jiraConfig: any, scan: any) {
    // jiraConfig: { baseUrl, projectKey, summary?, description?, username, apiToken }
    if (!jiraConfig || !jiraConfig.baseUrl || !jiraConfig.projectKey) {
      throw new Error('Missing Jira configuration')
    }

    const summary = jiraConfig.summary || `[PHISHING ALERT] ${scan.subject || 'No subject'}`
    const description = jiraConfig.description || `Phishing scan result:\nFrom: ${scan.from}\nTo: ${scan.to}\nRisk: ${scan.riskLevel} (${scan.riskScore})\nScanId: ${scan.id}`

    const payload = {
      fields: {
        project: { key: jiraConfig.projectKey },
        summary,
        description,
        issuetype: { name: 'Task' },
        priority: { name: jiraConfig.priority || (scan.riskLevel === 'CRITICAL' ? 'Highest' : 'High') },
      },
    }

    const auth = Buffer.from(`${jiraConfig.username}:${jiraConfig.apiToken}`).toString('base64')

    const url = `${jiraConfig.baseUrl.replace(/\/+$/,'')}/rest/api/3/issue`

    const response = await axios.post(url, payload, {
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
    })

    // optional: store a local ticket record
    const issueKey = response.data?.key
    const issueUrl = jiraConfig.baseUrl.replace(/\/+$/,'') + `/browse/${issueKey}`

    return { key: issueKey, url: issueUrl }
  }

  async sendWebhookAlert(webhookUrl: string, scan: any) {
    // POST full scan payload
    await axios.post(webhookUrl, { scan })
  }

  /**
   * Create a local Alert record
   */
  async createAlert(data: {
    scanId: string
    userId: string
    orgId: string
    riskLevel: string
    subject: string
    from: string
    message?: string
  }) {
    const alert = await prisma.alert.create({
      data: {
        scanId: data.scanId,
        userId: data.userId,
        orgId: data.orgId,
        riskLevel: data.riskLevel,
        subject: data.subject,
        from: data.from,
        message: data.message,
        status: 'ACTIVE',
      },
    })

    // Fetch full scan details for Pushover notification
    try {
      const scan = await prisma.emailScan.findUnique({
        where: { id: data.scanId },
      })

      if (scan) {
        // Send Pushover notification asynchronously (don't block alert creation)
        console.log(`📱 Triggering Pushover notification for alert...`)
        this.sendPushoverAlert(data.userId, scan, data.orgId).catch((err) => {
          console.error(`⚠️ Pushover notification failed (non-blocking):`, err)
        })
      }
    } catch (err) {
      console.error(`⚠️ Could not fetch scan for Pushover notification:`, err)
    }

    return alert
  }
}

export const alertingService = new AlertingService()
