import { prisma } from '../database/prisma'
import { virusTotalService, VTAnalysisResult } from './virus-total.service'

/**
 * Risk Classification Service
 * Implements the risk level decision model:
 * CRITICAL, HIGH, MEDIUM, LOW
 */

export interface DetectionSignals {
  vip_strong_spoof: boolean
  vip_partial_spoof: boolean
  vt_malicious: boolean
  url_redirect_fraud: boolean
  auth_spf_fail: boolean
  auth_dkim_fail: boolean
  auth_dmarc_missing: boolean
  payment_fraud_keywords: boolean
  external_domain: boolean
  short_url: boolean
  unknown_redirect_host: boolean
  suspicious_domain: boolean
  auth_partial_fail: boolean
  high_risk_keywords: boolean
  medium_keywords: boolean
  header_inconsistent: boolean
}

export interface KeywordDetectionResult {
  critical_keywords_detected: string[]
  high_keywords_detected: string[]
  medium_keywords_detected: string[]
}

export interface VictimCheckResult {
  status: 'OUT_OF_ORG' | 'INTERNAL_EMPLOYEE' | 'ORG_MEMBER_NOT_EMPLOYEE' | 'UNKNOWN'
  shouldScan: boolean
  reason: string
}

export interface URLDetectionResult {
  urlsFound: string[]
  maliciousURLs: VTAnalysisResult[]
  suspiciousURLs: VTAnalysisResult[]
  cleanURLs: VTAnalysisResult[]
}

