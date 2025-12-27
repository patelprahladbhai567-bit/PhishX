import { prisma } from './src/database/prisma'

async function getUserStats() {
  try {
    const totalUsers = await prisma.user.count()
    const activeUsers = await prisma.user.count({ where: { connected: true } })
    const inactiveUsers = totalUsers - activeUsers
    
    console.log('\n📊 USER STATISTICS:')
    console.log('=====================================')
    console.log(`✅ Total Users: ${totalUsers}`)
    console.log(`📱 Active Users: ${activeUsers}`)
    console.log(`⚠️  Inactive Users: ${inactiveUsers}`)
    console.log('=====================================\n')
    
    process.exit(0)
  } catch (err) {
    console.error('Error:', err)
    process.exit(1)
  }
}

getUserStats()
