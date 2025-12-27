import { Request, Response } from "../../types/express"
import { prisma } from "../../database/prisma"
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import { signToken } from "../../middlewares/auth"
import { v4 as uuidv4 } from "uuid"
import { AuthenticatedRequest } from "../../types/express"
import { generateMagicLink, verifyMagicLink as verifyMagicLinkToken, useMagicLink } from "../../services/magic-link.service"
import { sendMagicLinkEmail } from "../../services/email.service"
import { sendOTP, verifyOTP, clearOTPSession } from "../../services/otp.service"

const MAGIC_SECRET = process.env.JWT_SECRET || "dev-secret"


// ==========================
// ADMIN SIGNUP
// ==========================
export async function adminSignup(req:Request,res:Response){
  try {
    const { orgName, email, password, name, pushoverUserKey, orgEmail, phone, address, city, country } = req.body

    if(!orgName || !email || !password)
      return res.status(400).json({ error:"Missing fields" })

    const exists = await prisma.user.findUnique({ where:{ email } })
    if(exists)
      return res.status(400).json({ error:"Email already exists" })

    // Create organization with all details
    const org = await prisma.organization.create({
      data:{ 
        name: orgName,
        email: orgEmail,
        phone,
        address,
        city,
        country,
        status: 'ACTIVE'
      }
    })

    const passwordHash = await bcrypt.hash(password,10)

    // Create ADMIN user
    const admin = await prisma.user.create({
      data:{
        orgId: org.id,
        email,
        name,
        passwordHash,
        role:"ADMIN",
        pushoverUserKey
      }
    })

    const token = signToken({
      userId: admin.id,
      orgId: org.id,
      role:"ADMIN"
    })

    res.json({ 
      token,
      user: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
        orgId: admin.orgId,
        pushoverUserKey: admin.pushoverUserKey
      }
    })
  } catch (err: any) {
    console.error('Admin signup error:', err)
    res.status(500).json({ error: err.message || "Failed to register" })
  }
}


// ==========================
// ADMIN LOGIN
// ==========================
export async function adminLogin(req:Request,res:Response){
  try {
    const { email,password } = req.body

    console.log(`🔐 Login attempt for: ${email}`)

    const user = await prisma.user.findUnique({ where:{ email } })

    if(!user) {
      console.log(`❌ User not found: ${email}`)
      return res.status(401).json({ error:"Invalid credentials" })
    }

    console.log(`✅ User found: ${email}, Role: ${user.role}`)

    if(user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      console.log(`❌ User role is ${user.role}, expected ADMIN or SUPER_ADMIN`)
      return res.status(401).json({ error:"Invalid credentials - not an ADMIN" })
    }

    const ok = await bcrypt.compare(password, user.passwordHash||"")

    if(!ok) {
      console.log(`❌ Password mismatch for: ${email}`)
      return res.status(401).json({ error:"Invalid credentials" })
    }

    const token = signToken({
      userId:user.id,
      orgId:user.orgId,
      role: user.role
    })

    res.json({ 
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        orgId: user.orgId,
        pushoverUserKey: user.pushoverUserKey
      }
    })
  } catch (err: any) {
    console.error('Admin login error:', err)
    res.status(500).json({ error: err.message || "Failed to login" })
  }
}

// ==========================
// 2FA: REQUEST OTP
// ==========================
export async function requestOTP(req: Request, res: Response) {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const result = await sendOTP(email);
    res.json(result);
  } catch (err: any) {
    console.error('❌ Error requesting OTP:', err.message);
    res.status(400).json({ error: err.message || "Failed to send OTP" });
  }
}

// ==========================
// 2FA: VERIFY OTP
// ==========================
export async function verifyOTPCode(req: Request, res: Response) {
  try {
    const { sessionId, otp, password, passwordConfirm } = req.body;

    if (!sessionId || !otp) {
      return res.status(400).json({ error: "Session ID and OTP are required" });
    }

    // Verify OTP
    const otpResult = await verifyOTP(sessionId, otp);

    if (!otpResult.valid) {
      return res.status(400).json({
        error: otpResult.message,
        remaining_attempts: otpResult.remaining_attempts
      });
    }

    const email = otpResult.email!;

    // If password is provided, update password and login
    if (password && passwordConfirm) {
      if (password !== passwordConfirm) {
        return res.status(400).json({ error: "Passwords do not match" });
      }

      if (password.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters" });
      }

      // Get user
      const user = await prisma.user.findFirst({
        where: {
          email,
          role: 'ADMIN'
        }
      });

      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }

      // Hash and update password
      const passwordHash = await bcrypt.hash(password, 10);
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash }
      });

      // Clear OTP session
      clearOTPSession(sessionId);

      // Generate login token
      const token = signToken({
        userId: user.id,
        orgId: user.orgId,
        role: "ADMIN"
      });

      console.log(`✅ 2FA successful - User logged in: ${email}`);

      return res.json({
        success: true,
        message: "OTP verified and password set. Welcome!",
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          orgId: user.orgId
        }
      });
    }

    // Just OTP verification (without password)
    // Get user for login token
    const user = await prisma.user.findFirst({
      where: {
        email,
        role: 'ADMIN'
      }
    });

    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    // Clear OTP session
    clearOTPSession(sessionId);

    // Generate login token
    const token = signToken({
      userId: user.id,
      orgId: user.orgId,
      role: "ADMIN"
    });

    console.log(`✅ 2FA successful - User logged in: ${email}`);

    res.json({
      success: true,
      message: "OTP verified successfully. Welcome!",
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        orgId: user.orgId
      }
    });
  } catch (err: any) {
    console.error('❌ Error verifying OTP:', err.message);
    res.status(500).json({ error: err.message || "Failed to verify OTP" });
  }
}

