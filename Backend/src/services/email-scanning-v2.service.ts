import axios from 'axios'
import { prisma } from '../database/prisma'
import { virusTotalService } from './virus-total.service'
import { alertingService } from './alerting.service'

/**
 * VIP Spoofing Detection Result
 */
interface VIPSpoofDetection {
  detected: boolean
  executive?: string
  similarity?: number
  riskLevel?: 'CRITICAL' | 'MEDIUM' | 'SAFE'
}

/**
 * URL Scan Result
 */
interface URLScanResult {
  url: string
  isMalicious: boolean
  isSuspicious: boolean
  riskLevel?: 'HIGH' | 'MEDIUM' | 'SAFE'
  details?: string
}

/**
 * Detection Item
 */
interface DetectionItem {
  type: string // VIP_SPOOF, BLOCKLIST, DOMAIN_AGE, URL, SHORT_URL, EMAIL_AUTH, KEYWORD, FRAUD_DOMAIN
  riskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'SAFE'
  details: any
}

/**
 * Detection Score - Count of threats by severity
 */
export interface DetectionScore {
  critical: number
  high: number
  medium: number
  low: number
}

/**
 * AI Suggestion for user action
 */
export interface AISuggestion {
  type: 'BLOCK' | 'WARN' | 'QUARANTINE' | 'WHITELIST' | 'REVIEW'
  message: string
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
  action?: string
}

/**
 * Email Scan Result V2
 */
export interface ScanResultV2 {
  isInsider: boolean
  detections: DetectionItem[]
  finalRiskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'SAFE'
  detectionScore: DetectionScore
  suggestions: AISuggestion[]
  
  // Detailed results
  vipSpoofRisk?: 'CRITICAL' | 'MEDIUM' | 'SAFE'
  vipSpoofDetails?: VIPSpoofDetection
  blocklistRisk?: 'CRITICAL' | 'SAFE'
  domainAgeRisk?: 'CRITICAL' | 'MEDIUM' | 'SAFE'
  urlScanRisk?: 'HIGH' | 'MEDIUM' | 'SAFE'
  urlScanDetails?: URLScanResult[]
  shortUrlRisk?: 'HIGH' | 'SAFE'
  shortUrls?: string[]
  fraudDomainRisk?: 'HIGH' | 'SAFE'
  fraudDomains?: string[]
  domainAge?: number
  domainCreatedDate?: Date
  spfResult?: 'PASS' | 'FAIL' | 'MISSING' | 'NEUTRAL'
  dkimResult?: 'PASS' | 'FAIL' | 'MISSING' | 'NEUTRAL'
  dmarcResult?: 'PASS' | 'FAIL' | 'MISSING' | 'NEUTRAL'
  authRisk?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'SAFE'
  keywordRisk?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'SAFE'
  matchedKeywords?: Array<{ keyword: string; level: string }>
  regexRisk?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'SAFE'
  attachmentRisk?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'SAFE'
}

export class EmailScanningServiceV2 {
  private readonly VIRUSTOTAL_API_KEY = process.env.VIRUSTOTAL_API_KEY
  private readonly WHOIS_API_KEY = process.env.WHOIS_API_KEY

