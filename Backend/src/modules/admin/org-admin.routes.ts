import { Router, Response } from '../../types/express'
import { AuthenticatedRequest } from '../../types/express'
import { prisma } from '../../database/prisma'
import { requireAuth } from '../../middlewares/auth'

const router = Router()

// Apply authentication middleware to all org-admin routes
router.use(requireAuth)

/**
 * ORG ADMIN ROUTES - Manage executives and employees
 */

/**
 * GET /api/org-admin/executives
 * Get all high-profile executives for the organization
 */
router.get('/executives', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const executives = await prisma.highProfileExecutive.findMany({
      where: { orgId: req.user.orgId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        title: true,
        matchThreshold: true,
        isActive: true,
        createdAt: true,
      },
    })

    res.json({
      success: true,
      data: executives,
    })
  } catch (err) {
    console.error('Error fetching executives:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch executives',
    })
  }
})

/**
 * POST /api/org-admin/executives
 * Create a new high-profile executive
 */
router.post('/executives', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const { name, email, title, matchThreshold = 80 } = req.body

    if (!name || !title) {
      return res.status(400).json({
        success: false,
        error: 'Name and title are required',
      })
    }

    if (matchThreshold < 0 || matchThreshold > 100) {
      return res.status(400).json({
        success: false,
        error: 'Match threshold must be between 0 and 100',
      })
    }

    // Check if executive with same email already exists
    if (email) {
      const existing = await prisma.highProfileExecutive.findUnique({
        where: {
          orgId_email: { orgId: req.user.orgId, email: email.toLowerCase() },
        },
      })

      if (existing) {
        return res.status(409).json({
          success: false,
          error: 'Executive with this email already exists',
        })
      }
    }

    const executive = await prisma.highProfileExecutive.create({
      data: {
        orgId: req.user.orgId,
        name,
        email: email?.toLowerCase(),
        title,
        matchThreshold,
        createdBy: req.user.userId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        title: true,
        matchThreshold: true,
        isActive: true,
        createdAt: true,
      },
    })

    res.status(201).json({
      success: true,
      data: executive,
    })
  } catch (err) {
    console.error('Error creating executive:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to create executive',
    })
  }
})

/**
 * PUT /api/org-admin/executives/:id
 * Update a high-profile executive
 */
router.put('/executives/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const { id } = req.params
    const { name, email, title, matchThreshold, isActive } = req.body

    const executive = await prisma.highProfileExecutive.findUnique({
      where: { id },
    })

    if (!executive || executive.orgId !== req.user.orgId) {
      return res.status(404).json({
        success: false,
        error: 'Executive not found',
      })
    }

    const updated = await prisma.highProfileExecutive.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(email && { email: email.toLowerCase() }),
        ...(title && { title }),
        ...(typeof matchThreshold === 'number' && { matchThreshold }),
        ...(typeof isActive === 'boolean' && { isActive }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        title: true,
        matchThreshold: true,
        isActive: true,
        updatedAt: true,
      },
    })

    res.json({
      success: true,
      data: updated,
    })
  } catch (err) {
    console.error('Error updating executive:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to update executive',
    })
  }
})

/**
 * DELETE /api/org-admin/executives/:id
 * Delete a high-profile executive
 */
router.delete('/executives/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const { id } = req.params

    const executive = await prisma.highProfileExecutive.findUnique({
      where: { id },
    })

    if (!executive || executive.orgId !== req.user.orgId) {
      return res.status(404).json({
        success: false,
        error: 'Executive not found',
      })
    }

    await prisma.highProfileExecutive.delete({
      where: { id },
    })

    res.json({
      success: true,
      message: 'Executive deleted successfully',
    })
  } catch (err) {
    console.error('Error deleting executive:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to delete executive',
    })
  }
})

/**
 * GET /api/org-admin/org-members
 * Get all organization members (team members) who are not yet added as employees
 */
router.get('/org-members', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    // Get all org members (users) except super admins
    const orgMembers = await prisma.user.findMany({
      where: {
        orgId: req.user.orgId,
        role: { not: 'SUPER_ADMIN' }, // Include ADMIN and regular users, exclude SUPER_ADMIN
      },
      select: {
        id: true,
        email: true,
        name: true,
      },
      orderBy: { createdAt: 'asc' },
    })

    // Get already added employees
    const addedEmployees = await prisma.employee.findMany({
      where: { orgId: req.user.orgId },
      select: { email: true },
    })

    const addedEmails = new Set(addedEmployees.map((e: any) => e.email.toLowerCase()))

    // Filter out already added employees
    const availableMembers = orgMembers.filter(
      (member: any) => !addedEmails.has(member.email.toLowerCase())
    )

    res.json({
      success: true,
      data: availableMembers,
    })
  } catch (err) {
    console.error('Error fetching org members:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch organization members',
    })
  }
})

/**
 * GET /api/org-admin/employees
 * Get all employees for the organization
 */
router.get('/employees', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const employees = await prisma.employee.findMany({
      where: { orgId: req.user.orgId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        isActive: true,
        createdAt: true,
      },
    })

    res.json({
      success: true,
      data: employees,
    })
  } catch (err) {
    console.error('Error fetching employees:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch employees',
    })
  }
})

/**
 * POST /api/org-admin/employees
 * Create a new employee
 */
