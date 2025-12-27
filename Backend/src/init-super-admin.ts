import { prisma } from './database/prisma'
import bcrypt from 'bcryptjs'

/**
 * Initialize Super Admin user for the system
 * Run this script once to create the first super admin
 * Usage: npx ts-node src/init-super-admin.ts
 */
async function initializeSuperAdmin() {
  try {
    console.log('🌱 Initializing Super Admin...\n')

    // Step 1: Create/verify PhishX Admin organization
    console.log('📋 Step 1: Ensuring PhishX Admin organization exists...')
    let adminOrg = await prisma.organization.findFirst({
      where: { name: 'PhishX Admin' }
    })

    if (!adminOrg) {
      console.log('   Creating PhishX Admin organization...')
      adminOrg = await prisma.organization.create({
        data: {
          name: 'PhishX Admin',
          status: 'ACTIVE'
        }
      })
      console.log(`   ✅ Organization created: ${adminOrg.id}`)
    } else {
      console.log(`   ✅ Organization already exists: ${adminOrg.id}`)
    }

    // Step 2: Check if any super admin exists
    console.log('\n📋 Step 2: Checking for existing super admin users...')
    const existingAdmins = await prisma.user.findMany({
      where: { role: 'SUPER_ADMIN' },
      select: {
        id: true,
        email: true,
        name: true,
        status: true
      }
    })

    if (existingAdmins.length > 0) {
      console.log(`   ✅ Found ${existingAdmins.length} existing super admin(s):`)
      existingAdmins.forEach((admin: any) => {
        console.log(`      • ${admin.email} (${admin.name}) - ${admin.status}`)
      })
      console.log('\n✅ Super admin initialization complete!')
      return
    }

    // Step 3: Create default super admin
    console.log('\n📋 Step 3: Creating default super admin...')
    const email = 'susanpatel123@gmail.com'
    const password = 'Prim@l4796'
    const name = 'Susan Patel'

    const passwordHash = await bcrypt.hash(password, 10)
    const superAdmin = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: 'SUPER_ADMIN',
        orgId: adminOrg.id,
        status: 'ACTIVE',
        connected: false
      }
    })

    console.log(`   ✅ Super admin created successfully!\n`)
    console.log('📊 Login Credentials:')
    console.log(`   Email: ${email}`)
    console.log(`   Password: ${password}`)
    console.log(`   Role: SUPER_ADMIN`)
    console.log(`   Organization: ${adminOrg.name}`)
    console.log(`   User ID: ${superAdmin.id}\n`)

  } catch (error: any) {
    if (error.code === 'P2002') {
      console.error('\n❌ Error: Email already exists in database')
      console.log('   This user has already been created.')
      console.log('\n   If you need to reset the password, use the admin dashboard or update manually.')
    } else {
      console.error('\n❌ Error:', error.message)
    }
  } finally {
    await prisma.$disconnect()
  }
}

initializeSuperAdmin()
