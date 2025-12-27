import axios from 'axios'
import { prisma } from '../database/prisma'

/**
 * VirusTotal Service
 * Scans URLs using VirusTotal API with caching
 * First checks database cache, then calls VT API if needed
 */

export interface VTAnalysisResult {
  url: string
  analysisId: string
  maliciousCount: number
  suspiciousCount: number
  harmlessCount: number
  undetectedCount: number
  lastAnalysisDate: Date | null
  isMalicious: boolean
  isSuspicious: boolean
  fromCache: boolean
}

export class VirusTotalService {
  private apiKey = process.env.VIRUSTOTAL_API_KEY
  private baseUrl = 'https://www.virustotal.com/api/v3'
  private cacheValidityDays = 7 // Re-check URLs older than 7 days

  /**
   * Scan URL with cache checking
   * 1. Check database first
   * 2. If cached result exists and is fresh (< 7 days), return cached
   * 3. Otherwise, call VT API and update cache
   */
  async scanURLWithCache(url: string): Promise<VTAnalysisResult> {
    try {
      // Normalize URL
      const normalizedUrl = this.normalizeUrl(url)

      // Step 1: Check database cache
      const cachedResult = await prisma.urlVtScan.findUnique({
        where: { url: normalizedUrl },
      })

      if (cachedResult) {
        // Check if cache is still fresh (< 7 days old)
        const cacheAge = Date.now() - cachedResult.vtResultCached.getTime()
        const cacheDaysOld = cacheAge / (1000 * 60 * 60 * 24)

        if (cacheDaysOld < this.cacheValidityDays) {
          console.log(`[VT Cache Hit] URL: ${normalizedUrl}`)
          return {
            url: normalizedUrl,
            analysisId: cachedResult.analysisId || '',
            maliciousCount: cachedResult.maliciousCount,
            suspiciousCount: cachedResult.suspiciousCount,
            harmlessCount: cachedResult.harmlessCount,
            undetectedCount: cachedResult.undetectedCount,
            lastAnalysisDate: cachedResult.lastAnalysisDate,
            isMalicious: cachedResult.isMalicious,
            isSuspicious: cachedResult.isSuspicious,
            fromCache: true,
          }
        } else {
          console.log(`[VT Cache Expired] URL: ${normalizedUrl} (${cacheDaysOld.toFixed(1)} days old)`)
        }
      }

      // Step 2: Call VirusTotal API
      console.log(`[VT API Call] Scanning URL: ${normalizedUrl}`)
      const vtResult = await this.callVirusTotalAPI(normalizedUrl)

      // Step 3: Update/create database cache
      await this.saveToCache(normalizedUrl, vtResult)

      return {
        ...vtResult,
        fromCache: false,
      }
    } catch (err) {
      console.error('Error scanning URL with VT:', err)
      return {
        url,
        analysisId: '',
        maliciousCount: 0,
        suspiciousCount: 0,
        harmlessCount: 0,
        undetectedCount: 0,
        lastAnalysisDate: null,
        isMalicious: false,
        isSuspicious: false,
        fromCache: false,
      }
    }
  }

  /**
   * Call VirusTotal API to scan URL
   */
  private async callVirusTotalAPI(url: string): Promise<Omit<VTAnalysisResult, 'fromCache'>> {
    if (!this.apiKey) {
      console.warn('VIRUSTOTAL_API_KEY not configured')
      return {
        url,
        analysisId: '',
        maliciousCount: 0,
        suspiciousCount: 0,
        harmlessCount: 0,
        undetectedCount: 0,
        lastAnalysisDate: null,
        isMalicious: false,
        isSuspicious: false,
      }
    }

    try {
      // Encode URL for VirusTotal API
      const urlId = Buffer.from(url).toString('base64').replace(/=/g, '')

      // Get file/URL analysis
      const response = await axios.get(`${this.baseUrl}/urls/${urlId}`, {
        headers: {
          'x-apikey': this.apiKey,
        },
        timeout: 10000,
      })

      const attributes = response.data.data.attributes.last_analysis_stats || {}
      const lastAnalysisDate = response.data.data.attributes.last_analysis_date
        ? new Date(response.data.data.attributes.last_analysis_date * 1000)
        : null

      return {
        url,
        analysisId: response.data.data.id || '',
        maliciousCount: attributes.malicious || 0,
        suspiciousCount: attributes.suspicious || 0,
        harmlessCount: attributes.harmless || 0,
        undetectedCount: attributes.undetected || 0,
        lastAnalysisDate,
        isMalicious: (attributes.malicious || 0) > 0,
        isSuspicious: (attributes.suspicious || 0) > 0,
      }
    } catch (err: any) {
      console.error('VirusTotal API error:', err.message)
      // Return safe default if API fails
      return {
        url,
        analysisId: '',
        maliciousCount: 0,
        suspiciousCount: 0,
        harmlessCount: 0,
        undetectedCount: 0,
        lastAnalysisDate: null,
        isMalicious: false,
        isSuspicious: false,
      }
    }
  }