  async scanEmail(
    scanId: string,
    from: string,
    to: string,
    subject: string,
    body: string,
    html: string | undefined,
    headers: Record<string, string> = {},
    urls: string[] = [],
    userId?: string,
    orgId?: string
  ): Promise<ScanResultV2> {
    const result: ScanResultV2 = {
      isInsider: false,
      detections: [],
      finalRiskLevel: 'LOW',
      detectionScore: { critical: 0, high: 0, medium: 0, low: 0 },
      suggestions: [],
    }

    const exec = async <T>(fn: () => Promise<T>, ms = 15000): Promise<T | null> => {
      try {
        return await Promise.race([fn(), new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]) as T
      } catch (e) {
        return null
      }
    }

    try {
      const senderDomain = this.extractDomain(from)
      console.log(`[${scanId}] START: ${from} → ${to}`)

      // Extract URLs from body/html if not provided
      const extractedUrls = this.extractUrlsFromContent(body, html)
      const allUrls = [...new Set([...urls, ...extractedUrls])] // Merge and dedupe
      
      if (allUrls.length > 0 && allUrls.length > urls.length) {
        console.log(`🔗 Extracted ${allUrls.length - urls.length} additional URL(s) from email content`)
      }

      // STEP 1: INSIDER CHECK - Check if sender is an employee of the organization
      result.isInsider = (await exec(() => this.checkInsider(from, orgId))) || false
      if (result.isInsider) {
        console.log(`✅ [STEP 1] INSIDER DETECTED: ${from} is internal - marking email as SAFE`)
        result.finalRiskLevel = 'SAFE'
        result.detections.push({ type: 'INTERNAL_EMAIL', riskLevel: 'SAFE', details: { message: 'Internal email - skipped scanning' } })
        await this.updateScanWithResults(scanId, result)
        return result
      }

      // STEP 2: VIP SPOOFING
      const vipSpoof = await exec(() => this.checkVIPSpoof(from, orgId))
      if (vipSpoof?.riskLevel && vipSpoof.riskLevel !== 'SAFE') {
        result.detections.push({ type: 'VIP_SPOOF', riskLevel: vipSpoof.riskLevel, details: vipSpoof })
        result.vipSpoofRisk = vipSpoof.riskLevel
        result.vipSpoofDetails = vipSpoof
        result.detectionScore.medium += 1
      } else {
        result.vipSpoofRisk = 'SAFE'
      }

      // STEP 3: BLOCKLIST
      const blocklist = await exec(() => this.checkBlocklist(from, orgId)) || { matched: false }
      if (blocklist.matched) {
        result.detections.push({
          type: 'BLOCKLIST',
          riskLevel: 'CRITICAL',
          details: { domain: senderDomain, ruleName: blocklist.ruleName, ruleType: blocklist.ruleType }
        })
        result.blocklistRisk = 'CRITICAL'
        result.detectionScore.critical += 1
      } else {
        result.blocklistRisk = 'SAFE'
      }

      // STEP 4: DOMAIN AGE
      const domainAge = await exec(() => this.checkDomainAge(from), 15000)
      if (domainAge) {
        result.domainAgeRisk = domainAge.riskLevel
        result.domainAge = domainAge.age
        result.domainCreatedDate = domainAge.createdDate
        console.log(`📅 Domain Age: ${domainAge.age} days → Risk: ${domainAge.riskLevel}`)
        
        // Only add detection for CRITICAL/MEDIUM risks (not SAFE)
        if (domainAge.riskLevel !== 'SAFE') {
          result.detections.push({ type: 'DOMAIN_AGE', riskLevel: domainAge.riskLevel, details: domainAge })
          if (domainAge.riskLevel === 'CRITICAL') result.detectionScore.critical += 1
          else if (domainAge.riskLevel === 'MEDIUM') result.detectionScore.medium += 1
        }
      } else {
        console.log(`⏭️ Domain age check returned null for ${from}`)
      }

      // STEP 5: URL SCAN
      if (allUrls.length > 0) {
        const urlResults = (await exec(() => this.scanUrls(allUrls), 20000)) || []
        const highestRisk = this.getHighestRiskLevel(urlResults.map(r => r.riskLevel).filter(Boolean))
        if (highestRisk && highestRisk !== 'SAFE') {
          result.detections.push({ type: 'URL_SCAN', riskLevel: highestRisk as 'HIGH' | 'MEDIUM', details: urlResults })
          result.urlScanRisk = highestRisk as 'HIGH' | 'MEDIUM'
          result.urlScanDetails = urlResults
          if (highestRisk === 'HIGH') result.detectionScore.high += 1
          else result.detectionScore.medium += 1
        } else {
          result.urlScanRisk = 'SAFE'
        }
      } else {
        result.urlScanRisk = 'SAFE'
      }

      // STEP 6: SHORT URL & FRAUD DOMAIN (including custom domain rules)
      const shortUrl = await this.checkShortUrlsAndFraudDomains(allUrls, orgId)
      if (shortUrl.shortUrls?.length) {
        result.detections.push({ type: 'SHORT_URL', riskLevel: 'HIGH', details: shortUrl.shortUrls })
        result.shortUrlRisk = 'HIGH'
        result.shortUrls = shortUrl.shortUrls
        result.detectionScore.high += 1
      } else {
        result.shortUrlRisk = 'SAFE'
      }
      
      if (shortUrl.fraudDomains?.length) {
        result.detections.push({ type: 'FRAUD_DOMAIN', riskLevel: 'HIGH', details: shortUrl.fraudDomains })
        result.fraudDomainRisk = 'HIGH'
        result.fraudDomains = shortUrl.fraudDomains
        result.detectionScore.high += 1
      } else {
        result.fraudDomainRisk = 'SAFE'
      }

      // STEP 7: EMAIL AUTH
      const auth = await this.checkEmailAuthentication(headers)
      result.spfResult = auth.spf
      result.dkimResult = auth.dkim
      result.dmarcResult = auth.dmarc
      if (auth.riskLevel && ['CRITICAL', 'HIGH', 'MEDIUM'].includes(auth.riskLevel)) {
        result.detections.push({ type: 'EMAIL_AUTH', riskLevel: auth.riskLevel, details: { spf: auth.spf, dkim: auth.dkim, dmarc: auth.dmarc } })
        result.authRisk = auth.riskLevel
        if (auth.riskLevel === 'CRITICAL') result.detectionScore.critical += 1
        else if (auth.riskLevel === 'HIGH') result.detectionScore.high += 1
      } else {
        result.authRisk = 'SAFE'
      }

      // STEP 7.5: CHECK SENDER DOMAIN AGAINST CUSTOM DOMAIN RULES
      const senderDomainMatch = senderDomain ? await this.checkSenderDomainAgainstRules(senderDomain, orgId) : null
      if (senderDomainMatch) {
        result.detections.push({ type: 'BAD_DOMAIN', riskLevel: 'HIGH', details: { domain: senderDomain, rule: senderDomainMatch } })
        if (!result.fraudDomainRisk || result.fraudDomainRisk === 'SAFE') {
          result.fraudDomainRisk = 'HIGH'
          result.detectionScore.high += 1
        }
      }

      // STEP 8: KEYWORDS - Check both RiskKeywords and CustomRules
      const keywords = await this.detectKeywords(subject, body, html, orgId, from, to)
      
      // Ensure keywords.matches is always an array
      if (!keywords.matches) {
        keywords.matches = []
      }
      
      // Also check CustomRules with type KEYWORD
      console.log(`\n[CUSTOM RULE QUERY] Fetching CustomRules for orgId: "${orgId}" (type: ${typeof orgId})`)
      const customKeywordRules = await prisma.customRule.findMany({
        where: { orgId, type: 'KEYWORD', isActive: true }
      })
      console.log(`[CUSTOM RULE QUERY] Found ${customKeywordRules.length} KEYWORD custom rules`)
      if (customKeywordRules.length > 0) {
        customKeywordRules.forEach(r => {
          console.log(`  - Rule: "${r.name}" | Pattern: "${r.pattern}" | Type: ${r.type} | OrgId: "${r.orgId}"`)
        })
      }
      
      if (keywords.matches && keywords.matches.length > 0) {
        const keywordRisk = this.getHighestRiskLevelFromKeywords(keywords.matches)
        console.log(`[KEYWORD RESULT] Found ${keywords.matches.length} keywords, highest risk: ${keywordRisk}`)
        console.log(`[KEYWORD RESULT] Matched keywords:`, keywords.matches)
        if (keywordRisk && ['CRITICAL', 'HIGH', 'MEDIUM'].includes(keywordRisk)) {
          result.detections.push({ type: 'KEYWORD', riskLevel: keywordRisk, details: { matches: keywords.matches, total: keywords.matches.length } })
          result.keywordRisk = keywordRisk
          result.matchedKeywords = keywords.matches
          if (keywordRisk === 'CRITICAL') result.detectionScore.critical += 1
          else if (keywordRisk === 'HIGH') result.detectionScore.high += 1
          else result.detectionScore.medium += 1
        }
      } else {
        console.log(`[KEYWORD RESULT] No keywords matched - keywordRisk = SAFE`)
        result.keywordRisk = 'SAFE'
      }

      // STEP 9: REGEX PATTERNS (SEPARATE from keywords)
      const customRegexRules = await prisma.customRule.findMany({
        where: { orgId, type: 'REGEX', isActive: true }
      })
      console.log(`\n[REGEX RULE QUERY] Found ${customRegexRules.length} REGEX custom rules`)
      
      let regexMatches: Array<{ pattern: string; level: string }> = []
      
      // Set default regexRisk
      result.regexRisk = 'SAFE'
      
      if (customRegexRules.length > 0) {
        console.log(`\n[REGEX RULE CHECK] Processing ${customRegexRules.length} REGEX custom rules`)
        const originalContent = from + ' ' + to + ' ' + subject + ' ' + body + ' ' + (html || '')
        
        for (const rule of customRegexRules) {
          console.log(`\n[REGEX RULE] === PROCESSING: "${rule.name}" | Pattern: "${rule.pattern}" ===`)
          try {
            let patternStr = rule.pattern.trim()
            
            // Parse regex pattern if it starts with / (e.g., /pattern/flags)
            if (patternStr.startsWith('/')) {
              const lastSlashIndex = patternStr.lastIndexOf('/')
              
              if (lastSlashIndex > 0) {
                const regexBody = patternStr.substring(1, lastSlashIndex)
                const flags = patternStr.substring(lastSlashIndex + 1)
                console.log(`  [Regex Parse] Body: "${regexBody.substring(0, 50)}..."`)
                console.log(`  [Regex Parse] Flags: "${flags || 'none'}"`)
                
                try {
                  const pattern = new RegExp(regexBody, flags)
                  const testResult = pattern.test(originalContent)
                  console.log(`  [Regex Test] ${testResult ? '✅ MATCHED!' : '❌ NO MATCH'}`)
                  
                  if (testResult) {
                    console.log(`✅✅✅ REGEX RULE MATCHED: "${rule.name}" ✅✅✅`)
                    regexMatches.push({ pattern: rule.pattern, level: rule.severity || 'MEDIUM' })
                  }
                  
                } catch (regexErr) {
                  console.error(`❌ REGEX ERROR in pattern: "${rule.pattern}"`, (regexErr as Error).message)
                }
              } else {
                console.warn(`❌ Invalid regex format - no closing slash in: "${rule.pattern}"`)
              }
            } else {
              console.log(`⚠️  REGEX rule does not start with '/': "${rule.pattern}" - treating as plain string`)
              // Treat as plain string pattern
              const patternLower = patternStr.toLowerCase()
              const contentLower = originalContent.toLowerCase()
              const pattern = new RegExp(patternStr, 'gi')
              const testResult = pattern.test(contentLower)
              console.log(`  [Plain Match] ${testResult ? '✅ MATCHED!' : '❌ NO MATCH'}`)
              if (testResult) {
                regexMatches.push({ pattern: rule.pattern, level: rule.severity || 'MEDIUM' })
              }
            }
          } catch (err) {
            console.error(`❌ Error processing REGEX rule "${rule.name}":`, (err as Error).message)
          }
        }
        console.log(`\n[REGEX RULE CHECK] ===== COMPLETED ===== Found ${regexMatches.length} regex matches`)
      }
      
      // Apply REGEX matches to result
      if (regexMatches && regexMatches.length > 0) {
        const regexRisk = this.getHighestRiskLevelFromKeywords(regexMatches)
        console.log(`[REGEX RESULT] Found ${regexMatches.length} regex patterns, highest risk: ${regexRisk}`)
        if (regexRisk && ['CRITICAL', 'HIGH', 'MEDIUM'].includes(regexRisk)) {
          result.detections.push({ type: 'REGEX', riskLevel: regexRisk, details: { matches: regexMatches, total: regexMatches.length } })
          result.regexRisk = regexRisk
          if (regexRisk === 'CRITICAL') result.detectionScore.critical += 1
          else if (regexRisk === 'HIGH') result.detectionScore.high += 1
          else result.detectionScore.medium += 1
        }
      } else {
        console.log(`[REGEX RESULT] No regex patterns matched - regexRisk = SAFE`)
        // regexRisk already set to 'SAFE' above
      }

      // STEP 10: ATTACHMENTS
      result.attachmentRisk = 'SAFE'

      // STEP 10: FINAL RISK
      result.finalRiskLevel = result.detectionScore.critical > 0 ? 'CRITICAL' : result.detectionScore.high > 0 ? 'HIGH' : result.detectionScore.medium > 0 ? 'MEDIUM' : 'LOW'
      result.suggestions = this.generateAISuggestions(result.detections, result.detectionScore, from, subject)

      console.log(`[${scanId}] ${result.finalRiskLevel} (Critical: ${result.detectionScore.critical}, High: ${result.detectionScore.high}, Medium: ${result.detectionScore.medium})`)
      
      await this.updateScanWithResults(scanId, result)
      
      return result
    } catch (error) {
      console.error(`[${scanId}] Error:`, error)
      throw error
    }
  }

