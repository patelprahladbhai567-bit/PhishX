import express from 'express'
import { AdminController } from './admin.controller'
import { AnalyticsController } from './analytics.controller'
import { requireAuth } from '../../middlewares/auth'

const router = express.Router()

// Middleware: All admin routes require authentication and SUPER_ADMIN role
const requireSuperAdmin = (req: any, res: any, next: any) => {
  if (!req.user || req.user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({
      error: 'Access denied. Super Admin role required.'
    })
  }
  next()
}

// Middleware: Organization Admin or Super Admin only
const requireOrgAdmin = (req: any, res: any, next: any) => {
  if (!req.user || (req.user.role !== 'ADMIN' && req.user.role !== 'SUPER_ADMIN')) {
    return res.status(403).json({
      error: 'Access denied. Admin role required.'
    })
  }
  next()
}

/**
 * @swagger
 * /admin/login:
 *   post:
 *     tags:
 *       - Admin
 *     summary: Admin login
 *     description: Authenticate as admin with email and password
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 token: { type: string }
 *                 user: { type: object }
 *       401:
 *         description: Invalid credentials
 */
router.post('/login', AdminController.login)

// Apply authentication to all other admin routes
router.use(requireAuth)

/**
 * @swagger
 * /admin/organizations/{orgId}/scans:
 *   get:
 *     tags:
 *       - Admin
 *     summary: Get organization scanned emails
 *     description: Retrieve all scanned emails for a specific organization (only shows own organization results)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: limit
 *         schema:
 *           type: number
 *           default: 100
 *       - in: query
 *         name: offset
 *         schema:
 *           type: number
 *           default: 0
 *     responses:
 *       200:
 *         description: Scanned emails retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     scans: { type: array }
 *                     total: { type: number }
 *                     limit: { type: number }
 *                     offset: { type: number }
 */
router.get('/organizations/:orgId/scans', AdminController.getOrgScans)

/**
 * @swagger
 * /admin/custom-rules:
 *   post:
 *     tags:
 *       - Admin
 *     summary: Create custom detection rule
 *     description: Create a custom rule for executive spoofing or keyword detection. Only accessible to organization admins and super admins.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               orgId: { type: string }
 *               name: { type: string, example: "CEO Spoofing Alert" }
 *               type: { type: string, enum: ['KEYWORD', 'REGEX', 'DOMAIN', 'EXECUTIVE_SPOOF'] }
 *               pattern: { type: string, example: "ceo|chief executive" }
 *               severity: { type: string, enum: ['LOW', 'MEDIUM', 'HIGH'] }
 *               description: { type: string }
 *     responses:
 *       201:
 *         description: Rule created successfully
 *       403:
 *         description: Admin role required
 */
router.post('/custom-rules', requireAuth, requireOrgAdmin, AdminController.createCustomRule)

/**
 * @swagger
 * /admin/organizations/{orgId}/custom-rules:
 *   get:
 *     tags:
 *       - Admin
 *     summary: Get organization custom rules
 *     description: Fetch all custom detection rules for an organization. Only accessible to organization admins and super admins.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Custom rules retrieved successfully
 *       403:
 *         description: Admin role required
 */
router.get('/organizations/:orgId/custom-rules', requireAuth, requireOrgAdmin, AdminController.getCustomRules)

/**
 * @swagger
 * /admin/custom-rules/{ruleId}:
 *   put:
 *     tags:
 *       - Admin
 *     summary: Update custom rule
 *     description: Update an existing custom detection rule. Only accessible to organization admins and super admins.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: ruleId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               pattern: { type: string }
 *               severity: { type: string }
 *               isActive: { type: boolean }
 *     responses:
 *       200:
 *         description: Rule updated successfully
 *       403:
 *         description: Admin role required
 *   delete:
 *     tags:
 *       - Admin
 *     summary: Delete custom rule
 *     description: Delete a custom detection rule. Only accessible to organization admins and super admins.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: ruleId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Rule deleted successfully
 *       403:
 *         description: Admin role required
 */
router.put('/custom-rules/:ruleId', requireAuth, requireOrgAdmin, AdminController.updateCustomRule)
router.delete('/custom-rules/:ruleId', requireAuth, requireOrgAdmin, AdminController.deleteCustomRule)