router.post('/employees', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const { email, name } = req.body

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email is required',
      })
    }

    // Check if employee already exists
    const existing = await prisma.employee.findUnique({
      where: {
        orgId_email: { orgId: req.user.orgId, email: email.toLowerCase() },
      },
    })

    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'Employee with this email already exists',
      })
    }

    const employee = await prisma.employee.create({
      data: {
        orgId: req.user.orgId,
        email: email.toLowerCase(),
        name,
      },
      select: {
        id: true,
        email: true,
        name: true,
        isActive: true,
        createdAt: true,
      },
    })

    res.status(201).json({
      success: true,
      data: employee,
    })
  } catch (err) {
    console.error('Error creating employee:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to create employee',
    })
  }
})

/**
 * PUT /api/org-admin/employees/:id
 * Update an employee
 */
router.put('/employees/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const { id } = req.params
    const { name, isActive } = req.body

    const employee = await prisma.employee.findUnique({
      where: { id },
    })

    if (!employee || employee.orgId !== req.user.orgId) {
      return res.status(404).json({
        success: false,
        error: 'Employee not found',
      })
    }

    const updated = await prisma.employee.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(typeof isActive === 'boolean' && { isActive }),
      },
      select: {
        id: true,
        email: true,
        name: true,
        isActive: true,
        updatedAt: true,
      },
    })

    res.json({
      success: true,
      data: updated,
    })
  } catch (err) {
    console.error('Error updating employee:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to update employee',
    })
  }
})

/**
 * DELETE /api/org-admin/employees/:id
 * Delete an employee
 */
router.delete('/employees/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const { id } = req.params

    const employee = await prisma.employee.findUnique({
      where: { id },
    })

    if (!employee || employee.orgId !== req.user.orgId) {
      return res.status(404).json({
        success: false,
        error: 'Employee not found',
      })
    }

    await prisma.employee.delete({
      where: { id },
    })

    res.json({
      success: true,
      message: 'Employee deleted successfully',
    })
  } catch (err) {
    console.error('Error deleting employee:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to delete employee',
    })
  }
})

/**
 * GET /api/org-admin/employees/stats
 * Get employee statistics
 */
router.get('/employees/stats', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const total = await prisma.employee.count({
      where: { orgId: req.user.orgId },
    })

    const active = await prisma.employee.count({
      where: { orgId: req.user.orgId, isActive: true },
    })

    const inactive = total - active

    res.json({
      success: true,
      data: {
        total,
        active,
        inactive,
      },
    })
  } catch (err) {
    console.error('Error fetching employee stats:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch employee statistics',
    })
  }
})

/**
 * ORG FRAUD DOMAINS - Manage organization fraud domain blacklist
 */

/**
 * GET /api/org-fraud-domains
 * Get all fraud domains for the organization
 */
router.get('/fraud-domains', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const fraudDomains = await prisma.orgFraudDomain.findMany({
      where: { orgId: req.user.orgId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        domain: true,
        source: true,
        severity: true,
        isActive: true,
        createdAt: true,
      },
    })

    res.json({
      success: true,
      data: fraudDomains,
    })
  } catch (err) {
    console.error('Error fetching fraud domains:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch fraud domains',
    })
  }
})

/**
 * POST /api/org-fraud-domains
 * Create a new fraud domain
 */
router.post('/fraud-domains', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const { domain, severity = 'HIGH', source = 'MANUAL' } = req.body

    if (!domain || !domain.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Domain is required',
      })
    }

    const domainLower = domain.trim().toLowerCase()

    // Check if domain already exists for this organization
    const existing = await prisma.orgFraudDomain.findUnique({
      where: {
        orgId_domain: { orgId: req.user.orgId, domain: domainLower },
      },
    })

    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'This domain is already in the fraud list',
      })
    }

    const fraudDomain = await prisma.orgFraudDomain.create({
      data: {
        orgId: req.user.orgId,
        domain: domainLower,
        source,
        severity,
        isActive: true,
      },
      select: {
        id: true,
        domain: true,
        source: true,
        severity: true,
        isActive: true,
        createdAt: true,
      },
    })

    res.status(201).json({
      success: true,
      data: fraudDomain,
    })
  } catch (err) {
    console.error('Error creating fraud domain:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to create fraud domain',
    })
  }
})

/**
 * DELETE /api/org-fraud-domains/:id
 * Delete a fraud domain
 */
router.delete('/fraud-domains/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user?.orgId) {
      return res.status(401).json({
        success: false,
        error: 'Organization not found',
      })
    }

    const { id } = req.params

    // Verify ownership
    const fraudDomain = await prisma.orgFraudDomain.findUnique({
      where: { id },
    })

    if (!fraudDomain) {
      return res.status(404).json({
        success: false,
        error: 'Fraud domain not found',
      })
    }

    if (fraudDomain.orgId !== req.user.orgId) {
      return res.status(403).json({
        success: false,
        error: 'Unauthorized',
      })
    }

    await prisma.orgFraudDomain.delete({
      where: { id },
    })

    res.json({
      success: true,
      message: 'Fraud domain deleted successfully',
    })
  } catch (err) {
    console.error('Error deleting fraud domain:', err)
    res.status(500).json({
      success: false,
      error: 'Failed to delete fraud domain',
    })
  }
})

export default router