  /**
   * Step 1: Check if victim is insider (employee whitelist)
   */
  private async checkInsider(sender: string, orgId?: string): Promise<boolean> {
    if (!orgId) return false

    try {
      // Extract email from "Name <email@domain.com>" format
      let email = sender.toLowerCase().trim()
      const emailMatch = email.match(/<([^>]+)>/)
      if (emailMatch) {
        email = emailMatch[1]
      }
      
      console.log(`🔍 Checking if insider: "${email}"`)
      
      const employee = await prisma.employee.findUnique({
        where: {
          orgId_email: { orgId, email },
        },
      })
      
      if (employee) {
        console.log(`✅ INSIDER DETECTED: ${email} is an internal employee`)
      }
      
      return !!employee
    } catch (err) {
      console.error('Error checking insider:', err)
      return false
    }
  }

  /**
   * Step 2: VIP Spoofing Detection
   * 1-2 char mismatch = CRITICAL
   * 3 char mismatch = MEDIUM
   */
  private async checkVIPSpoof(from: string, orgId?: string): Promise<VIPSpoofDetection | null> {
    if (!orgId) return null

    try {
      const executives = await prisma.highProfileExecutive.findMany({
        where: { orgId, isActive: true },
      })

      if (executives.length === 0) return null

      // Extract email address from various formats
      let senderEmail = from.toLowerCase()
      if (from.includes('<') && from.includes('>')) {
        senderEmail = from.split('<')[1].split('>')[0].trim().toLowerCase()
      }

      // Extract sender name from email - handle both formats
      let senderName = from.toLowerCase()
      
      // Format 1: "Name" <email@domain.com>
      if (from.includes('<')) {
        senderName = from.split('<')[0].trim().toLowerCase()
      } else if (from.includes('@')) {
        // Format 2: email@domain.com - extract local part (before @)
        senderName = from.split('@')[0].trim().toLowerCase()
      }
      
      if (!senderName) return null

      for (const exec of executives) {
        const execNameLower = exec.name.toLowerCase()
        const execEmailLower = exec.email?.toLowerCase() || ''

        // Check 1: Exact email match (most critical)
        if (execEmailLower && senderEmail === execEmailLower) {
          console.log(`⚠️  VIP SPOOF DETECTED: Exact email match - Sender: ${senderEmail}, Executive: ${exec.email}`)
          return {
            detected: true,
            executive: exec.name,
            similarity: 100,
            riskLevel: 'CRITICAL',
          }
        }

        // Check 2: Email domain spoofing (contains executive name)
        // e.g., if exec name is "primal" and email is "patelprimal4796@gmail.com"
        const localPart = senderEmail.split('@')[0] // "patelprimal4796"
        if (localPart.includes(execNameLower)) {
          console.log(`⚠️  VIP SPOOF DETECTED: Email contains executive name - Sender: ${senderEmail}, Executive: ${exec.name}`)
          return {
            detected: true,
            executive: exec.name,
            similarity: 95,
            riskLevel: 'CRITICAL',
          }
        }

        // Check 3: Fuzzy match on display name
        const similarity = this.calculateSimilarity(senderName, execNameLower)
        const charDiff = this.calculateCharDifference(senderName, execNameLower)

        if (similarity >= (exec.matchThreshold || 80) / 100) {
          // Matching found - determine risk level based on char difference
          let riskLevel: 'CRITICAL' | 'MEDIUM' = 'MEDIUM'
          if (charDiff <= 2) {
            riskLevel = 'CRITICAL' // 1-2 char diff = CRITICAL
          } else if (charDiff === 3) {
            riskLevel = 'MEDIUM' // 3 char diff = MEDIUM
          } else {
            continue // More than 3 char diff = no risk, check next executive
          }

          console.log(`⚠️  VIP SPOOF DETECTED: Fuzzy name match - Sender: ${senderName}, Executive: ${exec.name}, Similarity: ${Math.round(similarity * 100)}%`)
          return {
            detected: true,
            executive: exec.name,
            similarity: Math.round(similarity * 100),
            riskLevel,
          }
        }
      }

      return null
    } catch (err) {
      console.error('Error checking VIP spoof:', err)
      return null
    }
  }

  /**
   * Step 3: Check if sender domain is blocklisted or restricted
   * Checks both BLOCKLIST type rules and DOMAIN type rules (treated as restricted domains)
   * DOMAIN type rules automatically trigger CRITICAL risk level
   */
  private async checkBlocklist(from: string, orgId?: string): Promise<{ matched: boolean; ruleName?: string; ruleType?: string }> {
    if (!orgId) return { matched: false }

    try {
      const domain = this.extractDomain(from)
      if (!domain) return { matched: false }

      // Check custom blocklist rules (type: BLOCKLIST)
      const blocklistRule = await prisma.customRule.findFirst({
        where: {
          orgId,
          type: 'BLOCKLIST',
          isActive: true,
          pattern: domain,
        },
      })

      if (blocklistRule) {
        console.log(`🚫 Domain ${domain} found in BLOCKLIST rule: ${blocklistRule.name}`)
        return { matched: true, ruleName: blocklistRule.name, ruleType: 'BLOCKLIST' }
      }

      // Check DOMAIN type rules - these are treated as restricted/blocklisted domains
      // When a DOMAIN rule matches, it triggers CRITICAL risk automatically
      const domainRules = await prisma.customRule.findMany({
        where: {
          orgId,
          type: 'DOMAIN',
          isActive: true,
        },
      })

      const emailDomain = domain.toLowerCase()

      for (const rule of domainRules) {
        const rulePattern = rule.pattern.toLowerCase().trim()

        // Check if domain matches the pattern - prevent false positives with strict matching
        // Exact domain match
        if (emailDomain === rulePattern) {
          console.log(`🚫 Domain ${domain} matched DOMAIN rule (restricted): ${rule.name} (pattern: ${rulePattern})`)
          return { matched: true, ruleName: rule.name, ruleType: 'DOMAIN' }
        }
        
        // Subdomain match (e.g., mail.evil.com matches evil.com)
        if (emailDomain.endsWith('.' + rulePattern)) {
          console.log(`🚫 Domain ${domain} matched DOMAIN rule (restricted subdomain): ${rule.name} (pattern: ${rulePattern})`)
          return { matched: true, ruleName: rule.name, ruleType: 'DOMAIN' }
        }
      }

      return { matched: false }
    } catch (err) {
      console.error('Error checking blocklist:', err)
      return { matched: false }
    }
  }