/**
 * @swagger
 * /admin/organizations/{orgId}/org-settings:
 *   get:
 *     tags:
 *       - Organization
 *     summary: Get organization settings
 *     description: Retrieve organization logo and details
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Organization settings
 */
router.get('/organizations/:orgId/org-settings', requireAuth, requireOrgAdmin, AdminController.getOrgSettings)

/**
 * @swagger
 * /admin/organizations/{orgId}/org-settings:
 *   post:
 *     tags:
 *       - Organization
 *     summary: Save organization settings
 *     description: Update organization logo and details
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               domain: { type: string }
 *               description: { type: string }
 *               logo: { type: string }
 *     responses:
 *       200:
 *         description: Settings saved
 */
router.post('/organizations/:orgId/org-settings', requireAuth, requireOrgAdmin, AdminController.saveOrgSettings)

// DEBUG: Check organization data
router.get('/debug/organizations/:orgId', requireAuth, requireOrgAdmin, async (req: any, res: any) => {
  try {
    const { prisma } = require('../../database/prisma')
    const org = await prisma.organization.findUnique({
      where: { id: req.params.orgId },
      select: { id: true, name: true, domain: true, description: true, logo: true }
    })
    
    if (!org) {
      return res.status(404).json({ error: 'Organization not found' })
    }
    
    res.json({
      id: org.id,
      name: org.name,
      domain: org.domain,
      description: org.description,
      hasLogo: !!org.logo,
      logoLength: org.logo ? org.logo.length : 0,
      logoPreview: org.logo ? org.logo.substring(0, 100) + '...' : 'No logo'
    })
  } catch (error) {
    console.error('Debug error:', error)
    res.status(500).json({ error: 'Failed to fetch debug data' })
  }
})

// ========================
// ANALYTICS ROUTES (ADMIN level - before requireSuperAdmin)
// ========================

/**
 * @swagger
 * /admin/analytics/organization:
 *   get:
 *     tags:
 *       - Analytics
 *     summary: Get organization-wide analytics
 *     description: Comprehensive employee detection statistics and risk distribution
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Organization analytics data
 */
router.get('/analytics/organization', requireAuth, AnalyticsController.getOrganizationAnalytics)

/**
 * @swagger
 * /admin/analytics/user/{userId}:
 *   get:
 *     tags:
 *       - Analytics
 *     summary: Get individual user analytics
 *     description: Employee detection report and scan history
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         schema:
 *           type: string
 *         required: true
 *     responses:
 *       200:
 *         description: User analytics data
 */
router.get('/analytics/user/:userId', requireAuth, AnalyticsController.getUserAnalytics)

/**
 * @swagger
 * /admin/analytics/top-users-by-risk:
 *   get:
 *     tags:
 *       - Analytics
 *     summary: Get top 20 users receiving malicious emails
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Top users by malicious email count
 */
router.get('/analytics/top-users-by-risk', requireAuth, AnalyticsController.getTopUsersByRisk)

/**
 * @swagger
 * /admin/analytics/detection-trends:
 *   get:
 *     tags:
 *       - Analytics
 *     summary: Get detection trends
 *     description: Historical trends of phishing detection over time
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: days
 *         schema:
 *           type: number
 *           default: 30
 *     responses:
 *       200:
 *         description: Detection trend data
 */
router.get('/analytics/detection-trends', requireAuth, AnalyticsController.getDetectionTrends)

/**
 * @swagger
 * /admin/analytics/top-threats:
 *   get:
 *     tags:
 *       - Analytics
 *     summary: Get top threats detected
 *     description: Most common phishing indicators and patterns
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: number
 *           default: 10
 *     responses:
 *       200:
 *         description: Top threats list
 */
router.get('/analytics/top-threats', requireAuth, AnalyticsController.getTopThreats)

// Apply Super Admin requirement for remaining admin routes
router.use(requireSuperAdmin)

