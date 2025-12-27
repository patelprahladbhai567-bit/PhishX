import { prisma } from '../database/prisma'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

export class AdminService {
  /**
   * Admin login - authenticate with email and password
   */
  static async adminLogin(email: string, password: string) {
    try {
      console.log(`🔐 Super Admin login attempt for: ${email}`)
      
      // Find admin user
      const user = await prisma.user.findUnique({
        where: { email }
      })

      if (!user) {
        console.error(`❌ User not found: ${email}`)
        throw new Error('Invalid credentials or not a super admin')
      }

      console.log(`👤 User found: ${user.email}, Role: ${user.role}, Status: ${user.status}`)

      if (user.role !== 'SUPER_ADMIN') {
        console.error(`❌ User is not SUPER_ADMIN: ${user.email} (role: ${user.role})`)
        throw new Error('Invalid credentials or not a super admin')
      }

      // Verify password
      if (!user.passwordHash) {
        console.error(`❌ Password not set for: ${email}`)
        throw new Error('Password not set for this admin')
      }

      const passwordMatch = await bcrypt.compare(password, user.passwordHash)
      if (!passwordMatch) {
        console.error(`❌ Password mismatch for: ${email}`)
        throw new Error('Invalid credentials')
      }

      // Generate JWT token
      const token = jwt.sign(
        {
          userId: user.id,
          email: user.email,
          role: user.role,
          orgId: user.orgId
        },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '24h' }
      )

      console.log(`✅ Admin login successful: ${email}`)
      return {
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role
        }
      }
    } catch (err: any) {
      console.error('❌ Admin login failed:', err?.message || err)
      throw err
    }
  }

  /**
   * Create a new super admin user (only callable by super admins)
   */
  static async createSuperAdmin(data: { email: string; password: string; name: string }) {
    try {
      // Check if email already exists
      const existingUser = await prisma.user.findUnique({
        where: { email: data.email }
      })

      if (existingUser) {
        throw new Error('Email already exists')
      }

      // Get or create the "PhishX Admin" organization for super admins
      const adminOrg = await prisma.organization.findFirst({
        where: { name: 'PhishX Admin' }
      })

      if (!adminOrg) {
        throw new Error('Admin organization not found. Please run seed first.')
      }

      // Hash password
      const passwordHash = await bcrypt.hash(data.password, 10)

      // Create super admin user with the admin organization
      const superAdmin = await prisma.user.create({
        data: {
          email: data.email,
          name: data.name,
          passwordHash,
          role: 'SUPER_ADMIN',
          orgId: adminOrg.id,
          status: 'ACTIVE',
          connected: false
        }
      })

      console.log(`✅ Super admin created successfully: ${data.email}`)
      return superAdmin
    } catch (err) {
      console.error('❌ Error creating super admin:', err)
      throw err
    }
  }

  /**
   * Create a new organization
   */
  static async createOrganization(data: {
    name: string
    email?: string
    phone?: string
    address?: string
    city?: string
    country?: string
  }) {
    try {
      const org = await prisma.organization.create({
        data: {
          name: data.name,
          email: data.email,
          phone: data.phone,
          address: data.address,
          city: data.city,
          country: data.country,
          status: 'ACTIVE'
        }
      })
      console.log(`✅ Organization created: ${org.id}`)
      return org
    } catch (err) {
      console.error('❌ Error creating organization:', err)
      throw err
    }
  }

  /**
   * Get all organizations with user count
   */
  static async listOrganizations() {
    try {
      console.log('🔍 [listOrganizations] Fetching all organizations with scan counts...');
      const orgs = await prisma.organization.findMany({
        where: {
          status: 'ACTIVE'  // Only fetch ACTIVE organizations - exclude SUSPENDED
        },
        include: {
          users: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              status: true,
              connected: true,
              pushoverUserKey: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      })

      console.log(`📊 [listOrganizations] Found ${orgs.length} organizations`);

      // Get scan counts for each organization
      const orgsWithScans = await Promise.all(orgs.map(async (org: any) => {
        // Count scans where orgId matches this organization
        const scanCount = await prisma.emailScan.count({
          where: { orgId: org.id }
        })
        
        // Also check if there are any scans for users in this org but without orgId set
        const scansWithoutOrgId = await prisma.emailScan.count({
          where: {
            userId: {
              in: org.users.map((u: any) => u.id)
            },
            orgId: null
          }
        })
        
        // Update scans without orgId to set the orgId
        if (scansWithoutOrgId > 0) {
          console.log(`🔧 [listOrganizations] Found ${scansWithoutOrgId} scans without orgId for ${org.name}, updating...`);
          await prisma.emailScan.updateMany({
            where: {
              userId: {
                in: org.users.map((u: any) => u.id)
              },
              orgId: null
            },
            data: { orgId: org.id }
          })
          console.log(`✅ [listOrganizations] Updated ${scansWithoutOrgId} scans with orgId for ${org.name}`);
        }
        
        // Recount after updates
        const finalScanCount = await prisma.emailScan.count({
          where: { orgId: org.id }
        })
        
        // Filter out SUPER_ADMIN users (they belong to the system, not the org)
        const orgEmployees = org.users.filter((u: any) => u.role !== 'SUPER_ADMIN');
        const activeCount = orgEmployees.filter((u: any) => u.status === 'ACTIVE').length;
        
        // Count Pushover configured users
        const pushoverConfigured = orgEmployees.filter((u: any) => u.pushoverUserKey && u.pushoverUserKey.trim() !== '').length;
        const pushoverNotConfigured = orgEmployees.length - pushoverConfigured;
        
        console.log(`✅ Organization: ${org.name} | ID: ${org.id.substring(0, 8)}... | Employees: ${orgEmployees.length} | Active: ${activeCount} | Scans: ${finalScanCount} | Pushover: ${pushoverConfigured}/${orgEmployees.length}`);
        return {
          ...org,
          userCount: orgEmployees.length,
          employeeCount: orgEmployees.length,
          scanCount: finalScanCount,
          adminCount: orgEmployees.filter((u: any) => u.role === 'ADMIN').length,
          activeCount: activeCount,
          pushoverConfigured: pushoverConfigured,
          pushoverNotConfigured: pushoverNotConfigured
        }
      }))

      console.log('✅ [listOrganizations] Returning organizations with scan counts');
      return orgsWithScans
    } catch (err) {
      console.error('❌ Error listing organizations:', err)
      throw err
    }
  }

  /**
   * Get organization details with all employees
   */
  static async getOrganization(orgId: string) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: orgId },
        include: {
          users: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              status: true,
              connected: true,
              createdAt: true
            },
            orderBy: { createdAt: 'desc' }
          },
          integrations: {
            select: {
              id: true,
              provider: true,
              email: true,
              isActive: true,
              createdAt: true
            }
          }
        }
      })

      if (!org) {
        throw new Error('Organization not found')
      }

      return {
        ...org,
        userCount: org.users.filter((u: any) => u.role !== 'SUPER_ADMIN').length,
        adminCount: org.users.filter((u: any) => u.role === 'ADMIN').length,
        activeIntegrations: org.integrations.filter((i: any) => i.isActive).length,
      }
    } catch (err) {
      console.error('❌ Error getting organization:', err)
      throw err
    }
  }

  /**
   * Update organization details
   */
  static async updateOrganization(
    orgId: string,
    data: {
      name?: string
      email?: string
      phone?: string
      address?: string
      city?: string
      country?: string
      status?: string
    }
  ) {
    try {
      const org = await prisma.organization.update({
        where: { id: orgId },
        data
      })
      console.log(`✅ Organization updated: ${orgId}`)
      return org
    } catch (err) {
      console.error('❌ Error updating organization:', err)
      throw err
    }
  }

  /**
   * Delete organization (soft delete by marking as SUSPENDED)
   */
  static async deleteOrganization(orgId: string) {
    try {
      // Delete all email scans for this organization
      await prisma.emailScan.deleteMany({
        where: { orgId: orgId }
      })
      console.log(`✅ Deleted all email scans for org: ${orgId}`)

      // Delete all custom rules for this organization
      await prisma.customRule.deleteMany({
        where: { orgId: orgId }
      })
      console.log(`✅ Deleted all custom rules for org: ${orgId}`)

      // Delete all integrations for this organization
      await prisma.integration.deleteMany({
        where: { orgId: orgId }
      })
      console.log(`✅ Deleted all integrations for org: ${orgId}`)

      // Delete all alerts for this organization
      await prisma.alert.deleteMany({
        where: { orgId: orgId }
      })
      console.log(`✅ Deleted all alerts for org: ${orgId}`)

      // Delete all users (including ADMIN users) in this organization
      const deletedUsers = await prisma.user.deleteMany({
        where: { orgId: orgId }
      })
      console.log(`✅ Deleted ${deletedUsers.count} users for org: ${orgId}`)

      // Finally, delete the organization itself
      const org = await prisma.organization.delete({
        where: { id: orgId }
      })
      console.log(`✅ Organization permanently deleted: ${orgId}`)
      return org
    } catch (err) {
      console.error('❌ Error deleting organization:', err)
      throw err
    }
  }

  /**
   * Add employee to organization
   */
  static async addEmployee(orgId: string, data: {
    email: string
    name: string
    role: string
    password?: string
    pushoverUserKey?: string
  }) {
    try {
      // Check if user already exists
      const existingUser = await prisma.user.findUnique({
        where: { email: data.email }
      })

      if (existingUser) {
        throw new Error('User with this email already exists')
      }

      // Hash password if provided
      let passwordHash = null
      if (data.password) {
        const saltRounds = 10
        passwordHash = await bcrypt.hash(data.password, saltRounds)
      }

      // Use provided Pushover key or fallback to env variable
      const pushoverKey = data.pushoverUserKey || process.env.PUSHOVER_USER_KEY

      const user = await prisma.user.create({
        data: {
          email: data.email,
          name: data.name,
          role: data.role, // ADMIN or USER
          orgId,
          passwordHash,
          pushoverUserKey: pushoverKey,
          status: 'ACTIVE'
        }
      })

      console.log(`✅ Employee added: ${user.email} to org ${orgId}`)
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status
      }
    } catch (err) {
      console.error('❌ Error adding employee:', err)
      throw err
    }
  }

  /**
   * Get all employees in organization
   */
  static async getOrganizationEmployees(orgId: string) {
    try {
      const employees = await prisma.user.findMany({
        where: { orgId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          connected: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' }
      })

      return employees
    } catch (err) {
      console.error('❌ Error getting employees:', err)
      throw err
    }
  }

  /**
   * Update employee details
   */
  static async updateEmployee(
    userId: string,
    data: {
      name?: string
      role?: string
      status?: string
    }
  ) {
    try {
      const user = await prisma.user.update({
        where: { id: userId },
        data,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true
        }
      })

      console.log(`✅ Employee updated: ${userId}`)
      return user
    } catch (err) {
      console.error('❌ Error updating employee:', err)
      throw err
    }
  }

  /**
   * Remove employee from organization
   */
  static async removeEmployee(userId: string) {
    try {
      // Soft delete - mark as INACTIVE
      const user = await prisma.user.update({
        where: { id: userId },
        data: { status: 'INACTIVE' }
      })

      console.log(`✅ Employee removed: ${userId}`)
      return user
    } catch (err) {
      console.error('❌ Error removing employee:', err)
      throw err
    }
  }

  /**
   * Get analytics dashboard data
   */
  static async getDashboardAnalytics() {
    try {
      const [
        totalOrgs,
        totalUsers,
        riskDistribution,
        recentScans
      ] = await Promise.all([
        prisma.organization.count({ where: { status: 'ACTIVE' } }),
        prisma.user.count({ where: { status: 'ACTIVE', role: { not: 'SUPER_ADMIN' } } }),
        prisma.emailScan.groupBy({
          by: ['riskLevel'],
          _count: true,
          where: { status: 'COMPLETED' }
        }),
        prisma.emailScan.findMany({
          take: 10,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            from: true,
            subject: true,
            riskLevel: true,
            createdAt: true
          }
        })
      ])

      // Get active organizations to count their scans
      const activeOrgs = await prisma.organization.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true }
      })
      const activeOrgIds = activeOrgs.map((org: any) => org.id)

      // Count only scans from active organizations
      const totalScans = await prisma.emailScan.count({
        where: { 
          orgId: { in: activeOrgIds }
        }
      })

      // Count actual admins (ADMIN role, not SUPER_ADMIN)
      const adminCount = await prisma.user.count({
        where: { role: 'ADMIN' }
      })

      return {
        summary: {
          totalOrganizations: totalOrgs,
          totalEmployees: totalUsers,
          totalScans,
          adminCount: adminCount
        },
        riskDistribution: Object.fromEntries(
          riskDistribution.map((r: any) => [r.riskLevel, r._count])
        ),
        recentScans
      }
    } catch (err) {
      console.error('❌ Error getting dashboard analytics:', err)
      throw err
    }
  }

  /**
   * Get organization statistics
   */
  static async getOrgStatistics(orgId: string) {
    try {
      // Get users in this organization (excluding SUPER_ADMIN)
      const userIds = await prisma.user.findMany({
        where: { orgId, role: { not: 'SUPER_ADMIN' } },
        select: { id: true }
      })

      const userIdList = userIds.map((u: any) => u.id)

      const [
        userCount,
        activeUsers,
        totalScans,
        highRiskScans,
        lastScanDate
      ] = await Promise.all([
        prisma.user.count({ where: { orgId, role: { not: 'SUPER_ADMIN' } } }),
        prisma.user.count({ where: { orgId, status: 'ACTIVE', role: { not: 'SUPER_ADMIN' } } }),
        prisma.emailScan.count({
          where: { userId: { in: userIdList } }
        }),
        prisma.emailScan.count({
          where: {
            userId: { in: userIdList },
            riskLevel: { in: ['HIGH', 'CRITICAL'] }
          }
        }),
        prisma.emailScan.findFirst({
          where: { userId: { in: userIdList } },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true }
        })
      ])

      return {
        totalEmployees: userCount,
        activeEmployees: activeUsers,
        totalScans,
        highRiskAlerts: highRiskScans,
        lastScanAt: lastScanDate?.createdAt || null
      }
    } catch (err) {
      console.error('❌ Error getting org statistics:', err)
      throw err
    }
  }

  /**
   * Create custom rule for organization
   */
  static async createCustomRule(data: {
    orgId: string
    name: string
    type: string
    pattern: string
    severity: string
  }) {
    try {
      const rule = await prisma.customRule.create({
        data: {
          orgId: data.orgId,
          name: data.name,
          type: data.type,
          pattern: data.pattern,
          severity: data.severity,
          action: 'FLAG',
          createdBy: 'system',
          isActive: true
        }
      })

      console.log(`✅ Custom rule created: ${data.name} (${data.type})`)

      // AUTO-ADD DOMAIN RULES TO ORG FRAUD DOMAIN BLACKLIST
      if (data.type === 'DOMAIN') {
        try {
          await prisma.orgFraudDomain.create({
            data: {
              orgId: data.orgId,
              domain: data.pattern,
              source: 'CUSTOM_RULE',
              ruleId: rule.id,
              severity: data.severity,
              description: `Auto-added from rule: ${data.name}`,
              isActive: true
            }
          })
          console.log(`✅ Domain "${data.pattern}" auto-added to org fraud blacklist`)
        } catch (err: any) {
          // If domain already exists, just update it
          if (err.code === 'P2002') {
            await prisma.orgFraudDomain.update({
              where: {
                orgId_domain: {
                  orgId: data.orgId,
                  domain: data.pattern
                }
              },
              data: {
                ruleId: rule.id,
                isActive: true,
                severity: data.severity
              }
            })
            console.log(`✅ Domain "${data.pattern}" updated in org fraud blacklist`)
          } else {
            console.error(`⚠️ Error adding domain to blacklist:`, err)
          }
        }
      }

      return rule
    } catch (err) {
      console.error('❌ Error creating custom rule:', err)
      throw err
    }
  }

  /**
   * Get custom rule by ID
   */
  static async getCustomRuleById(ruleId: string) {
    try {
      const rule = await prisma.customRule.findUnique({
        where: { id: ruleId }
      })

      return rule
    } catch (err) {
      console.error('❌ Error getting custom rule:', err)
      throw err
    }
  }

  /**
   * Get all custom rules for organization
   */
  static async getCustomRules(orgId: string) {
    try {
      const rules = await prisma.customRule.findMany({
        where: { orgId },
        orderBy: { createdAt: 'desc' }
      })

      return rules
    } catch (err) {
      console.error('❌ Error getting custom rules:', err)
      throw err
    }
  }

  /**
   * Update custom rule
   */
  static async updateCustomRule(ruleId: string, data: Partial<{
    name: string
    pattern: string
    severity: string
    isActive: boolean
  }>) {
    try {
      // Get the rule first to check its type and orgId
      const existingRule = await prisma.customRule.findUnique({
        where: { id: ruleId }
      })

      if (!existingRule) {
        throw new Error('Rule not found')
      }

      const rule = await prisma.customRule.update({
        where: { id: ruleId },
        data: {
          ...(data.name && { name: data.name }),
          ...(data.pattern && { pattern: data.pattern }),
          ...(data.severity && { severity: data.severity }),
          ...(data.isActive !== undefined && { isActive: data.isActive })
        }
      })

      // If it's a DOMAIN rule, sync with OrgFraudDomain
      if (existingRule.type === 'DOMAIN') {
        try {
          if (data.pattern && data.pattern !== existingRule.pattern) {
            // Pattern changed - delete old, create new
            await prisma.orgFraudDomain.deleteMany({
              where: {
                ruleId: ruleId
              }
            })

            await prisma.orgFraudDomain.create({
              data: {
                orgId: existingRule.orgId,
                domain: data.pattern,
                source: 'CUSTOM_RULE',
                ruleId: ruleId,
                severity: data.severity || existingRule.severity,
                description: `Auto-added from rule: ${data.name || existingRule.name}`,
                isActive: data.isActive !== undefined ? data.isActive : existingRule.isActive
              }
            })
            console.log(`✅ Domain blacklist updated for rule ${ruleId}`)
          } else if (data.isActive !== undefined || data.severity || data.name) {
            // Update the fraud domain entry if isActive or severity changed
            await prisma.orgFraudDomain.update({
              where: {
                orgId_domain: {
                  orgId: existingRule.orgId,
                  domain: existingRule.pattern
                }
              },
              data: {
                ...(data.severity && { severity: data.severity }),
                ...(data.isActive !== undefined && { isActive: data.isActive })
              }
            })
            console.log(`✅ Domain blacklist status updated for rule ${ruleId}`)
          }
        } catch (err: any) {
          console.error(`⚠️ Error syncing domain blacklist:`, err)
        }
      }

      console.log(`✅ Custom rule updated: ${ruleId}`)
      return rule
    } catch (err) {
      console.error('❌ Error updating custom rule:', err)
      throw err
    }
  }

  /**
   * Delete custom rule
   */
  static async deleteCustomRule(ruleId: string) {
    try {
      // Get the rule to check if it's a DOMAIN rule
      const rule = await prisma.customRule.findUnique({
        where: { id: ruleId }
      })

      if (rule && rule.type === 'DOMAIN') {
        // Remove from OrgFraudDomain blacklist
        try {
          await prisma.orgFraudDomain.deleteMany({
            where: { ruleId: ruleId }
          })
          console.log(`✅ Domain removed from org fraud blacklist`)
        } catch (err) {
          console.error(`⚠️ Error removing domain from blacklist:`, err)
        }
      }

      await prisma.customRule.delete({
        where: { id: ruleId }
      })

      console.log(`✅ Custom rule deleted: ${ruleId}`)
    } catch (err) {
      console.error('❌ Error deleting custom rule:', err)
      throw err
    }
  }

  /**
   * Get all scanned emails for an organization
   */
  static async getOrgScans(orgId: string, limit: number = 100, offset: number = 0) {
    try {
      const scans = await prisma.emailScan.findMany({
        where: { orgId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset
      })

      const total = await prisma.emailScan.count({
        where: { orgId }
      })

      console.log(`✅ Retrieved ${scans.length} scans for organization ${orgId}`)
      return {
        scans,
        total,
        limit,
        offset
      }
    } catch (err) {
      console.error('❌ Error getting organization scans:', err)
      throw err
    }
  }

  /**
   * Get organization settings (logo, name, etc.)
   */
  static async getOrgSettings(orgId: string) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: orgId },
        select: {
          id: true,
          name: true,
          domain: true,
          description: true,
          logo: true
        }
      })

      if (!org) {
        throw new Error('Organization not found')
      }

      console.log(`✅ Retrieved settings for organization: ${orgId}`)
      return org
    } catch (err) {
      console.error('❌ Error getting org settings:', err)
      throw err
    }
  }

  /**
   * Save organization settings (logo, name, etc.)
   */
  static async saveOrgSettings(
    orgId: string,
    settings: {
      name?: string
      domain?: string
      description?: string
      logo?: string
    }
  ) {
    try {
      console.log(`📝 Saving org settings for ${orgId}`, {
        hasName: !!settings.name,
        hasDomain: !!settings.domain,
        hasDescription: !!settings.description,
        hasLogo: !!settings.logo,
        logoLength: settings.logo?.length || 0
      })

      const updateData: any = {}
      
      // Only include fields that are explicitly provided
      if (settings.name !== undefined) updateData.name = settings.name
      if (settings.domain !== undefined) updateData.domain = settings.domain
      if (settings.description !== undefined) updateData.description = settings.description
      if (settings.logo !== undefined) updateData.logo = settings.logo

      const org = await prisma.organization.update({
        where: { id: orgId },
        data: updateData,
        select: {
          id: true,
          name: true,
          domain: true,
          description: true,
          logo: true
        }
      })

      console.log(`✅ Saved organization settings for: ${orgId}`)
      console.log(`✅ Logo saved: ${org.logo ? org.logo.substring(0, 50) + '...' : 'None'}`)
      return org
    } catch (err) {
      console.error('❌ Error saving org settings:', err)
      throw err
    }
  }

  /**
   * Get all system users (for super admin dashboard)
   */
  static async getAllUsers() {
    try {
      console.log('🔍 Fetching all system users...')

      const users = await prisma.user.findMany({
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          pushoverUserKey: true,
          createdAt: true,
          org: {
            select: {
              id: true,
              name: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      })

      // Transform 'org' to 'organization' for frontend compatibility
      const transformedUsers = users.map((user: any) => ({
        ...user,
        organization: user.org,
        org: undefined
      }))

      console.log(`✅ Retrieved ${transformedUsers.length} users`)
      return transformedUsers
    } catch (err: any) {
      console.error('❌ Error fetching all users:', err?.message || err)
      throw err
    }
  }
}