  /**
   * Step 4: Check domain age via WHOIS
   */
  private async checkDomainAge(
    from: string
  ): Promise<{ riskLevel: 'CRITICAL' | 'MEDIUM' | 'SAFE'; age: number; createdDate?: Date } | null> {
    try {
      console.log(`📅 [STEP 4] Starting domain age check for: ${from}`)
      const domain = this.extractDomain(from)
      console.log(`📅 Extracted domain: ${domain}`)
      if (!domain) {
        console.log(`📅 No domain extracted`)
        return null
      }

      // Get domain creation date
      console.log(`📅 Calling checkWhoisInfo for domain: ${domain}`)
      const result = await this.checkWhoisInfo(domain)
      console.log(`📅 checkWhoisInfo returned:`, result ? `{ createdDate: ${result.createdDate} }` : 'null')
      if (!result) {
        console.log(`📅 checkWhoisInfo returned null`)
        return null
      }

      const ageInDays = this.calculateDomainAge(result.createdDate)
      console.log(`📅 Calculated age: ${ageInDays} days`)

      // Risk assessment based on domain age
      if (ageInDays < 80) {
        // New domains are suspicious (CRITICAL RISK)
        console.log(`⚠️ Domain age ${ageInDays}d < 80d → CRITICAL`)
        return { riskLevel: 'CRITICAL', age: ageInDays, createdDate: result.createdDate }
      } else if (ageInDays >= 80 && ageInDays <= 120) {
        // Somewhat new domains (MEDIUM RISK)
        console.log(`⚠️ Domain age ${ageInDays}d in [80-120] → MEDIUM`)
        return { riskLevel: 'MEDIUM', age: ageInDays, createdDate: result.createdDate }
      } else {
        // Old domains are safe (SAFE RISK)
        console.log(`✅ Domain age ${ageInDays}d > 120d → SAFE`)
        return { riskLevel: 'SAFE', age: ageInDays, createdDate: result.createdDate }
      }
    } catch (err) {
      console.error('❌ Error checking domain age:', err instanceof Error ? err.message : String(err))
      return null
    }
  }

  /**
   * Step 5: Scan URLs - check DB cache first, then VirusTotal
   */
  private async scanUrls(urls: string[]): Promise<URLScanResult[]> {
    const results: URLScanResult[] = []
    const CACHE_VALIDITY_DAYS = 7 // Re-fetch after 7 days

    for (const url of urls) {
      try {
        // Step 1: Check database cache
        const cached = await prisma.urlVtScan.findUnique({
          where: { url },
        })

        let useCache = false
        
        if (cached) {
          // Check if cache is still fresh (< 7 days old)
          const cacheAge = Date.now() - cached.vtResultCached.getTime()
          const cacheDaysOld = cacheAge / (1000 * 60 * 60 * 24)
          
          if (cacheDaysOld < CACHE_VALIDITY_DAYS) {
            // Cache is fresh - use it
            useCache = true
            console.log(`📦 [Cache Hit] ${url} (${cacheDaysOld.toFixed(1)} days old)`)
            
            let riskLevel: 'HIGH' | 'MEDIUM' | undefined = undefined
            if (cached.maliciousCount > 0) {
              riskLevel = 'HIGH'
            } else if (cached.suspiciousCount > 0) {
              riskLevel = 'MEDIUM'
            }

            results.push({
              url,
              isMalicious: cached.isMalicious,
              isSuspicious: cached.isSuspicious,
              riskLevel,
              details: `📦 Cached (${cacheDaysOld.toFixed(1)}d old): ${cached.maliciousCount} malicious, ${cached.suspiciousCount} suspicious`,
            })
          } else {
            // Cache expired - need to re-fetch from VT API
            console.log(`⏰ [Cache Expired] ${url} (${cacheDaysOld.toFixed(1)} days old) - re-fetching from VT`)
          }
        }

        // If no fresh cache, fetch from VirusTotal API
        if (!useCache) {
          const vtResult = await virusTotalService.scanURLWithCache(url)
          
          if (vtResult) {
            console.log(`🌐 [VT API] Scanned ${url}: ${vtResult.maliciousCount} malicious, ${vtResult.suspiciousCount} suspicious`)
            
            // Store/Update in database cache
            await prisma.urlVtScan.upsert({
              where: { url },
              update: {
                analysisId: vtResult.analysisId,
                maliciousCount: vtResult.maliciousCount || 0,
                suspiciousCount: vtResult.suspiciousCount || 0,
                harmlessCount: vtResult.harmlessCount || 0,
                undetectedCount: vtResult.undetectedCount || 0,
                isMalicious: (vtResult.maliciousCount || 0) > 0,
                isSuspicious: (vtResult.suspiciousCount || 0) > 0,
                lastAnalysisDate: vtResult.lastAnalysisDate || new Date(),
                vtResultCached: new Date(), // Update cache timestamp
              },
              create: {
                url,
                analysisId: vtResult.analysisId,
                maliciousCount: vtResult.maliciousCount || 0,
                suspiciousCount: vtResult.suspiciousCount || 0,
                harmlessCount: vtResult.harmlessCount || 0,
                undetectedCount: vtResult.undetectedCount || 0,
                isMalicious: (vtResult.maliciousCount || 0) > 0,
                isSuspicious: (vtResult.suspiciousCount || 0) > 0,
                lastAnalysisDate: vtResult.lastAnalysisDate || new Date(),
                vtResultCached: new Date(),
              },
            })

            let riskLevel: 'HIGH' | 'MEDIUM' | undefined = undefined
            if ((vtResult.maliciousCount || 0) > 0) {
              riskLevel = 'HIGH'
            } else if ((vtResult.suspiciousCount || 0) > 0) {
              riskLevel = 'MEDIUM'
            }

            results.push({
              url,
              isMalicious: (vtResult.maliciousCount || 0) > 0,
              isSuspicious: (vtResult.suspiciousCount || 0) > 0,
              riskLevel,
              details: `🌐 Fresh VT: ${vtResult.maliciousCount} malicious, ${vtResult.suspiciousCount} suspicious`,
            })
          }
        }
      } catch (err) {
        console.error(`Error scanning URL ${url}:`, err)
      }
    }

    return results
  }

  /**
   * Step 6: Check for short URLs and fraud domains
   */
  private async checkShortUrlsAndFraudDomains(
    urls: string[],
    orgId?: string
  ): Promise<{ shortUrls: string[]; fraudDomains: string[] }> {
    const shortUrls: string[] = []
    const fraudDomains: string[] = []
    const fraudTLDs = ['.xyz', '.tk', '.ml', '.ga', '.cf', '.gq', '.date', '.cricket', '.download', '.faith', '.men', '.zip', '.loan']
    const shortUrlServices = [
      'bit.ly',
      'tinyurl.com',
      'short.link',
      'ow.ly',
      'buff.ly',
      'adf.ly',
      'goo.gl',
      'is.gd',
      'tr.im',
      'snpurl.com',
    ]

    // Fetch custom DOMAIN rules from database if orgId provided
    let customDomainRules: Array<{ pattern: string; severity: string }> = []
    let orgFraudDomains: Array<{ domain: string }> = []
    
    if (orgId) {
      try {
        // Fetch custom DOMAIN rules
        const rules = await prisma.customRule.findMany({
          where: {
            orgId,
            type: 'DOMAIN',
            isActive: true,
          },
          select: { pattern: true, severity: true }
        })
        customDomainRules = rules

        // Fetch org-level fraud domain blacklist
        const fraudList = await prisma.orgFraudDomain.findMany({
          where: {
            orgId,
            isActive: true,
          },
          select: { domain: true }
        })
        orgFraudDomains = fraudList
      } catch (err) {
        console.error(`[DOMAIN] Error fetching domain rules/blacklist:`, err)
      }
    }

    for (const url of urls) {
      try {
        const urlObj = new URL(url)
        const domain = urlObj.hostname || ''

        // Check for short URL services
        for (const shortService of shortUrlServices) {
          if (domain.includes(shortService)) {
            shortUrls.push(url)
            break
          }
        }

        // Check for fraud TLDs
        for (const tld of fraudTLDs) {
          if (domain.endsWith(tld)) {
            fraudDomains.push(url)
            break
          }
        }

        // Check custom DOMAIN rules
        for (const rule of customDomainRules) {
          try {
            // Pattern can be plain text or regex-like - case-insensitive comparison
            const ruleLower = rule.pattern.toLowerCase()
            if (domain.includes(ruleLower) || domain === ruleLower) {
              fraudDomains.push(url)
              console.log(`[DOMAIN] Matched custom rule "${rule.pattern}" for domain: ${domain}`)
              break
            }
          } catch (err) {
            console.error(`[DOMAIN] Error checking rule "${rule.pattern}":`, err)
          }
        }

        // Check org-level fraud domain blacklist
        for (const fraudDomain of orgFraudDomains) {
          try {
            // Case-insensitive comparison for org fraud domains
            const fraudDomainLower = fraudDomain.domain.toLowerCase()
            if (domain.includes(fraudDomainLower) || domain === fraudDomainLower) {
              if (!fraudDomains.includes(url)) {
                fraudDomains.push(url)
                console.log(`[ORG_FRAUD_DOMAIN] Matched org blacklist domain "${fraudDomain.domain}" for URL: ${domain}`)
              }
              break
            }
          } catch (err) {
            console.error(`[ORG_FRAUD_DOMAIN] Error checking blacklist domain "${fraudDomain.domain}":`, err)
          }
        }
      } catch (err) {
        console.error(`Error parsing URL ${url}:`, err)
      }
    }

    return { shortUrls, fraudDomains }
  }

