import { Request, Response } from "../../types/express"
import { prisma } from "../../database/prisma"
import bcrypt from "bcrypt"
import { verifyMagicLink, useMagicLink } from "../../services/magic-link.service"
import { signToken } from "../../middlewares/auth"

// ==========================
// STEP 0: VERIFY EMAIL (Click Magic Link)
// ==========================
export async function verifyEmailAddress(req: Request, res: Response) {
  const { token } = req.body

  if (!token) {
    return res.status(400).json({ error: "Magic link token required" })
  }

  console.log(`\n✉️  === STEP 0: EMAIL VERIFICATION ===`)
  console.log(`🔐 Verifying magic link...`)

  // Verify magic link token
  const result = await verifyMagicLink(token)

  if (!result.valid) {
    console.log(`❌ Invalid or expired magic link`)
    return res.status(400).json({ error: result.error, valid: false })
  }

  const payload = result.payload!
  console.log(`✅ Magic link verified for user: ${payload.userId}`)

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    })

    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }

    console.log(`✅ Email verified: ${user.email}`)
    console.log(`✉️  === STEP 0 COMPLETE - Email is active and verified ===\n`)

    res.json({
      success: true,
      message: "Email verified successfully! Now set your password.",
      step: 0,
      nextStep: "Set password and Pushover key (Step 1)",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        orgId: user.orgId,
      },
    })
  } catch (error) {
    console.error(`❌ Email verification error:`, error)
    return res.status(500).json({ error: "Failed to verify email" })
  }
}

// ==========================
// STEP 1: SET PASSWORD & PUSHOVER KEY
// ==========================
export async function setPasswordAndPushover(req: Request, res: Response) {
  const { token, password, pushoverUserKey } = req.body

  if (!token || !password) {
    return res.status(400).json({ error: "Magic link token and password required" })
  }

  console.log(`\n🔐 === STEP 1: SET PASSWORD & PUSHOVER ===`)
  console.log(`🔑 Processing password setup...`)

  // Verify magic link
  const result = await verifyMagicLink(token)

  if (!result.valid) {
    console.log(`❌ Invalid magic link`)
    return res.status(400).json({ error: result.error, valid: false })
  }

  const payload = result.payload!
  console.log(`✅ Magic link verified for user: ${payload.userId}`)

  try {
    // Hash password
    const passwordHash = await bcrypt.hash(password, 10)

    console.log(`🔑 Password hashed successfully`)
    if (pushoverUserKey) {
      console.log(`📱 Pushover user key provided: ${pushoverUserKey.substring(0, 10)}...`)
      console.log(`   Length: ${pushoverUserKey.length} characters`)
    } else {
      console.log(`⚠️  No Pushover key provided (optional - can be added later)`)
    }

    // Update user - Set password and pushover key
    const user = await prisma.user.update({
      where: { id: payload.userId },
      data: {
        passwordHash,
        ...(pushoverUserKey && { pushoverUserKey }),
        connected: false, // Still needs to connect email service
      },
    })

    console.log(`✅ Password and Pushover key saved for: ${user.email}`)
    if (user.pushoverUserKey) {
      console.log(`📲 Pushover notifications configured`)
    }

    // Generate temporary JWT token (for Step 2 access)
    const tempToken = signToken({
      userId: user.id,
      orgId: user.orgId,
      role: (user.role as "ADMIN" | "USER"),
    })

    console.log(`🎫 Temporary JWT token generated`)
    console.log(`🔐 === STEP 1 COMPLETE - Ready to select email service ===\n`)

    res.json({
      success: true,
      message: "Password and Pushover key set successfully. Now select your email service.",
      token: tempToken,
      pushoverConfigured: !!user.pushoverUserKey,
      step: 1,
      nextStep: "Select email service (Gmail or Outlook) - Step 2",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        orgId: user.orgId,
      },
    })
  } catch (error) {
    console.error(`❌ Password setup error:`, error)
    return res.status(500).json({ error: "Failed to set password" })
  }
}

