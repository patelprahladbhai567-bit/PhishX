import { prisma } from './database/prisma'
import bcrypt from 'bcryptjs'

async function createAdminUser() {
  try {
    console.log('🌱 Creating SUPER_ADMIN user...')

    // Get or create PhishX Admin organization
    let adminOrg = await prisma.organization.findFirst({
      where: { name: 'PhishX Admin' }
    })

    if (!adminOrg) {
      console.log('📋 Creating PhishX Admin organization...')
      adminOrg = await prisma.organization.create({
        data: {
          name: 'PhishX Admin',
          status: 'ACTIVE'
        }
      })
      console.log(`✅ Organization created: ${adminOrg.name}`)
    }

    // Create SUPER_ADMIN user
    const superAdminUser = await prisma.user.create({
      data: {
        email: 'susanpatel123@gmail.com',
        name: 'Susan Patel',
        passwordHash: await bcrypt.hash('Prim@l4796', 10),
        role: 'SUPER_ADMIN',
        orgId: adminOrg.id,
        status: 'ACTIVE',
        connected: false
      }
    }).catch(async (err: any) => {
      if (err.code === 'P2002') {
        console.log('⚠️  User already exists, updating...')
        return await prisma.user.update({
          where: { email: 'susanpatel123@gmail.com' },
          data: {
            passwordHash: await bcrypt.hash('Prim@l4796', 10),
            role: 'SUPER_ADMIN',
            orgId: adminOrg.id
          }
        })
      }
      throw err
    })

    console.log(`✅ SUPER_ADMIN created: ${superAdminUser.email}`)
    console.log(`📊 Login credentials:`)
    console.log(`   Email: susanpatel123@gmail.com`)
    console.log(`   Password: Prim@l4796`)
    console.log(`   Role: SUPER_ADMIN`)
    console.log(`   Organization: ${adminOrg.name} (${adminOrg.id})`)

  } catch (error: any) {
    console.error('❌ Error:', error.message)
  } finally {
    await prisma.$disconnect()
  }
}

createAdminUser()