// ==========================
// 2FA: LOGIN WITH OTP
// ==========================
export async function login2FA(req: Request, res: Response) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    console.log(`🔐 2FA Login attempt for: ${email}`);

    // Get user
    const user = await prisma.user.findFirst({
      where: {
        email,
        role: 'ADMIN'
      },
      include: {
        org: true
      }
    });

    if (!user) {
      console.log(`❌ User not found: ${email}`);
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash || "");

    if (!isValidPassword) {
      console.log(`❌ Invalid password for: ${email}`);
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // Send OTP
    const otpResult = await sendOTP(email);

    console.log(`✅ OTP sent to ${email} for 2FA login`);

    res.json({
      success: true,
      message: otpResult.message,
      sessionId: otpResult.sessionId,
      expiresIn: otpResult.expiresIn,
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      }
    });
  } catch (err: any) {
    console.error('❌ Error in 2FA login:', err.message);
    res.status(500).json({ error: err.message || "Login failed" });
  }
}

// ==========================
// INVITE USER → MAGIC LINK
// ==========================
export async function inviteUser(req:AuthenticatedRequest,res:Response){
  try {
    const admin = req.user!
    const { email,name } = req.body

    if(!email)
      return res.status(400).json({ error:"Email required" })

    // Validate admin has valid orgId
    if(!admin.orgId)
      return res.status(400).json({ error:"Admin must belong to an organization" })

    // Verify organization exists
    const org = await prisma.organization.findUnique({
      where: { id: admin.orgId }
    })

    if(!org)
      return res.status(404).json({ error:"Organization not found" })

    let user = await prisma.user.findUnique({ where:{ email } })

    if(!user){
      user = await prisma.user.create({
        data:{
          email,
          name,
          orgId: admin.orgId,
          role:"USER"
        }
      })
    } else if(user.orgId !== admin.orgId) {
      // Prevent inviting user from another organization
      return res.status(403).json({ error:"User already belongs to another organization" })
    }

    // Generate magic link
    const { link } = await generateMagicLink(user.id, admin.orgId, email)

    // Send email with magic link
    const emailResult = await sendMagicLinkEmail(email, link, name || email)

    if (!emailResult.success) {
      return res.status(500).json({ error: "Failed to send email", details: emailResult.error })
    }

    res.json({ 
      message: "Magic link sent to email",
      email,
      magicLinkSent: true
    })
  } catch (err: any) {
    console.error('Invite user error:', err)
    res.status(500).json({ error: err.message || "Failed to invite user" })
  }
}


// ==========================
// VERIFY MAGIC LINK
// ==========================
export async function verifyMagicLink(req:Request,res:Response){

  const token = String(req.query.token||"")

  if(!token)
    return res.json({ valid:false,error:"Missing token" })

  const result = await verifyMagicLinkToken(token)

  if (!result.valid) {
    return res.json({ valid: false, error: result.error })
  }

  const payload = result.payload!

  // Mark link as used
  await useMagicLink(payload.jti)

  // Update user as connected
  await prisma.user.update({
    where: { id: payload.userId },
    data: { connected: true }
  })

  // Generate session token
  const sessionToken = signToken({
    userId: payload.userId,
    orgId: payload.orgId,
    role: "USER"
  })

  res.json({
    valid: true,
    email: payload.email,
    orgId: payload.orgId,
    userId: payload.userId,
    token: sessionToken
  })
}