/**
 * @swagger
 * /admin/create-super-admin:
 *   post:
 *     tags:
 *       - Admin
 *     summary: Create a new super admin user
 *     description: Create a new super admin user. Only accessible to existing super admins.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - name
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Super admin email address (must be unique)
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 description: Account password (minimum 8 characters)
 *               name:
 *                 type: string
 *                 description: Super admin full name
 *     responses:
 *       201:
 *         description: Super admin created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 message: { type: string }
 *                 data:
 *                   type: object
 *                   properties:
 *                     id: { type: string }
 *                     email: { type: string }
 *                     name: { type: string }
 *                     role: { type: string, example: "SUPER_ADMIN" }
 *       400:
 *         description: Missing required fields or invalid input
 *       403:
 *         description: Super Admin role required
 *       409:
 *         description: Email already exists
 */
router.post('/create-super-admin', AdminController.createSuperAdmin)

/**
 * @swagger
 * /admin/dashboard:
 *   get:
 *     tags:
 *       - Admin
 *     summary: Get dashboard analytics
 *     description: Retrieve comprehensive dashboard data with organization and scan statistics
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     summary:
 *                       type: object
 *                       properties:
 *                         totalOrganizations: { type: number }
 *                         totalEmployees: { type: number }
 *                         totalScans: { type: number }
 *                         adminCount: { type: number }
 *                     riskDistribution: { type: object }
 *                     recentScans: { type: array }
 *       403:
 *         description: Not authorized
 */
router.get('/dashboard', AdminController.getDashboard)

/**
 * @swagger
 * /admin/organizations:
 *   get:
 *     tags:
 *       - Admin
 *     summary: List all organizations
 *     description: Get list of all organizations with employee and admin counts
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Organizations retrieved
 */
router.get('/organizations', requireAuth, requireSuperAdmin, AdminController.listOrganizations)

/**
 * @swagger
 * /admin/users:
 *   get:
 *     tags:
 *       - Admin
 *     summary: Get all system users
 *     description: Get all users in the system with their roles and Pushover status (Super Admin only)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Users retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/users', requireAuth, requireSuperAdmin, AdminController.getAllUsers)

/**
 * @swagger
 * /admin/organizations:
 *   post:
 *     tags:
 *       - Admin
 *     summary: Create new organization
 *     description: Create a new organization in the system
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *               phone: { type: string }
 *               address: { type: string }
 *               city: { type: string }
 *               country: { type: string }
 *     responses:
 *       201:
 *         description: Organization created
 */
router.post('/organizations', AdminController.createOrganization)

/**
 * @swagger
 * /admin/organizations/{orgId}:
 *   get:
 *     tags:
 *       - Admin
 *     summary: Get organization details
 *     description: Get detailed information about a specific organization including all employees
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Organization details retrieved
 *       404:
 *         description: Organization not found
 */
router.get('/organizations/:orgId', AdminController.getOrganization)

/**
 * @swagger
 * /admin/organizations/{orgId}:
 *   put:
 *     tags:
 *       - Admin
 *     summary: Update organization
 *     description: Update organization details
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *               phone: { type: string }
 *               address: { type: string }
 *               city: { type: string }
 *               country: { type: string }
 *               status: { type: string, enum: ["ACTIVE", "INACTIVE", "SUSPENDED"] }
 *     responses:
 *       200:
 *         description: Organization updated
 */
router.put('/organizations/:orgId', AdminController.updateOrganization)

/**
 * @swagger
 * /admin/organizations/{orgId}:
 *   delete:
 *     tags:
 *       - Admin
 *     summary: Delete organization
 *     description: Delete (suspend) an organization
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Organization deleted
 */
router.delete('/organizations/:orgId', AdminController.deleteOrganization)

/**
 * @swagger
 * /admin/organizations/{orgId}/statistics:
 *   get:
 *     tags:
 *       - Admin
 *     summary: Get organization statistics
 *     description: Get detailed statistics for an organization (super admin only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Organization statistics retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totalEmployees: { type: number }
 *                 totalScans: { type: number }
 *                 highRiskCount: { type: number }
 *                 criticalCount: { type: number }
 *                 riskDistribution: { type: object }
 */
router.get('/organizations/:orgId/statistics', requireSuperAdmin, AdminController.getOrgStatistics)

// NOTE: Employee management is handled through /auth/org/users endpoints (org admin)
// Super admin should NOT directly manage org employees

export default router