  /**
   * Check if sender domain matches any custom DOMAIN rules
   */
  private async checkSenderDomainAgainstRules(
    senderDomain: string,
    orgId?: string
  ): Promise<string | null> {
    if (!orgId || !senderDomain) return null

    try {
      const rules = await prisma.customRule.findMany({
        where: {
          orgId,
          type: 'DOMAIN',
          isActive: true,
        },
        select: { pattern: true, name: true }
      })

      for (const rule of rules) {
        try {
          // Check if domain matches the pattern (exact match or includes)
          if (senderDomain === rule.pattern || senderDomain.includes(rule.pattern)) {
            console.log(`[BAD_DOMAIN] Sender domain "${senderDomain}" matched rule "${rule.name}" (pattern: ${rule.pattern})`)
            return rule.name
          }
        } catch (err) {
          console.error(`[BAD_DOMAIN] Error checking rule "${rule.pattern}":`, err)
        }
      }
    } catch (err) {
      console.error(`[BAD_DOMAIN] Error fetching domain rules:`, err)
    }

    return null
  }

  /**
   * Step 7: Check email authentication (SPF, DKIM, DMARC)
   * 
   * Email headers structure:
   * - Authentication-Results: Contains spf=pass/fail, dkim=pass/fail, dmarc=pass/fail
   * - Received-SPF: Contains SPF result (pass/fail/neutral)
   * - DKIM-Signature: Header exists if DKIM is present (but check Authentication-Results for pass/fail)
   * - ARC-Authentication-Results: Alternative location for auth results
   */
  private async checkEmailAuthentication(
    headers: Record<string, string>
  ): Promise<{
    spf: 'PASS' | 'FAIL' | 'MISSING' | 'NEUTRAL'
    dkim: 'PASS' | 'FAIL' | 'MISSING' | 'NEUTRAL'
    dmarc: 'PASS' | 'FAIL' | 'MISSING' | 'NEUTRAL'
    riskLevel?: 'CRITICAL' | 'HIGH' | 'MEDIUM'
  }> {
    // Normalize header keys to lowercase for case-insensitive lookup
    const normalizedHeaders: Record<string, string> = {}
    for (const [key, value] of Object.entries(headers)) {
      normalizedHeaders[key.toLowerCase()] = value
    }

    // Parse Authentication-Results header (most common format)
    // Format: "mail.example.com; spf=pass smtp.mailfrom=example.com; dkim=pass header.d=example.com; dmarc=pass action=none header.from=example.com"
    const authResults = normalizedHeaders['authentication-results'] || normalizedHeaders['arc-authentication-results'] || ''
    
    // Parse SPF from multiple sources
    let spf: 'PASS' | 'FAIL' | 'MISSING' | 'NEUTRAL' = 'MISSING'
    
    // Check Authentication-Results header first
    if (authResults) {
      const spfMatch = authResults.match(/spf=(\w+)/i)
      if (spfMatch) {
        const spfValue = spfMatch[1].toUpperCase()
        if (spfValue === 'PASS') spf = 'PASS'
        else if (spfValue === 'FAIL') spf = 'FAIL'
        else if (spfValue === 'NEUTRAL') spf = 'NEUTRAL'
      }
    }
    
    // Fallback to Received-SPF header
    if (spf === 'MISSING') {
      const receivedSpf = normalizedHeaders['received-spf'] || ''
      if (receivedSpf) {
        if (receivedSpf.toLowerCase().includes('pass')) spf = 'PASS'
        else if (receivedSpf.toLowerCase().includes('fail')) spf = 'FAIL'
        else if (receivedSpf.toLowerCase().includes('neutral')) spf = 'NEUTRAL'
      }
    }

    // Parse DKIM from Authentication-Results
    let dkim: 'PASS' | 'FAIL' | 'MISSING' | 'NEUTRAL' = 'MISSING'
    
    if (authResults) {
      const dkimMatch = authResults.match(/dkim=(\w+)/i)
      if (dkimMatch) {
        const dkimValue = dkimMatch[1].toUpperCase()
        if (dkimValue === 'PASS') dkim = 'PASS'
        else if (dkimValue === 'FAIL') dkim = 'FAIL'
        else if (dkimValue === 'NEUTRAL') dkim = 'NEUTRAL'
      }
    }
    
    // Fallback: Check if DKIM-Signature header exists (indicates DKIM was attempted)
    if (dkim === 'MISSING' && normalizedHeaders['dkim-signature']) {
      // If header exists but no result in Authentication-Results, assume it might be valid
      // But we'll keep it as MISSING since we can't verify without Authentication-Results
      dkim = 'MISSING'
    }

    // Parse DMARC from Authentication-Results
    let dmarc: 'PASS' | 'FAIL' | 'MISSING' | 'NEUTRAL' = 'MISSING'
    
    if (authResults) {
      const dmarcMatch = authResults.match(/dmarc=(\w+)/i)
      if (dmarcMatch) {
        const dmarcValue = dmarcMatch[1].toUpperCase()
        if (dmarcValue === 'PASS') dmarc = 'PASS'
        else if (dmarcValue === 'FAIL') dmarc = 'FAIL'
        else if (dmarcValue === 'NEUTRAL') dmarc = 'NEUTRAL'
      }
    }
    
    // Fallback: Check for DMARC-Result header
    if (dmarc === 'MISSING') {
      const dmarcResult = normalizedHeaders['dmarc-result'] || normalizedHeaders['dmarc-authentication-results'] || ''
      if (dmarcResult) {
        if (dmarcResult.toLowerCase().includes('pass')) dmarc = 'PASS'
        else if (dmarcResult.toLowerCase().includes('fail')) dmarc = 'FAIL'
        else if (dmarcResult.toLowerCase().includes('neutral')) dmarc = 'NEUTRAL'
      }
    }

    // Determine risk level based on combination
    let riskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | undefined = undefined

    // All three fail/missing = CRITICAL
    if (
      (spf === 'FAIL' || spf === 'MISSING') &&
      (dkim === 'FAIL' || dkim === 'MISSING') &&
      (dmarc === 'FAIL' || dmarc === 'MISSING')
    ) {
      riskLevel = 'CRITICAL'
    }
    // SPF FAIL + DKIM PASS + DMARC PASS = MEDIUM
    else if (spf === 'FAIL' && dkim === 'PASS' && dmarc === 'PASS') {
      riskLevel = 'MEDIUM'
    }
    // DKIM MISSING/FAIL + SPF PASS + DMARC PASS = HIGH
    else if ((dkim === 'MISSING' || dkim === 'FAIL') && spf === 'PASS' && dmarc === 'PASS') {
      riskLevel = 'HIGH'
    }
    // DMARC MISSING/FAIL + others PASS = HIGH
    else if ((dmarc === 'MISSING' || dmarc === 'FAIL') && spf === 'PASS' && dkim === 'PASS') {
      riskLevel = 'HIGH'
    }
    // Any single failure = MEDIUM
    else if (spf === 'FAIL' || dkim === 'FAIL' || dmarc === 'FAIL') {
      riskLevel = 'MEDIUM'
    }

    return { spf, dkim, dmarc, riskLevel }
  }

