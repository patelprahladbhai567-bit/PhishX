import { prisma } from './database/prisma'
import bcrypt from 'bcryptjs'

/**
 * Reset super admin password
 * Usage: npx ts-node src/reset-admin-password.ts
 */
async function resetAdminPassword() {
  try {
    console.log('🔑 Resetting Super Admin Password...\n')

    const email = 'susanpatel123@gmail.com'
    const newPassword = 'Prim@l4796'

    // Hash the new password
    const passwordHash = await bcrypt.hash(newPassword, 10)

    // Update the user
    const user = await prisma.user.update({
      where: { email },
      data: { passwordHash }
    })

    console.log('✅ Password reset successfully!')
    console.log('\n📊 Login Credentials:')
    console.log(`   Email: ${email}`)
    console.log(`   Password: ${newPassword}`)
    console.log(`   Role: ${user.role}`)
    console.log(`   User ID: ${user.id}\n`)

  } catch (error: any) {
    if (error.code === 'P2025') {
      console.error('\n❌ Error: User not found')
      console.log('   Please create the admin user first with: npm run db:setup')
    } else {
      console.error('\n❌ Error:', error.message)
    }
  } finally {
    await prisma.$disconnect()
  }
}

resetAdminPassword()