// ==========================
// RESEND INVITE LINK (Organization Admin)
// ==========================
export async function resendInviteLink(req:AuthenticatedRequest,res:Response){
  try {
    const admin = req.user!
    const { email } = req.body

    if(!email)
      return res.status(400).json({ error:"Email required" })

    // Find user in same organization
    const user = await prisma.user.findUnique({ where:{ email } })

    if(!user || user.orgId !== admin.orgId)
      return res.status(404).json({ error:"User not found in your organization" })

    // Generate and send new magic link
    const { link } = await generateMagicLink(user.id, admin.orgId, email)
    const emailResult = await sendMagicLinkEmail(email, link, user.name || email)

    if (!emailResult.success) {
      return res.status(500).json({ error: "Failed to send email", details: emailResult.error })
    }

    res.json({ 
      message: "Invitation link resent successfully",
      email,
      magicLinkSent: true
    })
  } catch (err: any) {
    console.error('Resend invite error:', err)
    res.status(500).json({ error: err.message || "Failed to resend invite" })
  }
}


// ==========================
// LIST ORGANIZATION USERS (Organization Admin)
// ==========================
export async function listOrgUsers(req:AuthenticatedRequest,res:Response){
  try {
    const admin = req.user!
    if(!admin || !admin.orgId)
      return res.status(400).json({ error: "Missing org context - user or orgId not found in token" })
    
    const { limit = 25, offset = 0, role: filterRole, status: filterStatus } = req.query

    const where: any = { orgId: admin.orgId }
    if(filterRole) where.role = filterRole
    if(filterStatus) where.status = filterStatus

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        connected: true,
        pushoverUserKey: true,
        createdAt: true,
        updatedAt: true
      },
      take: Number(limit),
      skip: Number(offset),
      orderBy: { createdAt: 'desc' }
    })

    const total = await prisma.user.count({ where })

    // Get organization info
    const org = await prisma.organization.findUnique({
      where: { id: admin.orgId },
      select: { id: true, name: true }
    })

    res.json({
      success: true,
      data: users,
      users: users,
      organization: org,
      total,
      limit: Number(limit),
      offset: Number(offset)
    })
  } catch (err: any) {
    console.error('List users error:', err)
    res.status(500).json({ error: err.message || "Failed to list users" })
  }
}


// ==========================
// UPDATE USER (Organization Admin)
// ==========================
export async function updateOrgUser(req:AuthenticatedRequest,res:Response){
  try {
    const admin = req.user!
    const { userId } = req.params
    const { role, status, name } = req.body

    if(!userId)
      return res.status(400).json({ error:"User ID required" })

    // Verify user belongs to same org
    const user = await prisma.user.findUnique({ where:{ id: userId } })
    if(!user || user.orgId !== admin.orgId)
      return res.status(404).json({ error:"User not found in your organization" })

    // Can't change own role
    if(userId === admin.userId && role)
      return res.status(400).json({ error:"Cannot change your own role" })

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(role && { role }),
        ...(status && { status }),
        ...(name && { name })
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        connected: true,
        updatedAt: true
      }
    })

    res.json({
      success: true,
      message: "User updated successfully",
      data: updated
    })
  } catch (err: any) {
    console.error('Update user error:', err)
    res.status(500).json({ error: err.message || "Failed to update user" })
  }
}


// ==========================
// REMOVE USER (Organization Admin)
// ==========================
export async function removeOrgUser(req:AuthenticatedRequest,res:Response){
  try {
    const admin = req.user!
    const { userId } = req.params

    if(!userId)
      return res.status(400).json({ error:"User ID required" })

    // Verify user belongs to same org
    const user = await prisma.user.findUnique({ where:{ id: userId } })
    if(!user || user.orgId !== admin.orgId)
      return res.status(404).json({ error:"User not found in your organization" })

    // Can't remove yourself
    if(userId === admin.userId)
      return res.status(400).json({ error:"Cannot remove yourself" })

    // Can't remove another admin
    if(user.role === 'ADMIN')
      return res.status(400).json({ error:"Cannot remove an admin user" })

    // Hard delete - permanently remove user
    const removed = await prisma.user.delete({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true
      }
    })

    res.json({
      success: true,
      message: "User permanently deleted successfully",
      data: removed
    })
  } catch (err: any) {
    console.error('Remove user error:', err)
    res.status(500).json({ error: err.message || "Failed to remove user" })
  }
}

// ==========================
// UPDATE PUSHOVER KEY
// ==========================
export async function updatePushoverKey(req: AuthenticatedRequest, res: Response) {
  try {
    const { pushoverUserKey } = req.body
    const userId = req.user?.userId

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" })
    }

    if (!pushoverUserKey || typeof pushoverUserKey !== 'string' || pushoverUserKey.trim() === '') {
      return res.status(400).json({ error: "Pushover user key is required" })
    }

    console.log(`📱 Updating Pushover key for user: ${userId}`)
    console.log(`   Key: ${pushoverUserKey.substring(0, 10)}...`)

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        pushoverUserKey: pushoverUserKey.trim(),
      },
      select: {
        id: true,
        email: true,
        name: true,
        pushoverUserKey: true,
      },
    })

    console.log(`✅ Pushover key updated successfully for: ${updatedUser.email}`)

    res.json({
      success: true,
      message: "Pushover key updated successfully",
      data: {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        pushoverConfigured: !!updatedUser.pushoverUserKey,
      },
    })
  } catch (err: any) {
    console.error('Update Pushover key error:', err)
    res.status(500).json({ error: err.message || "Failed to update Pushover key" })
  }
}

