import { Request, Response } from '../../types/express'
import { AdminService } from '../../services/admin.service'

type AuthenticatedRequest = Request & { user?: any }

export class AdminController {
  /**
   * POST /admin/login
   * Admin login with email and password
   */
  static async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body

      console.log(`🔓 SUPER ADMIN login attempt for: ${email}`)

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' })
      }

      const result = await AdminService.adminLogin(email, password)

      return res.status(200).json({
        success: true,
        message: 'Admin login successful',
        token: result.token,
        user: result.user
      })
    } catch (err: any) {
      console.error('❌ Super Admin login error:', err.message)
      return res.status(401).json({ error: err.message || 'Login failed' })
    }
  }

  /**
   * POST /admin/organizations
   * Create a new organization (Super Admin only)
   */
  static async createOrganization(req: AuthenticatedRequest, res: Response) {
    try {
      const { name, email, phone, address, city, country } = req.body

      if (!name) {
        return res.status(400).json({ error: 'Organization name is required' })
      }

      const org = await AdminService.createOrganization({
        name,
        email,
        phone,
        address,
        city,
        country
      })

      return res.status(201).json({
        success: true,
        message: 'Organization created successfully',
        data: org
      })
    } catch (err) {
      console.error('Error creating organization:', err)
      return res.status(500).json({ error: 'Failed to create organization' })
    }
  }

  /**
   * GET /admin/organizations
   * Get all organizations with employee counts (Super Admin only)
   */
  static async listOrganizations(req: AuthenticatedRequest, res: Response) {
    try {
      console.log('📨 [GET /admin/organizations] Request received');
      console.log('   Headers:', req.headers);
      const orgs = await AdminService.listOrganizations()
      console.log(`✅ [GET /admin/organizations] Returning ${orgs.length} organizations`);
      
      // Explicitly map to ensure scanCount is included in JSON response
      const orgsData = orgs.map((org: any) => ({
        id: org.id,
        name: org.name,
        email: org.email,
        phone: org.phone,
        address: org.address,
        city: org.city,
        country: org.country,
        status: org.status,
        logo: org.logo,
        domain: org.domain,
        description: org.description,
        createdAt: org.createdAt,
        updatedAt: org.updatedAt,
        users: org.users,
        userCount: org.userCount,
        employeeCount: org.employeeCount,
        scanCount: org.scanCount,
        activeCount: org.activeCount,
        adminCount: org.adminCount,
        pushoverConfigured: org.pushoverConfigured,
        pushoverNotConfigured: org.pushoverNotConfigured
      }));

      return res.status(200).json({
        success: true,
        data: orgsData,
        count: orgsData.length
      })
    } catch (err) {
      console.error('❌ Error listing organizations:', err)
      return res.status(500).json({ error: 'Failed to list organizations' })
    }
  }

  /**
   * GET /admin/organizations/:orgId
   * Get organization details with all employees
   */
  static async getOrganization(req: AuthenticatedRequest, res: Response) {
    try {
      const { orgId } = req.params

      if (!orgId) {
        return res.status(400).json({ error: 'Organization ID is required' })
      }

      const org = await AdminService.getOrganization(orgId)

      return res.status(200).json({
        success: true,
        data: org
      })
    } catch (err: any) {
      console.error('Error getting organization:', err)
      if (err.message === 'Organization not found') {
        return res.status(404).json({ error: 'Organization not found' })
      }
      return res.status(500).json({ error: 'Failed to get organization' })
    }
  }

  /**
   * PUT /admin/organizations/:orgId
   * Update organization details
   */
  static async updateOrganization(req: AuthenticatedRequest, res: Response) {
    try {
      const { orgId } = req.params
      const { name, email, phone, address, city, country, status } = req.body

      if (!orgId) {
        return res.status(400).json({ error: 'Organization ID is required' })
      }

      const org = await AdminService.updateOrganization(orgId, {
        name,
        email,
        phone,
        address,
        city,
        country,
        status
      })

      return res.status(200).json({
        success: true,
        message: 'Organization updated successfully',
        data: org
      })
    } catch (err) {
      console.error('Error updating organization:', err)
      return res.status(500).json({ error: 'Failed to update organization' })
    }
  }

  /**
   * DELETE /admin/organizations/:orgId
   * Delete organization (soft delete)
   */
  static async deleteOrganization(req: AuthenticatedRequest, res: Response) {
    try {
      const { orgId } = req.params

      if (!orgId) {
        return res.status(400).json({ error: 'Organization ID is required' })
      }

      await AdminService.deleteOrganization(orgId)

      return res.status(200).json({
        success: true,
        message: 'Organization deleted successfully'
      })
    } catch (err) {
      console.error('Error deleting organization:', err)
      return res.status(500).json({ error: 'Failed to delete organization' })
    }
  }

  /**
   * GET /admin/organizations/:orgId/statistics
   * Get detailed statistics for an organization
   */
  static async getOrgStatistics(req: AuthenticatedRequest, res: Response) {
    try {
      const { orgId } = req.params

      if (!orgId) {
        return res.status(400).json({ error: 'Organization ID is required' })
      }

      const stats = await AdminService.getOrgStatistics(orgId)

      return res.status(200).json({
        success: true,
        data: stats
      })
    } catch (err: any) {
      console.error('Error getting org statistics:', err)
      return res.status(500).json({ error: err.message || 'Failed to get organization statistics' })
    }
  }

  /**
   * GET /admin/dashboard
   * Get dashboard analytics for Super Admin
   */
  static async getDashboard(req: AuthenticatedRequest, res: Response) {
    try {
      const analytics = await AdminService.getDashboardAnalytics()

      return res.status(200).json({
        success: true,
        data: analytics
      })
    } catch (err) {
      console.error('Error getting dashboard:', err)
      return res.status(500).json({ error: 'Failed to get dashboard data' })
    }
  }

  /**
   * POST /admin/custom-rules
   * Create a custom rule for organization
   */
  static async createCustomRule(req: AuthenticatedRequest, res: Response) {
    try {
      const { orgId, name, type, pattern, severity } = req.body
      const userId = req.user?.id
      const userRole = req.user?.role
      const userOrgId = req.user?.orgId

      console.log(`\n🔴 [CustomRule API] CREATE REQUEST RECEIVED:`)
      console.log(`   OrgId: ${orgId}`)
      console.log(`   Name: ${name}`)
      console.log(`   Type: ${type}`)
      console.log(`   Pattern: ${pattern}`)
      console.log(`   Severity: ${severity}`)
      console.log(`   User: ${userId} (Role: ${userRole}, OrgId: ${userOrgId})`)

      if (!orgId || !name || !type || !pattern || !severity) {
        console.log(`❌ [CustomRule API] Missing required fields`)
        return res.status(400).json({ error: 'Missing required fields: orgId, name, type, pattern, severity' })
      }

      // Verify user has permission to create rules for this organization
      if (userRole === 'ADMIN' && userOrgId !== orgId) {
        return res.status(403).json({ error: 'You can only create rules for your own organization' })
      }

      const validTypes = ['KEYWORD', 'REGEX', 'DOMAIN', 'EXECUTIVE_SPOOF']
      if (!validTypes.includes(type)) {
        return res.status(400).json({ error: `Type must be one of: ${validTypes.join(', ')}` })
      }

      const validSeverities = ['LOW', 'MEDIUM', 'HIGH']
      if (!validSeverities.includes(severity)) {
        return res.status(400).json({ error: `Severity must be one of: ${validSeverities.join(', ')}` })
      }

      const rule = await AdminService.createCustomRule({
        orgId,
        name,
        type,
        pattern,
        severity,
      })

      console.log(`✅ [CustomRule API] Rule created successfully:`)
      console.log(`   ID: ${rule.id}`)
      console.log(`   Name: ${rule.name}`)

      return res.status(201).json({
        success: true,
        message: 'Custom rule created',
        data: rule
      })
    } catch (err: any) {
      console.error('❌ [CustomRule API] Error creating custom rule:', err)
      return res.status(500).json({ error: err.message || 'Failed to create rule' })
    }
  }

  /**
   * GET /admin/organizations/:orgId/custom-rules
   * Get all custom rules for organization
   */
  static async getCustomRules(req: AuthenticatedRequest, res: Response) {
    try {
      const { orgId } = req.params
      const userRole = req.user?.role
      const userOrgId = req.user?.orgId

      if (!orgId) {
        return res.status(400).json({ error: 'Organization ID is required' })
      }

      // Verify user has permission to view rules for this organization
      if (userRole === 'ADMIN' && userOrgId !== orgId) {
        return res.status(403).json({ error: 'You can only view rules for your own organization' })
      }

      const rules = await AdminService.getCustomRules(orgId)

      return res.status(200).json({
        success: true,
        data: rules
      })
    } catch (err: any) {
      console.error('Error getting custom rules:', err)
      return res.status(500).json({ error: err.message || 'Failed to get rules' })
    }
  }

  /**
   * PUT /admin/custom-rules/:ruleId
   * Update a custom rule
   */
  static async updateCustomRule(req: AuthenticatedRequest, res: Response) {
    try {
      const { ruleId } = req.params
      const { name, pattern, severity, isActive } = req.body
      const userRole = req.user?.role
      const userOrgId = req.user?.orgId

      if (!ruleId) {
        return res.status(400).json({ error: 'Rule ID is required' })
      }

      // Fetch the rule to verify ownership
      const existingRule = await AdminService.getCustomRuleById(ruleId)
      if (!existingRule) {
        return res.status(404).json({ error: 'Rule not found' })
      }

      // Verify user has permission to update this rule
      if (userRole === 'ADMIN' && existingRule.orgId !== userOrgId) {
        return res.status(403).json({ error: 'You can only update rules for your own organization' })
      }

      const rule = await AdminService.updateCustomRule(ruleId, {
        name,
        pattern,
        severity,
        isActive,
      })

      return res.status(200).json({
        success: true,
        message: 'Custom rule updated',
        data: rule
      })
    } catch (err: any) {
      console.error('Error updating custom rule:', err)
      return res.status(500).json({ error: err.message || 'Failed to update rule' })
    }
  }

  /**
   * DELETE /admin/custom-rules/:ruleId
   * Delete a custom rule
   */
  static async deleteCustomRule(req: AuthenticatedRequest, res: Response) {
    try {
      const { ruleId } = req.params
      const userRole = req.user?.role
      const userOrgId = req.user?.orgId

      if (!ruleId) {
        return res.status(400).json({ error: 'Rule ID is required' })
      }

      // Fetch the rule to verify ownership
      const existingRule = await AdminService.getCustomRuleById(ruleId)
      if (!existingRule) {
        return res.status(404).json({ error: 'Rule not found' })
      }

      // Verify user has permission to delete this rule
      if (userRole === 'ADMIN' && existingRule.orgId !== userOrgId) {
        return res.status(403).json({ error: 'You can only delete rules for your own organization' })
      }

      await AdminService.deleteCustomRule(ruleId)

      return res.status(200).json({
        success: true,
        message: 'Custom rule deleted'
      })
    } catch (err: any) {
      console.error('Error deleting custom rule:', err)
      return res.status(500).json({ error: err.message || 'Failed to delete rule' })
    }
  }

  /**
   * GET /admin/organizations/:orgId/scans
   * Get all scanned emails for an organization
   */
  static async getOrgScans(req: AuthenticatedRequest, res: Response) {
    try {
      const { orgId } = req.params
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100
      const offset = req.query.offset ? parseInt(req.query.offset as string) : 0

      if (!orgId) {
        return res.status(400).json({ error: 'Organization ID is required' })
      }

      const result = await AdminService.getOrgScans(orgId, limit, offset)

      return res.status(200).json({
        success: true,
        data: result
      })
    } catch (err: any) {
      console.error('Error getting organization scans:', err)
      return res.status(500).json({ error: err.message || 'Failed to get scans' })
    }
  }

  /**
   * POST /admin/create-super-admin
   * Create a new super admin user (Super Admin only)
   */
  static async createSuperAdmin(req: AuthenticatedRequest, res: Response) {
    try {
      const { email, password, name } = req.body
      const requestingUserId = req.user?.id
      const requestingUserRole = req.user?.role

      // Verify requesting user is super admin
      if (requestingUserRole !== 'SUPER_ADMIN') {
        return res.status(403).json({ error: 'Only super admins can create other super admins' })
      }

      if (!email || !password || !name) {
        return res.status(400).json({ error: 'Missing required fields: email, password, name' })
      }

      if (password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters long' })
      }

      const superAdmin = await AdminService.createSuperAdmin({
        email,
        password,
        name
      })

      return res.status(201).json({
        success: true,
        message: 'Super admin created successfully',
        data: {
          id: superAdmin.id,
          email: superAdmin.email,
          name: superAdmin.name,
          role: superAdmin.role
        }
      })
    } catch (err: any) {
      console.error('Error creating super admin:', err)
      if (err.message.includes('Email already exists')) {
        return res.status(409).json({ error: 'Email already exists' })
      }
      return res.status(500).json({ error: err.message || 'Failed to create super admin' })
    }
  }

  /**
   * GET /admin/users
   * Get all system users with their roles and Pushover status (Super Admin only)
   */
  static async getAllUsers(req: AuthenticatedRequest, res: Response) {
    try {
      const users = await AdminService.getAllUsers()

      return res.status(200).json({
        success: true,
        data: users,
        count: users.length
      })
    } catch (err: any) {
      console.error('❌ Error fetching users:', err)
      return res.status(500).json({ error: 'Failed to fetch users' })
    }
  }

  /**
   * GET /admin/organizations/:orgId/org-settings
   * Get organization settings (logo, name, etc.)
   */
  static async getOrgSettings(req: AuthenticatedRequest, res: Response) {
    try {
      const { orgId } = req.params

      if (!orgId) {
        return res.status(400).json({ error: 'Organization ID is required' })
      }

      // Verify user belongs to this organization
      if (req.user.role !== 'SUPER_ADMIN' && req.user.orgId !== orgId) {
        return res.status(403).json({ error: 'Access denied' })
      }

      const settings = await AdminService.getOrgSettings(orgId)

      return res.status(200).json({
        success: true,
        data: settings
      })
    } catch (err: any) {
      console.error('❌ Error fetching org settings:', err.message)
      return res.status(500).json({ error: err.message || 'Failed to fetch organization settings' })
    }
  }

  /**
   * POST /admin/organizations/:orgId/org-settings
   * Save organization settings (logo, name, etc.)
   */
  static async saveOrgSettings(req: AuthenticatedRequest, res: Response) {
    try {
      const { orgId } = req.params
      const { name, domain, description, logo } = req.body

      if (!orgId) {
        return res.status(400).json({ error: 'Organization ID is required' })
      }

      // Verify user belongs to this organization
      if (req.user.role !== 'SUPER_ADMIN' && req.user.orgId !== orgId) {
        return res.status(403).json({ error: 'Access denied' })
      }

      console.log(`✅ Saving organization settings for org: ${orgId}`)

      const settings = await AdminService.saveOrgSettings(orgId, {
        name,
        domain,
        description,
        logo
      })

      return res.status(200).json({
        success: true,
        message: 'Organization settings saved successfully',
        data: settings
      })
    } catch (err: any) {
      console.error('❌ Error saving org settings:', err.message)
      return res.status(500).json({ error: err.message || 'Failed to save organization settings' })
    }
  }
}