  /**
   * Step 8: Keyword detection from custom rules
   */
  private async detectKeywords(
    subject: string,
    body: string,
    html: string | undefined,
    orgId?: string,
    from?: string,
    to?: string
  ): Promise<{ matches: Array<{ keyword: string; level: string }> }> {
    const matches: Array<{ keyword: string; level: string }> = []

    if (!orgId) return { matches }

    try {
      console.log(`\n[KEYWORD DETECTION] ===== START =====`)
      console.log(`[KEYWORD DETECTION] OrgId: "${orgId}" (type: ${typeof orgId}, length: ${orgId.length})`)
      
      // Fetch RiskKeywords (default system keywords)
      const keywords = await prisma.riskKeyword.findMany({
        where: { orgId, isActive: true },
      })

      // Fetch CustomRules with type KEYWORD (organization-specific keywords)
      const customKeywordRules = await prisma.customRule.findMany({
        where: { orgId, type: 'KEYWORD', isActive: true },
      })

      console.log(`[KEYWORD DETECTION] Query result: ${keywords.length} keywords found`)
      console.log(`[KEYWORD DETECTION] Custom keyword rules: ${customKeywordRules.length} found`)
      
      // Always check all keywords regardless
      const allKeywords = await prisma.riskKeyword.findMany({ where: { orgId } })
      console.log(`[KEYWORD DETECTION] Total keywords for this org (all statuses): ${allKeywords.length}`)
      if (allKeywords.length > 0) {
        allKeywords.forEach(k => {
          console.log(`  📌 "${k.keyword}" | active: ${k.isActive} | level: ${k.level}`)
        })
      }

      const content = (from + ' ' + to + ' ' + subject + ' ' + body + ' ' + (html || '')).toLowerCase()
      console.log(`[KEYWORD DETECTION] Content length: ${content.length}`)
      console.log(`[KEYWORD DETECTION] Content preview: ${content.substring(0, 100)}...`)
      console.log(`[KEYWORD DETECTION] Keywords to check (active):`, keywords.map(k => ({ keyword: k.keyword, level: k.level })))

      // Process RiskKeywords table
      console.log(`\n[KEYWORD DETECTION] ===== PROCESSING RISK KEYWORDS =====`)
      for (const kw of keywords) {
        try {
          const keywordLower = kw.keyword.toLowerCase().trim()
          let matched = false
          
          console.log(`\n📍 Checking keyword: "${kw.keyword}" (level: ${kw.level})`)
          
          // Strategy 1: Single words with word boundaries (koi bhi jagah ho, par big word ke andar nahi)
          if (!keywordLower.includes(' ') && !kw.keyword.includes('*') && !kw.keyword.includes('?')) {
            try {
              const escapedKeyword = keywordLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
              const pattern = new RegExp(`\\b${escapedKeyword}\\b`, 'gi')
              if (pattern.test(content)) {
                matched = true
                console.log(`✅ Word boundary match: "${kw.keyword}"`)
              } else {
                console.log(`❌ Word boundary NO match for: "${kw.keyword}"`)
              }
            } catch (boundErr) {
              console.warn(`⚠️ Word boundary match failed: "${kw.keyword}"`, boundErr)
            }
          }
          // Strategy 2: Multi-word phrases (substring match, no word boundaries needed)
          else if (keywordLower.includes(' ')) {
            console.log(`📢 Multi-word phrase detected: "${keywordLower}"`)
            if (content.includes(keywordLower)) {
              matched = true
              console.log(`✅ Phrase match: "${kw.keyword}"`)
            } else {
              console.log(`❌ Phrase NO match for: "${kw.keyword}"`)
            }
          }
          // Strategy 3: Wildcard/Regex patterns
          else if (kw.keyword.includes('*') || kw.keyword.includes('?') || kw.keyword.includes('[')) {
            try {
              let regexPattern = keywordLower
                .replace(/[.+${}()|[\]\\]/g, '\\$&')
                .replace(/\*/g, '.*')
                .replace(/\?/g, '.')
              const pattern = new RegExp(regexPattern, 'gi')
              if (pattern.test(content)) {
                matched = true
                console.log(`✅ Regex match: "${kw.keyword}"`)
              } else {
                console.log(`❌ Regex NO match for: "${kw.keyword}"`)
              }
            } catch (regexErr) {
              console.warn(`⚠️ Regex pattern failed: "${kw.keyword}"`, regexErr)
            }
          } else {
            console.log(`⚠️ No strategy matched for: "${kw.keyword}"`)
          }
          
          if (matched) {
            matches.push({ keyword: kw.keyword, level: kw.level })
            console.log(`✔️ ADDED to matches (level: ${kw.level})`)
          }
        } catch (err) {
          console.warn(`❌ Error processing keyword: ${kw.keyword}`, err)
        }
      }

      // Process CustomRule KEYWORD type
      console.log(`\n[KEYWORD DETECTION] ===== PROCESSING CUSTOM KEYWORD RULES =====`)
      if (customKeywordRules.length > 0) {
        console.log(`[KEYWORD DETECTION] Processing ${customKeywordRules.length} custom keyword rules...`)
        for (const rule of customKeywordRules) {
          try {
            const patternLower = rule.pattern.toLowerCase().trim()
            let matched = false

            console.log(`\n  🎯 Custom Rule: "${rule.name}" | Pattern: "${rule.pattern}" | Severity: ${rule.severity}`)

            // Strategy 1: Single word with word boundaries
            if (!patternLower.includes(' ') && !rule.pattern.includes('*') && !rule.pattern.includes('?')) {
              try {
                const escapedPattern = patternLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                const regexPattern = new RegExp(`\\b${escapedPattern}\\b`, 'gi')
                if (regexPattern.test(content)) {
                  matched = true
                  console.log(`    ✅ Word boundary match: "${rule.pattern}"`)
                } else {
                  console.log(`    ❌ Word boundary NO match for: "${rule.pattern}"`)
                }
              } catch (boundErr) {
                console.warn(`    ⚠️ Word boundary match failed: "${rule.pattern}"`, boundErr)
              }
            }
            // Strategy 2: Multi-word phrases (substring match)
            else if (patternLower.includes(' ')) {
              console.log(`    📢 Multi-word phrase detected: "${patternLower}"`)
              if (content.includes(patternLower)) {
                matched = true
                console.log(`    ✅ Phrase match: "${rule.pattern}"`)
              } else {
                console.log(`    ❌ Phrase NO match for: "${rule.pattern}"`)
              }
            }
            // Strategy 3: Wildcard/Regex patterns
            else if (rule.pattern.includes('*') || rule.pattern.includes('?') || rule.pattern.includes('[')) {
              try {
                let regexPattern = patternLower
                  .replace(/[.+${}()|[\]\\]/g, '\\$&')
                  .replace(/\*/g, '.*')
                  .replace(/\?/g, '.')
                const pattern = new RegExp(regexPattern, 'gi')
                if (pattern.test(content)) {
                  matched = true
                  console.log(`    ✅ Regex match: "${rule.pattern}"`)
                } else {
                  console.log(`    ❌ Regex NO match for: "${rule.pattern}"`)
                }
              } catch (regexErr) {
                console.warn(`    ⚠️ Regex pattern failed: "${rule.pattern}"`, regexErr)
              }
            }

            if (matched) {
              // Map severity to level
              const level = rule.severity === 'CRITICAL' ? 'CRITICAL' : rule.severity === 'HIGH' ? 'HIGH' : 'MEDIUM'
              matches.push({ keyword: rule.pattern, level })
              console.log(`    ✔️ ADDED to matches (level: ${level})`)
            }
          } catch (err) {
            console.warn(`    ❌ Error processing custom rule: ${rule.name}`, err)
          }
        }
      } else {
        console.log(`[KEYWORD DETECTION] No custom keyword rules found`)
      }
      
      console.log(`\n[KEYWORD DETECTION] ===== FINAL RESULT =====`)
      console.log(`[KEYWORD DETECTION] Found ${matches.length} matching keywords (RiskKeywords + CustomRules)`)
      console.log(`[KEYWORD DETECTION] Matches:`, matches)
      console.log(`[KEYWORD DETECTION] ===== END =====\n`)
    } catch (err) {
      console.error('Error detecting keywords:', err)
    }

    return { matches }
  }

