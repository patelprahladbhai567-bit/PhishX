import { Router } from 'express'
import { virusTotalService } from '../../services/virus-total.service'
import { requireAuth } from '../../middlewares/auth'

const router = Router()

/**
 * GET /api/vt/stats
 * Get VirusTotal cache statistics
 */
router.get('/stats', requireAuth, async (req, res) => {
  try {
    const stats = await virusTotalService.getVTCacheStats()
    res.json({
      success: true,
      data: stats,
    })
  } catch (err) {
    console.error('Error getting VT stats:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to get VT cache statistics',
    })
  }
})

/**
 * POST /api/vt/scan-url
 * Manually scan a URL
 */
router.post('/scan-url', requireAuth, async (req, res) => {
  try {
    const { url } = req.body

    if (!url) {
      return res.status(400).json({
        success: false,
        error: 'URL is required',
      })
    }

    const result = await virusTotalService.scanURLWithCache(url)

    res.json({
      success: true,
      data: result,
    })
  } catch (err) {
    console.error('Error scanning URL:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to scan URL',
    })
  }
})

/**
 * POST /api/vt/scan-text
 * Scan all URLs in email text
 */
router.post('/scan-text', requireAuth, async (req, res) => {
  try {
    const { emailText } = req.body

    if (!emailText) {
      return res.status(400).json({
        success: false,
        error: 'Email text is required',
      })
    }

    const results = await virusTotalService.scanEmailURLs(emailText)

    res.json({
      success: true,
      data: {
        totalURLs: results.length,
        maliciousURLs: results.filter((r) => r.isMalicious),
        suspiciousURLs: results.filter((r) => r.isSuspicious && !r.isMalicious),
        cleanURLs: results.filter((r) => !r.isMalicious && !r.isSuspicious),
        allResults: results,
      },
    })
  } catch (err) {
    console.error('Error scanning email URLs:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to scan email URLs',
    })
  }
})

export default router