// ==========================
// ORGANIZATION ANALYTICS REPORT
// ==========================
export async function getOrgAnalyticsReport(req: AuthenticatedRequest, res: Response) {
  try {
    const admin = req.user!
    if (!admin || !admin.orgId) {
      return res.status(400).json({ error: "Missing org context - user or orgId not found in token" })
    }

    console.log(`📊 Generating analytics report for org: ${admin.orgId}`)

    // Get organization info
    const org = await prisma.organization.findUnique({
      where: { id: admin.orgId },
      select: { id: true, name: true, createdAt: true }
    })

    if (!org) {
      return res.status(404).json({ error: "Organization not found" })
    }

    // Get user statistics
    const users = await prisma.user.findMany({
      where: { orgId: admin.orgId },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        connected: true,
        pushoverUserKey: true,
        createdAt: true,
        integrations: {
          select: {
            id: true,
            provider: true,
            isActive: true,
            createdAt: true
          }
        }
      }
    })

    // Calculate analytics
    const totalUsers = users.length
    const adminCount = users.filter((u: any) => u.role === 'ADMIN').length
    const userCount = users.filter((u: any) => u.role === 'USER').length
    const activeUsers = users.filter((u: any) => u.status === 'ACTIVE').length
    const inactiveUsers = users.filter((u: any) => u.status === 'INACTIVE').length
    const connectedUsers = users.filter((u: any) => u.connected).length
    const pushoverConfiguredUsers = users.filter((u: any) => u.pushoverUserKey).length

    // Get email providers distribution
    const providersMap: Record<string, number> = {}
    users.forEach((u: any) => {
      u.integrations.forEach((integration: any) => {
        providersMap[integration.provider] = (providersMap[integration.provider] || 0) + 1
      })
    })

    // Get recent users (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const recentUsers = users.filter((u: any) => u.createdAt > sevenDaysAgo).length

    // Get activation rate
    const activationRate = totalUsers > 0 ? Math.round((connectedUsers / totalUsers) * 100) : 0

    // Get integration status
    const integrations = await prisma.integration.findMany({
      where: { orgId: admin.orgId },
      select: {
        id: true,
        provider: true,
        isActive: true,
        createdAt: true
      }
    })

    const activeIntegrations = integrations.filter((i: any) => i.isActive).length
    const totalIntegrations = integrations.length

    res.json({
      success: true,
      organization: {
        id: org.id,
        name: org.name,
        createdAt: org.createdAt
      },
      summary: {
        totalUsers,
        adminCount,
        userCount,
        activeUsers,
        inactiveUsers,
        connectedUsers,
        pushoverConfiguredUsers,
        activationRate: `${activationRate}%`,
        recentUsersLast7Days: recentUsers
      },
      integrations: {
        total: totalIntegrations,
        active: activeIntegrations,
        byProvider: providersMap
      },
      users: users.map((u: any) => ({
        id: u.id,
        email: u.email,
        name: u.email.split('@')[0],
        role: u.role,
        status: u.status,
        connected: u.connected,
        pushoverConfigured: !!u.pushoverUserKey,
        integrationCount: u.integrations.length,
        providers: u.integrations.map((i: any) => i.provider),
        createdAt: u.createdAt
      }))
    })
  } catch (err: any) {
    console.error('Analytics report error:', err)
    res.status(500).json({ error: err.message || "Failed to generate analytics report" })
  }
}

// ==========================
// PASSWORD RESET WITH OTP
// ==========================
export async function resetPasswordWithOTP(req: Request, res: Response) {
  try {
    const { email, sessionId, otp, newPassword, passwordConfirm } = req.body;

    // Validate required fields
    if (!email || !sessionId || !otp || !newPassword || !passwordConfirm) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }

    // Validate passwords match
    if (newPassword !== passwordConfirm) {
      return res.status(400).json({
        success: false,
        error: 'Passwords do not match'
      });
    }

    // Validate password length
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters'
      });
    }

    // Verify OTP
    const otpValid = verifyOTP(email, otp);
    if (!otpValid) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or expired OTP',
        remaining_attempts: 5 - (parseInt(sessionId.split('-')[1] || '0') || 0)
      });
    }

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update user password
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash }
    });

    // Clear OTP session
    clearOTPSession(email);

    console.log(`✅ Password reset successful for: ${email}`);

    res.json({
      success: true,
      message: 'Password reset successfully',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        role: updatedUser.role
      }
    });
  } catch (err: any) {
    console.error('❌ Password reset error:', err.message);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to reset password'
    });
  }
}