export class RiskClassificationService {
  /**
   * Step 1: Victim Domain Validation
   * Check if email is from inside or outside organization
   */
  async validateVictimDomain(
    victimEmail: string,
    orgId: string
  ): Promise<VictimCheckResult> {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: orgId },
        select: { domain: true },
      })

      if (!org?.domain) {
        return {
          status: 'UNKNOWN',
          shouldScan: true,
          reason: 'Organization domain not configured',
        }
      }

      const victimDomain = victimEmail.split('@')[1]?.toLowerCase()
      const orgDomain = org.domain.toLowerCase()

      // Case A: Victim outside the org
      if (victimDomain !== orgDomain) {
        return {
          status: 'OUT_OF_ORG',
          shouldScan: true,
          reason: 'Red: Victim Out of Org',
        }
      }

      // Case B: Victim inside org - check if employee
      const employee = await prisma.employee.findUnique({
        where: { orgId_email: { orgId, email: victimEmail.toLowerCase() } },
        select: { id: true },
      })

      if (employee) {
        return {
          status: 'INTERNAL_EMPLOYEE',
          shouldScan: false,
          reason: 'Internal Employee – Skip scanning',
        }
      }

      return {
        status: 'ORG_MEMBER_NOT_EMPLOYEE',
        shouldScan: true,
        reason: 'Org member but not in employee list',
      }
    } catch (err) {
      console.error('Error validating victim domain:', err)
      return {
        status: 'UNKNOWN',
        shouldScan: true,
        reason: 'Error validating victim domain',
      }
    }
  }

  /**
   * Step 2: Multi-Word Keyword Detection
   * Detect critical, high, and medium risk keywords
   */
  async detectKeywords(
    emailText: string,
    orgId: string
  ): Promise<KeywordDetectionResult> {
    const result: KeywordDetectionResult = {
      critical_keywords_detected: [],
      high_keywords_detected: [],
      medium_keywords_detected: [],
    }

    try {
      const text = emailText.toLowerCase()

      // Fetch keywords from database
      const keywords = await prisma.riskKeyword.findMany({
        where: {
          orgId,
          isActive: true,
        },
        select: {
          keyword: true,
          level: true,
        },
      })

      for (const kw of keywords) {
        const keywordLower = kw.keyword.toLowerCase()
        if (text.includes(keywordLower)) {
          const level = kw.level.toLowerCase()
          if (level === 'critical') {
            result.critical_keywords_detected.push(kw.keyword)
          } else if (level === 'high') {
            result.high_keywords_detected.push(kw.keyword)
          } else if (level === 'medium') {
            result.medium_keywords_detected.push(kw.keyword)
          }
        }
      }
    } catch (err) {
      console.error('Error detecting keywords:', err)
    }

    return result
  }

  /**
   * Step 3: VIP Spoofing Detection
   * Check if sender is spoofing a high-profile executive
   */
  async detectVIPSpoofing(
    senderEmail: string,
    senderDisplayName: string | undefined,
    orgId: string
  ): Promise<{ detected: boolean; strength: 'strong' | 'partial' | 'none'; details?: any }> {
    try {
      const senderDomain = senderEmail.split('@')[1]?.toLowerCase()
      const senderLocalPart = senderEmail.split('@')[0]?.toLowerCase()

      const org = await prisma.organization.findUnique({
        where: { id: orgId },
        select: { domain: true },
      })

      // Fetch high-profile executives
      const executives = await prisma.highProfileExecutive.findMany({
        where: {
          orgId,
          isActive: true,
        },
      })

      for (const exec of executives) {
        const execName = exec.name.toLowerCase()
        const threshold = exec.matchThreshold || 80

        // Strong spoof: VIP name match > 80% + domain mismatch + local-part fuzzy match < 60%
        if (senderDisplayName) {
          const displayNameLower = senderDisplayName.toLowerCase()
          const fuzzyScore = this.calculateSimilarity(displayNameLower, execName)

          if (fuzzyScore > threshold / 100) {
            // Domain mismatch
            if (senderDomain && senderDomain !== org?.domain?.toLowerCase()) {
              const localPartSimilarity = this.calculateSimilarity(
                senderLocalPart || '',
                execName
              )

              // Local-part fuzzy match < 60%
              if (localPartSimilarity < 0.6) {
                return {
                  detected: true,
                  strength: 'strong',
                  details: {
                    spoofedExecutive: exec.name,
                    executiveEmail: exec.email,
                    senderEmail,
                    nameMatchScore: fuzzyScore,
                    localPartMatchScore: localPartSimilarity,
                  },
                }
              }
            }

            // Partial spoof: 60-80% match
            if (fuzzyScore >= 0.6) {
              return {
                detected: true,
                strength: 'partial',
                details: {
                  spoofedExecutive: exec.name,
                  executiveEmail: exec.email,
                  senderEmail,
                  nameMatchScore: fuzzyScore,
                },
              }
            }
          }
        }

        // Also check if email matches executive email
        if (exec.email && senderEmail.toLowerCase() !== exec.email.toLowerCase()) {
          const emailLocalPartSimilarity = this.calculateSimilarity(
            senderLocalPart || '',
            exec.email.split('@')[0].toLowerCase()
          )

          if (
            emailLocalPartSimilarity > threshold / 100 &&
            senderDomain !== org?.domain?.toLowerCase()
          ) {
            return {
              detected: true,
              strength: 'strong',
              details: {
                spoofedExecutive: exec.name,
                senderEmail,
                type: 'email_spoof',
                similarity: emailLocalPartSimilarity,
              },
            }
          }
        }
      }

      return {
        detected: false,
        strength: 'none',
      }
    } catch (err) {
      console.error('Error detecting VIP spoofing:', err)
      return {
        detected: false,
        strength: 'none',
      }
    }
  }

  /**
   * Calculate fuzzy string similarity (Levenshtein-inspired)
   */
  private calculateSimilarity(str1: string, str2: string): number {
    const longer = str1.length > str2.length ? str1 : str2
    const shorter = str1.length > str2.length ? str2 : str1

    if (longer.length === 0) return 1.0

    const editDistance = this.calculateLevenshteinDistance(longer, shorter)
    return (longer.length - editDistance) / longer.length
  }

  /**
   * Levenshtein distance calculation (Helper method)
   */
  private calculateLevenshteinDistance(str1: string, str2: string): number {
    const matrix: number[][] = []

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i]
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1]
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          )
        }
      }
    }

    return matrix[str2.length][str1.length]
  }

  /**
   * Step 3B: URL Detection with VirusTotal
   * Extract and scan all URLs in email
   */
  async detectURLsWithVT(emailText: string): Promise<URLDetectionResult> {
    try {
      const vtResults = await virusTotalService.scanEmailURLs(emailText)

      const maliciousURLs = vtResults.filter((r) => r.isMalicious)
      const suspiciousURLs = vtResults.filter((r) => r.isSuspicious && !r.isMalicious)
      const cleanURLs = vtResults.filter((r) => !r.isMalicious && !r.isSuspicious)

      return {
        urlsFound: vtResults.map((r) => r.url),
        maliciousURLs,
        suspiciousURLs,
        cleanURLs,
      }
    } catch (err) {
      console.error('Error detecting URLs with VT:', err)
      return {
        urlsFound: [],
        maliciousURLs: [],
        suspiciousURLs: [],
        cleanURLs: [],
      }
    }
  }

  /**
   * Check if VT detected any malicious URLs
   */
  checkVTMalicious(urlDetection: URLDetectionResult): boolean {
    return urlDetection.maliciousURLs.length > 0
  }

  /**
   * Check if VT detected suspicious URLs
   */
  checkVTSuspicious(urlDetection: URLDetectionResult): boolean {
    return urlDetection.suspiciousURLs.length > 0
  }

  /**
   * Step 4: Build Detection Signals
   */
  buildSignals(
    keywords: KeywordDetectionResult,
    vipSpoof: any,
    externalDomain: boolean,
    urlDetection: URLDetectionResult,
    // Add other checks as needed
    vtMalicious: boolean = false,
    urlRedirectFraud: boolean = false,
    authSpfFail: boolean = false,
    authDkimFail: boolean = false,
    authDmarcMissing: boolean = false,
    shortUrlFound: boolean = false,
    unknownRedirectHost: boolean = false,
    suspiciousDomain: boolean = false,
    headerInconsistent: boolean = false
  ): DetectionSignals {
    // VT Detection: Check if any malicious or suspicious URLs detected
    const vtMaliciousDetected = urlDetection.maliciousURLs.length > 0
    const vtSuspiciousDetected = urlDetection.suspiciousURLs.length > 0

    return {
      vip_strong_spoof: vipSpoof.detected && vipSpoof.strength === 'strong',
      vip_partial_spoof: vipSpoof.detected && vipSpoof.strength === 'partial',
      vt_malicious: vtMaliciousDetected || vtMalicious,
      url_redirect_fraud: urlRedirectFraud || vtSuspiciousDetected,
      auth_spf_fail: authSpfFail,
      auth_dkim_fail: authDkimFail,
      auth_dmarc_missing: authDmarcMissing,
      payment_fraud_keywords: keywords.critical_keywords_detected.length > 0,
      external_domain: externalDomain,
      short_url: shortUrlFound,
      unknown_redirect_host: unknownRedirectHost,
      suspicious_domain: suspiciousDomain || vtSuspiciousDetected,
      auth_partial_fail: (authSpfFail && !authDkimFail && !authDmarcMissing) ||
        (!authSpfFail && authDkimFail && !authDmarcMissing) ||
        authDmarcMissing,
      high_risk_keywords: keywords.high_keywords_detected.length > 0,
      medium_keywords: keywords.medium_keywords_detected.length > 0,
      header_inconsistent: headerInconsistent,
    }
  }

  /**
   * Step 5: Classify Email Based on Signals
   * Returns CRITICAL, HIGH, MEDIUM, or LOW
   */
  classifyEmail(signals: DetectionSignals): 'critical' | 'high' | 'medium' | 'low' {
    // CRITICAL
    if (signals.vip_strong_spoof) return 'critical'
    if (signals.vt_malicious) return 'critical'
    if (signals.url_redirect_fraud) return 'critical'
    if (signals.auth_spf_fail && signals.auth_dkim_fail && signals.auth_dmarc_missing)
      return 'critical'
    if (signals.payment_fraud_keywords && signals.external_domain) return 'critical'

    // HIGH
    if (signals.vip_partial_spoof) return 'high'
    if (signals.short_url && signals.unknown_redirect_host) return 'high'
    if (signals.suspicious_domain) return 'high'
    if (signals.auth_partial_fail) return 'high'
    if (signals.high_risk_keywords) return 'high'

    // MEDIUM
    if (signals.medium_keywords) return 'medium'
    if (signals.header_inconsistent) return 'medium'
    if (signals.external_domain) return 'medium'

    // LOW
    return 'low'
  }
}

export const riskClassificationService = new RiskClassificationService()