// ==========================
// STEP 2: CONNECT EMAIL SERVICE (Select Gmail/Outlook)
// ==========================
export async function connectEmailService(req: Request, res: Response) {
  const { token, provider, accessToken, refreshToken, email: providerEmail } = req.body
  
  if (!token || !provider || !accessToken) {
    return res.status(400).json({ error: "Token, provider, and accessToken required" })
  }

  console.log(`\n📧 === STEP 2: CONNECT EMAIL SERVICE ===`)
  console.log(`🔗 Setting up ${provider} integration...`)

  // Verify magic link to get userId
  const result = await verifyMagicLink(token)

  if (!result.valid) {
    console.log(`❌ Invalid or expired magic link`)
    return res.status(400).json({ error: result.error, valid: false })
  }

  const payload = result.payload!
  console.log(`✅ Magic link verified for user: ${payload.userId}`)

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    })

    if (!user) {
      console.log(`❌ User not found`)
      return res.status(404).json({ error: "User not found" })
    }

    if (!user.passwordHash) {
      console.log(`❌ User must set password first (Step 1)`)
      return res.status(400).json({ error: "Please set your password first (Step 1)" })
    }

    console.log(`👤 User found: ${user.email}`)

    // Create or update integration with OAuth tokens
    const integration = await prisma.integration.upsert({
      where: {
        userId_provider: {
          userId: user.id,
          provider: provider.toLowerCase(),
        },
      },
      create: {
        userId: user.id,
        orgId: user.orgId!,
        provider: provider.toLowerCase(),
        email: providerEmail,
        accessToken,
        refreshToken: refreshToken || null,
        isActive: true,
      },
      update: {
        accessToken,
        refreshToken: refreshToken || null,
        email: providerEmail,
        isActive: true,
        updatedAt: new Date(),
      },
    })

    console.log(`✅ ${provider} integration created/updated`)
    console.log(`📧 Provider email: ${providerEmail}`)

    // Mark user as FULLY CONNECTED (STEP 2 COMPLETE - FULL ACCESS)
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        connected: true, // ✅ NOW user has FULL access
      },
    })

    console.log(`✅ User marked as FULLY CONNECTED`)
    console.log(`🎉 FULL ACCESS GRANTED - Email sync will start automatically`)

    // Generate final session token (now with full access)
    const finalToken = signToken({
      userId: updatedUser.id,
      orgId: updatedUser.orgId,
      role: (updatedUser.role as "ADMIN" | "USER"),
    })

    console.log(`🎫 Final JWT token generated (full access)`)

    // Mark magic link as used (Step 2 complete)
    await useMagicLink(payload.jti)
    console.log(`✅ Magic link marked as used`)

    console.log(`📧 === STEP 2 COMPLETE - User FULLY CONNECTED ===\n`)

    res.json({
      success: true,
      message: "Email service connected! You now have full access to PhishX.",
      token: finalToken,
      step: 2,
      status: "FULLY_CONNECTED",
      integration: {
        id: integration.id,
        provider: integration.provider,
        email: integration.email,
        isActive: integration.isActive,
        connectedAt: integration.createdAt,
      },
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        role: updatedUser.role,
        connected: true,
        pushoverConfigured: !!updatedUser.pushoverUserKey,
      },
      autoFeatures: {
        emailSync: "Starts every 60 seconds",
        pushoverNotifications: !!updatedUser.pushoverUserKey ? "Enabled" : "Disabled",
        autoTickets: "Created for HIGH/CRITICAL emails",
      },
    })
  } catch (error) {
    console.error(`❌ Email service setup error:`, error)
    return res.status(500).json({ 
      error: "Failed to connect email service",
      details: error instanceof Error ? error.message : String(error)
    })
  }
}

// ==========================
// RESEND MAGIC LINK EMAIL
// ==========================
export async function resendMagicLink(req: Request, res: Response) {
  const { email } = req.body

  if (!email) {
    return res.status(400).json({ error: "Email required" })
  }

  try {
    console.log(`📧 Resend magic link for email: ${email}`)
    
    const user = await prisma.user.findUnique({ where: { email } })

    if (!user) {
      console.log(`❌ User not found: ${email}`)
      return res.status(404).json({ error: "User not found" })
    }

    console.log(`✅ Found user: ${user.email} (${user.id})`)

    // Check if user is already connected
    if (user.connected) {
      console.log(`⚠️  User already verified: ${email}`)
      return res.json({
        message: "User is already verified",
        connected: true,
      })
    }

    // Generate new magic link
    const { generateMagicLink } = await import("../../services/magic-link.service")
    const { sendMagicLinkEmail } = await import("../../services/email.service")

    const { link } = await generateMagicLink(user.id, user.orgId!, user.email)
    console.log(`🔗 Generated magic link: ${link.substring(0, 50)}...`)

    // Send email
    console.log(`📤 Sending magic link email to: ${email}`)
    const emailResult = await sendMagicLinkEmail(email, link, user.name || email)

    console.log(`📧 Email result:`, emailResult)

    if (!emailResult.success) {
      console.error(`❌ Email send failed:`, emailResult.error)
      return res.status(500).json({ error: "Failed to send email", details: emailResult.error })
    }

    console.log(`✅ Magic link email sent successfully to ${email}`)

    res.json({
      message: "Magic link resent to email",
      email,
      success: true,
    })
  } catch (error) {
    console.error(`❌ Resend magic link error:`, error)
    return res.status(500).json({ 
      error: "Failed to resend magic link",
      details: error instanceof Error ? error.message : String(error)
    })
  }
}
