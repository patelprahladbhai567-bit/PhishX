import { Response } from '../../types/express'
import { prisma } from '../../database/prisma'
import { AuthenticatedRequest } from '../../types/express'

/**
 * Organization Analytics Controller
 * Provides comprehensive employee detection reports and statistics
 */

export class AnalyticsController {
  /**
   * GET /admin/analytics/organization
   * Get organization-wide employee detection statistics
   */
  static async getOrganizationAnalytics(req: AuthenticatedRequest, res: Response) {
    try {
      const user = req.user!
      
      // Check if user has organization context
      if (!user.orgId) {
        return res.status(403).json({ error: 'Organization context required' })
      }

      // Get all users in organization
      const users = await prisma.user.findMany({
        where: { orgId: user.orgId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },
      })

      // Get all scans for org users
      const scans = await prisma.emailScan.findMany({
        where: {
          userId: {
            in: users.map((u: any) => u.id),
          },
        },
        select: {
          id: true,
          userId: true,
          riskLevel: true,
          createdAt: true,
          status: true,
        },
      })

      // Calculate statistics
      const totalUsers = users.length
      const totalScans = scans.length
      const activeUsers = users.filter((u: any) => u.role !== 'ADMIN').length
      const adminCount = users.filter((u: any) => u.role === 'ADMIN').length

      // Risk distribution
      const riskDistribution = {
        LOW: scans.filter((s: any) => s.riskLevel === 'LOW').length,
        MEDIUM: scans.filter((s: any) => s.riskLevel === 'MEDIUM').length,
        HIGH: scans.filter((s: any) => s.riskLevel === 'HIGH').length,
        CRITICAL: scans.filter((s: any) => s.riskLevel === 'CRITICAL').length,
      }

      // Status distribution
      const statusDistribution = {
        PENDING: scans.filter((s: any) => s.status === 'PENDING').length,
        PROCESSING: scans.filter((s: any) => s.status === 'PROCESSING').length,
        COMPLETED: scans.filter((s: any) => s.status === 'COMPLETED').length,
        FAILED: scans.filter((s: any) => s.status === 'FAILED').length,
      }

      // Average risk score (no longer tracked as riskScore was removed)
      const avgRiskScore = 0

      // Scans by user
      const scansByUser = users.map((u: any) => {
        const userScans = scans.filter((s: any) => s.userId === u.id)
        const userHighRiskScans = userScans.filter((s: any) => s.riskLevel === 'HIGH' || s.riskLevel === 'CRITICAL')
        return {
          userId: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          totalScans: userScans.length,
          highRiskScans: userHighRiskScans.length,
          avgRiskScore: 0, // No longer tracked (riskScore field removed)
        }
      }).sort((a: any, b: any) => b.highRiskScans - a.highRiskScans)

      return res.status(200).json({
        success: true,
        data: {
          summary: {
            totalUsers,
            activeUsers,
            adminCount,
            totalScans,
            avgRiskScore,
          },
          riskDistribution,
          statusDistribution,
          scansByUser,
          generatedAt: new Date(),
        },
      })
    } catch (error: any) {
      console.error('Analytics error:', error)
      return res.status(500).json({
        error: error.message || 'Failed to get analytics',
      })
    }
  }

  /**
   * GET /admin/analytics/user/:userId
   * Get individual employee scan report
   */
  static async getUserAnalytics(req: AuthenticatedRequest, res: Response) {
    try {
      const user = req.user!
      const { userId } = req.params

      // Verify user belongs to same org
      const targetUser = await prisma.user.findUnique({
        where: { id: userId },
      })

      if (!targetUser || targetUser.orgId !== user.orgId) {
        return res.status(404).json({
          error: 'User not found',
        })
      }

      // Get all scans for this user
      const scans = await prisma.emailScan.findMany({
        where: { userId },
        select: {
          id: true,
          from: true,
          subject: true,
          riskLevel: true,
          vipSpoofRisk: true,
          createdAt: true,
          status: true,
        },
        orderBy: { createdAt: 'desc' },
      })

      // Calculate statistics
      const totalScans = scans.length
      const riskDistribution = {
        LOW: scans.filter((s: any) => s.riskLevel === 'LOW').length,
        MEDIUM: scans.filter((s: any) => s.riskLevel === 'MEDIUM').length,
        HIGH: scans.filter((s: any) => s.riskLevel === 'HIGH').length,
        CRITICAL: scans.filter((s: any) => s.riskLevel === 'CRITICAL').length,
      }

      const highRiskCount = riskDistribution.HIGH + riskDistribution.CRITICAL
      const avgRiskScore = 0 // No longer tracked (riskScore field removed)

      // Detection trends (last 30 days)
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
      const recentScans = scans.filter((s: any) => new Date(s.createdAt) >= thirtyDaysAgo)

      // Group by date
      const trendsByDate: any = {}
      recentScans.forEach((s: any) => {
        const date = new Date(s.createdAt).toISOString().split('T')[0]
        if (!trendsByDate[date]) {
          trendsByDate[date] = { total: 0, highRisk: 0 }
        }
        trendsByDate[date].total++
        if (s.riskLevel === 'HIGH' || s.riskLevel === 'CRITICAL') {
          trendsByDate[date].highRisk++
        }
      })

      return res.status(200).json({
        success: true,
        data: {
          user: {
            id: targetUser.id,
            name: targetUser.name,
            email: targetUser.email,
            role: targetUser.role,
          },
          summary: {
            totalScans,
            highRiskScans: highRiskCount,
            avgRiskScore,
            riskDistribution,
          },
          recentScans: scans.slice(0, 10),
          trends: trendsByDate,
          generatedAt: new Date(),
        },
      })
    } catch (error: any) {
      console.error('User analytics error:', error)
      return res.status(500).json({
        error: error.message || 'Failed to get user analytics',
      })
    }
  }