  /**
   * Save/update VT scan result to database cache
   */
  private async saveToCache(
    url: string,
    result: Omit<VTAnalysisResult, 'fromCache'>
  ): Promise<void> {
    try {
      await prisma.urlVtScan.upsert({
        where: { url },
        update: {
          analysisId: result.analysisId,
          maliciousCount: result.maliciousCount,
          suspiciousCount: result.suspiciousCount,
          harmlessCount: result.harmlessCount,
          undetectedCount: result.undetectedCount,
          lastAnalysisDate: result.lastAnalysisDate,
          isMalicious: result.isMalicious,
          isSuspicious: result.isSuspicious,
          vtResultCached: new Date(),
        },
        create: {
          url,
          analysisId: result.analysisId,
          maliciousCount: result.maliciousCount,
          suspiciousCount: result.suspiciousCount,
          harmlessCount: result.harmlessCount,
          undetectedCount: result.undetectedCount,
          lastAnalysisDate: result.lastAnalysisDate,
          isMalicious: result.isMalicious,
          isSuspicious: result.isSuspicious,
        },
      })
      console.log(`[VT Cached] URL: ${url}`)
    } catch (err) {
      console.error('Error saving to VT cache:', err)
    }
  }

  /**
   * Normalize URL for consistent caching
   */
  private normalizeUrl(url: string): string {
    try {
      const urlObj = new URL(url.startsWith('http') ? url : `http://${url}`)
      return urlObj.toString().toLowerCase()
    } catch {
      return url.toLowerCase()
    }
  }

  /**
   * Extract URLs from email text (basic regex)
   */
  extractURLsFromEmail(emailText: string): string[] {
    const urlPattern =
      /https?:\/\/(?:www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b(?:[-a-zA-Z0-9()@:%_\+.~#?&\/=]*)/gi
    const urls = emailText.match(urlPattern) || []
    return [...new Set(urls)] // Remove duplicates
  }

  /**
   * Scan all URLs in email text and return results
   */
  async scanEmailURLs(emailText: string): Promise<VTAnalysisResult[]> {
    const urls = this.extractURLsFromEmail(emailText)
    const results: VTAnalysisResult[] = []

    for (const url of urls) {
      const result = await this.scanURLWithCache(url)
      results.push(result)
    }

    return results
  }

  /**
   * Get VT scan statistics
   */
  async getVTCacheStats(): Promise<{
    totalCachedURLs: number
    maliciousURLs: number
    suspiciousURLs: number
    lastCachedURL: string | null
  }> {
    const stats = await prisma.urlVtScan.aggregate({
      _count: true,
      where: {
        isMalicious: true,
      },
    })

    const suspiciousCount = await prisma.urlVtScan.count({
      where: {
        isSuspicious: true,
        isMalicious: false,
      },
    })

    const lastRecord = await prisma.urlVtScan.findFirst({
      orderBy: { vtResultCached: 'desc' },
      select: { url: true },
    })

    return {
      totalCachedURLs: await prisma.urlVtScan.count(),
      maliciousURLs: stats._count,
      suspiciousURLs: suspiciousCount,
      lastCachedURL: lastRecord?.url || null,
    }
  }
}

export const virusTotalService = new VirusTotalService()