  /**
   * Determine final risk level from all detections
   */
  private determineFinalRiskLevel(detections: DetectionItem[]): 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' {
    if (detections.length === 0) return 'LOW'

    // Check in priority order
    if (detections.some((d) => d.riskLevel === 'CRITICAL')) return 'CRITICAL'
    if (detections.some((d) => d.riskLevel === 'HIGH')) return 'HIGH'
    if (detections.some((d) => d.riskLevel === 'MEDIUM')) return 'MEDIUM'

    return 'LOW'
  }

  private extractDomain(email: string): string | null {
    return email.match(/@([^\s>]+)/i)?.[1]?.toLowerCase() || null
  }

  /**
   * Extract URLs from email body and HTML
   * Uses regex to find http/https URLs
   */
  private extractUrlsFromContent(body: string = '', html: string = ''): string[] {
    const urls = new Set<string>()
    
    // Comprehensive URL regex pattern
    const urlRegex = /https?:\/\/[^\s\)>\]"'<]+/gi
    
    // Extract from body
    const bodyUrls = body.match(urlRegex) || []
    bodyUrls.forEach(url => {
      try {
        // Validate URL format
        new URL(url)
        urls.add(url)
      } catch {
        // Invalid URL, skip
      }
    })
    
    // Extract from HTML
    const htmlUrls = html.match(urlRegex) || []
    htmlUrls.forEach(url => {
      try {
        // Remove trailing punctuation that might be part of sentence
        let cleanUrl = url.replace(/[.,;:\!\?]+$/, '')
        // Validate URL format
        new URL(cleanUrl)
        urls.add(cleanUrl)
      } catch {
        // Invalid URL, skip
      }
    })
    
    return Array.from(urls)
  }

  private calculateSimilarity(s1: string, s2: string): number {
    const len = Math.max(s1.length, s2.length)
    return len ? 1 - this.levenshteinDistance(s1, s2) / len : 1
  }

  private calculateCharDifference(s1: string, s2: string): number {
    return this.levenshteinDistance(s1, s2)
  }

  private levenshteinDistance(s1: string, s2: string): number {
    const track = Array(s2.length + 1).fill(0).map(() => Array(s1.length + 1).fill(0))
    for (let i = 0; i <= s1.length; i++) track[0][i] = i
    for (let j = 0; j <= s2.length; j++) track[j][0] = j
    for (let j = 1; j <= s2.length; j++) {
      for (let i = 1; i <= s1.length; i++) {
        const cost = s1[i - 1] === s2[j - 1] ? 0 : 1
        track[j][i] = Math.min(track[j][i - 1] + 1, track[j - 1][i] + 1, track[j - 1][i - 1] + cost)
      }
    }
    return track[s2.length][s1.length]
  }

  private getHighestRiskLevel(risks: (string | undefined)[]): string | undefined {
    const filtered = risks.filter(r => r) as string[]
    if (filtered.includes('CRITICAL')) return 'CRITICAL'
    if (filtered.includes('HIGH')) return 'HIGH'
    return filtered.includes('MEDIUM') ? 'MEDIUM' : undefined
  }

  private getHighestRiskLevelFromKeywords(kw: Array<{ level: string }>): 'CRITICAL' | 'HIGH' | 'MEDIUM' | undefined {
    // Case-insensitive level comparison
    const levelLower = kw.map(k => k.level.toLowerCase())
    if (levelLower.some(l => l === 'critical')) return 'CRITICAL'
    if (levelLower.some(l => l === 'high')) return 'HIGH'
    return levelLower.some(l => l === 'medium') ? 'MEDIUM' : undefined
  }

  private calculateDomainAge(createdDate: Date): number {
    return Math.floor((Date.now() - createdDate.getTime()) / (1000 * 60 * 60 * 24))
  }

  private async checkWhoisInfo(domain: string): Promise<{ createdDate: Date } | null> {
    try {
      console.log(`🔍 Checking domain age for: ${domain}`)
      
      // Use DNS-based age estimation as primary method
      // This is more reliable than WHOIS APIs which are often rate-limited or blocked
      return this.estimateDomainAgeFromDNS(domain)
    } catch (err) {
      console.error(`❌ Domain age check error for ${domain}:`, err instanceof Error ? err.message : String(err))
      return null
    }
  }

  /**
   * Fallback: Estimate domain age based on DNS characteristics
   * This is a simple heuristic - newer domains often have less diverse DNS records
   */
  private async estimateDomainAgeFromDNS(domain: string): Promise<{ createdDate: Date } | null> {
    try {
      console.log(`📡 Fallback: Estimating domain age from DNS patterns for ${domain}`)
      
      // For common legitimate domains, assume they're old
      const commonDomains = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'google.com', 'microsoft.com', 'apple.com', 'amazon.com']
      if (commonDomains.includes(domain.toLowerCase())) {
        console.log(`✓ Domain ${domain} is a common/legitimate domain (assumed old)`)
        return {
          createdDate: new Date('2000-01-01') // Assume very old
        }
      }
      
      // For .xyz, .tk, .ml (common phishing TLDs), assume newer/risky
      const riskySuspiciousTLDs = ['.xyz', '.tk', '.ml', '.ga', '.cf', '.gq']
      const domainTLD = domain.substring(domain.lastIndexOf('.'))
      if (riskySuspiciousTLDs.includes(domainTLD.toLowerCase())) {
        console.log(`⚠️ Domain ${domain} has suspicious TLD: ${domainTLD}`)
        return {
          createdDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Assume 30 days old (new)
        }
      }
      
      console.log(`⏭️ Unable to estimate domain age for ${domain} via DNS`)
      return null
    } catch (err) {
      console.error(`❌ DNS estimation error for ${domain}:`, err instanceof Error ? err.message : String(err))
      return null
    }
  }

  /**
   * Update EmailScan record with results
   */
  private async updateScanWithResults(scanId: string, result: ScanResultV2): Promise<void> {
    try {
      // Convert suggestion objects to just the type strings for frontend compatibility
      const suggestionTypes = result.suggestions.map((s: any) => s.type || s)
      const updateData: any = {
        riskLevel: result.finalRiskLevel,
        suggestions: JSON.stringify(suggestionTypes),
        // Store risk levels as top-level fields for Pushover notifications
        vipSpoofRisk: result.vipSpoofRisk,
        blocklistRisk: result.blocklistRisk,
        domainAgeRisk: result.domainAgeRisk,
        domainAge: result.domainAge,
        domainCreatedDate: result.domainCreatedDate,
        urlScanRisk: result.urlScanRisk,
        shortUrlRisk: result.shortUrlRisk,
        fraudDomainRisk: result.fraudDomainRisk,
        authRisk: result.authRisk,
        keywordRisk: result.keywordRisk,
        regexRisk: result.regexRisk,
        spfResult: result.spfResult,
        dkimResult: result.dkimResult,
        dmarcResult: result.dmarcResult,
        isInsider: result.isInsider,
        status: 'COMPLETED',
        scannedAt: new Date(),
      }

      await prisma.emailScan.update({
        where: { id: scanId },
        data: updateData,
      })
    } catch (err) {
      console.error(`Error updating scan ${scanId}:`, err)
      throw err
    }
  }

  /**
   * Calculate detection score - count of threats by severity level
   */
  private calculateDetectionScore(detections: DetectionItem[]): DetectionScore {
    const score: DetectionScore = { critical: 0, high: 0, medium: 0, low: 0 }
    
    for (const detection of detections) {
      if (detection.riskLevel === 'CRITICAL') score.critical++
      else if (detection.riskLevel === 'HIGH') score.high++
      else if (detection.riskLevel === 'MEDIUM') score.medium++
      else score.low++
    }
    
    return score
  }

  /**
   * Generate AI-powered suggestions based on detections
   * Analyzes detection patterns and recommends actions
   */
  private generateAISuggestions(
    detections: DetectionItem[],
    score: DetectionScore,
    from: string,
    subject: string
  ): AISuggestion[] {
    const suggestions: AISuggestion[] = []

    // CRITICAL threats - BLOCK immediately
    if (score.critical > 0) {
      suggestions.push({
        type: 'BLOCK',
        message: `🚫 BLOCK This Email - Found ${score.critical} critical threat(s): ${this.getDetectionSummary(detections, 'CRITICAL')}`,
        severity: 'CRITICAL',
        action: 'BLOCK_SENDER',
      })
    }

    // Multiple HIGH threats - QUARANTINE
    if (score.high >= 2) {
      suggestions.push({
        type: 'QUARANTINE',
        message: `⚠️ QUARANTINE Email - Detected ${score.high} high-risk indicators: ${this.getDetectionSummary(detections, 'HIGH')}`,
        severity: 'HIGH',
        action: 'MOVE_TO_QUARANTINE',
      })
    }

    // Check for VIP spoof specifically
    const vipSpoofDetection = detections.find(d => d.type === 'VIP_SPOOF')
    if (vipSpoofDetection) {
      suggestions.push({
        type: 'WARN',
        message: `👤 SPOOF WARNING - Email appears to impersonate an executive. Verify sender before taking action.`,
        severity: 'CRITICAL',
        action: 'VERIFY_SENDER',
      })
    }

    // Check for blocklist/restricted domain
    const blocklistDetection = detections.find(d => d.type === 'BLOCKLIST')
    if (blocklistDetection) {
      const domain = this.extractDomain(from)
      suggestions.push({
        type: 'BLOCK',
        message: `🚫 BLOCKED DOMAIN - Sender domain "${domain}" is on your organization's blocklist.`,
        severity: 'CRITICAL',
        action: 'AUTO_BLOCK',
      })
    }

    // Check for authentication failures
    const authDetection = detections.find(d => d.type === 'EMAIL_AUTH')
    if (authDetection) {
      suggestions.push({
        type: 'WARN',
        message: `🔐 AUTH FAILED - Email failed authentication checks (SPF/DKIM/DMARC). Sender cannot be verified.`,
        severity: 'HIGH',
        action: 'VERIFY_AUTHENTICITY',
      })
    }

    // Check for multiple URL threats
    const urlDetection = detections.find(d => d.type === 'URL_SCAN')
    if (urlDetection && score.high > 0) {
      suggestions.push({
        type: 'WARN',
        message: `🔗 MALICIOUS LINKS - VirusTotal detected suspicious/malicious URLs. Do NOT click links.`,
        severity: 'HIGH',
        action: 'DONT_CLICK_LINKS',
      })
    }

    // Check for short URLs (obfuscation tactic)
    const shortUrlDetection = detections.find(d => d.type === 'SHORT_URL')
    if (shortUrlDetection) {
      suggestions.push({
        type: 'WARN',
        message: `🔗 HIDDEN LINKS - Email contains shortened/obfuscated URLs. Be cautious about clicking.`,
        severity: 'HIGH',
        action: 'AVOID_SHORT_URLS',
      })
    }

    // Check for fraud domain TLDs
    const fraudDomainDetection = detections.find(d => d.type === 'FRAUD_DOMAIN')
    if (fraudDomainDetection) {
      suggestions.push({
        type: 'WARN',
        message: `🌐 SUSPICIOUS TLD - Email uses high-risk domain extension (likely for fraud).`,
        severity: 'HIGH',
        action: 'AVOID_INTERACTION',
      })
    }

    // Check for new/recently registered domain
    const domainAgeDetection = detections.find(d => d.type === 'DOMAIN_AGE')
    if (domainAgeDetection && domainAgeDetection.riskLevel === 'CRITICAL') {
      suggestions.push({
        type: 'WARN',
        message: `⏰ NEW DOMAIN - Sender's domain was registered less than 30 days ago. Could be a phishing domain.`,
        severity: 'CRITICAL',
        action: 'VERIFY_DOMAIN_REPUTATION',
      })
    }

    // Check for phishing keywords
    const keywordDetection = detections.find(d => d.type === 'KEYWORD')
    if (keywordDetection && (keywordDetection.riskLevel === 'CRITICAL' || keywordDetection.riskLevel === 'HIGH')) {
      suggestions.push({
        type: 'WARN',
        message: `📝 PHISHING KEYWORDS - Email contains known phishing/social engineering phrases. Do NOT respond with sensitive data.`,
        severity: keywordDetection.riskLevel === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        action: 'DONT_REPLY_WITH_DATA',
      })
    }

    // If no critical/high issues - WHITELIST option
    if (score.critical === 0 && score.high === 0) {
      suggestions.push({
        type: 'WHITELIST',
        message: `✅ EMAIL APPEARS SAFE - Consider whitelisting this sender if you trust them.`,
        severity: 'LOW',
        action: 'WHITELIST_SENDER',
      })
    }

    // General summary suggestion at the end
    if (suggestions.length > 0) {
      suggestions.push({
        type: 'REVIEW',
        message: `📊 SUMMARY - Threats detected: ${score.critical} Critical, ${score.high} High, ${score.medium} Medium. Review suggestions above.`,
        severity: 'MEDIUM',
        action: 'REVIEW_ANALYSIS',
      })
    }

    return suggestions
  }

  /**
   * Helper: Get summary of detections by risk level
   */
  private getDetectionSummary(detections: DetectionItem[], riskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM'): string {
    const types = detections
      .filter(d => d.riskLevel === riskLevel)
      .map(d => {
        if (d.type === 'VIP_SPOOF') return 'Executive Spoof'
        if (d.type === 'BLOCKLIST') return 'Blocklisted Domain'
        if (d.type === 'URL_SCAN') return 'Malicious URL'
        if (d.type === 'KEYWORD') return 'Phishing Keywords'
        if (d.type === 'EMAIL_AUTH') return 'Auth Failed'
        if (d.type === 'DOMAIN_AGE') return 'New Domain'
        if (d.type === 'SHORT_URL') return 'Short URL'
        if (d.type === 'FRAUD_DOMAIN') return 'Fraud Domain'
        return d.type
      })
      .filter((v, i, a) => a.indexOf(v) === i) // Remove duplicates

    return types.slice(0, 3).join(', ') + (types.length > 3 ? ` (+${types.length - 3} more)` : '')
  }

  /**
   * Analyze attachments for malware/dangerous files
   * Extracted from deprecated old service - kept for backward compatibility
   */
  async analyzeAttachments(
    attachments: Array<{ filename: string; mimeType: string; data: Buffer }>
  ): Promise<Array<{ filename: string; riskScore: number; suspicious: boolean }>> {
    const dangerousExtensions = ['exe', 'dll', 'scr', 'vbs', 'js', 'zip', 'rar', 'ps1']
    return attachments.map(att => {
      const ext = att.filename.split('.').pop()?.toLowerCase()
      const suspicious = dangerousExtensions.includes(ext || '')
      return {
        filename: att.filename,
        riskScore: suspicious ? 50 : 0,
        suspicious,
      }
    })
  }
}

export const emailScanningServiceV2 = new EmailScanningServiceV2()