  /**
   * GET /admin/analytics/detection-trends
   * Get detection trends for the organization
   */
  static async getDetectionTrends(req: AuthenticatedRequest, res: Response) {
    try {
      const user = req.user!
      const { days = 30 } = req.query

      if (!user.orgId) {
        return res.status(400).json({ error: 'Organization context required' })
      }

      const startDate = new Date()
      startDate.setDate(startDate.getDate() - Number(days))

      const scans = await prisma.emailScan.findMany({
        where: {
          orgId: user.orgId,
          createdAt: {
            gte: startDate,
          },
        },
        select: {
          riskLevel: true,
          createdAt: true,
        },
      })

      // Group by date
      const trendsByDate: any = {}
      scans.forEach((s: any) => {
        const date = new Date(s.createdAt).toISOString().split('T')[0]
        if (!trendsByDate[date]) {
          trendsByDate[date] = {
            total: 0,
            low: 0,
            medium: 0,
            high: 0,
            critical: 0,
            avgRiskScore: 0,
          }
        }
        trendsByDate[date].total++
        if (s.riskLevel === 'LOW') trendsByDate[date].low++
        if (s.riskLevel === 'MEDIUM') trendsByDate[date].medium++
        if (s.riskLevel === 'HIGH') trendsByDate[date].high++
        if (s.riskLevel === 'CRITICAL') trendsByDate[date].critical++
        // avgRiskScore no longer tracked (riskScore field removed)
      })

      // Calculate averages
      Object.keys(trendsByDate).forEach(date => {
        trendsByDate[date].avgRiskScore = 0
      })

      // Sort by date
      const sortedTrends = Object.entries(trendsByDate)
        .sort(([a]: any, [b]: any) => a.localeCompare(b))
        .reduce((acc: any, [date, data]: any) => {
          acc[date] = data
          return acc
        }, {} as any)

      return res.status(200).json({
        success: true,
        data: {
          trends: sortedTrends,
          summary: {
            totalScans: scans.length,
            avgRiskScore: (scans.reduce((sum: number, s: any) => sum + (s.riskScore || 0), 0) / scans.length).toFixed(2),
            period: `Last ${days} days`,
          },
          generatedAt: new Date(),
        },
      })
    } catch (error: any) {
      console.error('Trends error:', error)
      return res.status(500).json({
        error: error.message || 'Failed to get detection trends',
      })
    }
  }

