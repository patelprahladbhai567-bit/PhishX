import { Router, Response } from '../../types/express'
import { prisma } from '../../database/prisma'
import { AuthenticatedRequest } from '../../types/express'

const router = Router()

/**
 * SUPER ADMIN ROUTES - Manage keywords for organizations
 */

/**
 * GET /api/admin/keywords
 * Get all keywords for an organization
 */
router.get('/keywords', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { orgId } = req.query

    if (!orgId || typeof orgId !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Organization ID is required',
      })
    }

    const keywords = await prisma.riskKeyword.findMany({
      where: { orgId },
      orderBy: [{ level: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        keyword: true,
        level: true,
        wordCount: true,
        isActive: true,
        createdAt: true,
      },
    })

    res.json({
      success: true,
      data: keywords,
    })
  } catch (err) {
    console.error('Error fetching keywords:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch keywords',
    })
  }
})

/**
 * POST /api/admin/keywords
 * Create a new keyword
 */
router.post('/keywords', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { orgId, keyword, level } = req.body

    if (!orgId || !keyword || !level) {
      return res.status(400).json({
        success: false,
        error: 'Organization ID, keyword, and level are required',
      })
    }

    if (!['critical', 'high', 'medium'].includes(level)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid level. Must be critical, high, or medium',
      })
    }

    // Check if keyword already exists
    const existing = await prisma.riskKeyword.findUnique({
      where: { orgId_keyword: { orgId, keyword: keyword.toLowerCase() } },
    })

    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'Keyword already exists for this organization',
      })
    }

    const wordCount = keyword.trim().split(/\s+/).length

    const newKeyword = await prisma.riskKeyword.create({
      data: {
        orgId,
        keyword: keyword.toLowerCase(),
        level,
        wordCount,
        createdBy: req.user?.userId,
      },
      select: {
        id: true,
        keyword: true,
        level: true,
        wordCount: true,
        isActive: true,
        createdAt: true,
      },
    })

    res.status(201).json({
      success: true,
      data: newKeyword,
    })
  } catch (err) {
    console.error('Error creating keyword:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to create keyword',
    })
  }
})

/**
 * PUT /api/admin/keywords/:id
 * Update a keyword
 */
router.put('/keywords/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params
    const { keyword, level, isActive } = req.body

    const existing = await prisma.riskKeyword.findUnique({
      where: { id },
    })

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Keyword not found',
      })
    }

    const wordCount = keyword ? keyword.trim().split(/\s+/).length : existing.wordCount

    const updated = await prisma.riskKeyword.update({
      where: { id },
      data: {
        ...(keyword && { keyword: keyword.toLowerCase() }),
        ...(level && { level }),
        ...(typeof isActive === 'boolean' && { isActive }),
        ...(keyword && { wordCount }),
      },
      select: {
        id: true,
        keyword: true,
        level: true,
        wordCount: true,
        isActive: true,
        updatedAt: true,
      },
    })

    res.json({
      success: true,
      data: updated,
    })
  } catch (err) {
    console.error('Error updating keyword:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to update keyword',
    })
  }
})

/**
 * DELETE /api/admin/keywords/:id
 * Delete a keyword
 */
router.delete('/keywords/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params

    const keyword = await prisma.riskKeyword.findUnique({
      where: { id },
    })

    if (!keyword) {
      return res.status(404).json({
        success: false,
        error: 'Keyword not found',
      })
    }

    await prisma.riskKeyword.delete({
      where: { id },
    })

    res.json({
      success: true,
      message: 'Keyword deleted successfully',
    })
  } catch (err) {
    console.error('Error deleting keyword:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to delete keyword',
    })
  }
})

/**
 * GET /api/admin/keywords/stats/:orgId
 * Get keyword statistics for an organization
 */
router.get('/keywords/stats/:orgId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { orgId } = req.params

    const critical = await prisma.riskKeyword.count({
      where: { orgId, level: 'critical', isActive: true },
    })

    const high = await prisma.riskKeyword.count({
      where: { orgId, level: 'high', isActive: true },
    })

    const medium = await prisma.riskKeyword.count({
      where: { orgId, level: 'medium', isActive: true },
    })

    res.json({
      success: true,
      data: {
        critical,
        high,
        medium,
        total: critical + high + medium,
      },
    })
  } catch (err) {
    console.error('Error fetching keyword stats:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch keyword statistics',
    })
  }
})

export default router