  /**
   * GET /admin/analytics/top-threats
   * Get most common phishing indicators/patterns detected
   */
  static async getTopThreats(req: AuthenticatedRequest, res: Response) {
    try {
      const user = req.user!
      const { limit = 10 } = req.query

      // Get all users in org
      const users = await prisma.user.findMany({
        where: { orgId: user.orgId },
        select: { id: true },
      })

      const userIds = users.map((u: any) => u.id)

      // Get high-risk scans
      const highRiskScans = await prisma.emailScan.findMany({
        where: {
          userId: { in: userIds },
          riskLevel: { in: ['HIGH', 'CRITICAL'] },
        },
        select: {
          vipSpoofRisk: true,
          riskLevel: true,
          subject: true,
        },
      })

      // Extract threats
      const threats: any = {}

      highRiskScans.forEach((scan: any) => {
        // Keywords (removed from DB - count vip spoof instead)
        // if (scan.keywords && Array.isArray(scan.keywords)) {
        //   ;(scan.keywords as any[]).forEach(kw => {
        //     const keyword = kw.keyword || kw
        //     threats[keyword] = (threats[keyword] || 0) + 1
        //   })
        // }

        // Custom rule matches (removed from DB)
        // if (scan.customRuleMatches && Array.isArray(scan.customRuleMatches)) {
        //   ;(scan.customRuleMatches as any[]).forEach(rule => {
        //     const ruleName = rule.ruleName || rule.rule
        //     threats[ruleName] = (threats[ruleName] || 0) + 1
        //   })
        // }

        // VIP Spoof
        if (scan.vipSpoofRisk) {
          threats['VIP Spoofing'] = (threats['VIP Spoofing'] || 0) + 1
        }
      })

      const topThreats = Object.entries(threats)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => (b.count as number) - (a.count as number))
        .slice(0, Number(limit))

      return res.status(200).json({
        success: true,
        data: {
          topThreats,
          totalHighRiskScans: highRiskScans.length,
          generatedAt: new Date(),
        },
      })
    } catch (error: any) {
      console.error('Top threats error:', error)
      return res.status(500).json({
        error: error.message || 'Failed to get top threats',
      })
    }
  }

  /**
   * GET /admin/analytics/top-users-by-risk
   * Get top 20 users receiving the most malicious/high-risk emails
   */
  static async getTopUsersByRisk(req: AuthenticatedRequest, res: Response) {
    try {
      const user = req.user!

      // Check if user has organization context
      if (!user.orgId) {
        console.log('❌ NO ORG ID in request')
        return res.status(403).json({ error: 'Organization context required' })
      }

      console.log('\n===== 🔍 getTopUsersByRisk CALLED =====')
      console.log('Org ID:', user.orgId)
        console.log('User ID:', user.userId)
      const users = await prisma.user.findMany({
        where: { orgId: user.orgId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      })

      console.log('👥 Found users in org:', users.length)

      // Get all scans for org users (ALL risk levels)
      const maliciousScans = await prisma.emailScan.findMany({
        where: {
          userId: {
            in: users.map((u) => u.id),
          },
        },
        select: {
          id: true,
          userId: true,
          riskLevel: true,
          from: true,
          subject: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      })

      console.log('📧 Found malicious scans:', maliciousScans.length)
      if (maliciousScans.length > 0) {
        console.log('📋 Sample scans:', maliciousScans.slice(0, 3))
      }

      // Group by user and count
      const userRiskMap = new Map<
        string,
        {
          userId: string
          name: string
          email: string
          role: string
          totalMalicious: number
          critical: number
          high: number
          medium: number
          low: number
          latestRiskAt: Date
          recentEmails: Array<{
            id: string
            from: string
            subject: string
            riskLevel: string
            createdAt: Date
          }>
        }
      >()

      for (const scan of maliciousScans) {
        const targetUser = users.find((u) => u.id === scan.userId)
        if (!targetUser) continue

        if (!userRiskMap.has(scan.userId)) {
          userRiskMap.set(scan.userId, {
            userId: scan.userId,
            name: targetUser.name || 'Unknown',
            email: targetUser.email,
            role: targetUser.role,
            totalMalicious: 0,
            critical: 0,
            high: 0,
            medium: 0,
            low: 0,
            latestRiskAt: scan.createdAt,
            recentEmails: [],
          })
        }

        const userData = userRiskMap.get(scan.userId)!
        userData.totalMalicious += 1
        if (scan.riskLevel === 'CRITICAL') userData.critical += 1
        if (scan.riskLevel === 'HIGH') userData.high += 1
        if (scan.riskLevel === 'MEDIUM') userData.medium += 1
        if (scan.riskLevel === 'LOW') userData.low += 1
        userData.latestRiskAt = new Date(
          Math.max(userData.latestRiskAt.getTime(), scan.createdAt.getTime())
        )

        // Keep track of recent emails (last 5)
        if (userData.recentEmails.length < 5) {
          userData.recentEmails.push({
            id: scan.id,
            from: scan.from,
            subject: scan.subject,
            riskLevel: scan.riskLevel || 'UNKNOWN',
            createdAt: scan.createdAt,
          })
        }
      }

      // Convert to array and sort by total malicious count
      const allUsersSorted = Array.from(userRiskMap.values())
        .sort((a, b) => b.totalMalicious - a.totalMalicious)

      const topUsers = allUsersSorted.slice(0, 20) // Top 20 only

      console.log('✅ Returning response:')
      console.log('   Total malicious scans:', maliciousScans.length)
      console.log('   All users found:', allUsersSorted.length)
      console.log('   Top users returned:', topUsers.length)
      if (topUsers.length > 0) {
        console.log('   First user:', topUsers[0].name, '- Critical:', topUsers[0].critical, 'High:', topUsers[0].high)
      }

      return res.status(200).json({
        success: true,
        data: {
          totalMaliciousEmails: maliciousScans.length,
          topUsersCount: topUsers.length,
          allUsersCount: allUsersSorted.length,
          topUsers: topUsers.map((u) => ({
            userId: u.userId,
            name: u.name,
            email: u.email,
            role: u.role,
            totalMalicious: u.totalMalicious,
            critical: u.critical,
            high: u.high,
            medium: u.medium,
            low: u.low,
            latestRiskAt: u.latestRiskAt,
            recentEmails: u.recentEmails,
          })),
          allUsers: allUsersSorted.map((u) => ({
            userId: u.userId,
            name: u.name,
            email: u.email,
            role: u.role,
            totalMalicious: u.totalMalicious,
            critical: u.critical,
            high: u.high,
            medium: u.medium,
            low: u.low,
          })),
          generatedAt: new Date(),
        },
      })
    } catch (error: any) {
      console.error('Top users by risk error:', error)
      return res.status(500).json({
        error: error.message || 'Failed to get top users by risk',
      })
    }
  }
}

export const analyticsController = new AnalyticsController()
