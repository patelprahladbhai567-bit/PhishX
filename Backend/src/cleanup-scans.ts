import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function cleanupEmailScans() {
  try {
    console.log('🧹 Starting email scan cleanup...')

    // Delete all email scans
    const deleted = await prisma.emailScan.deleteMany({})

    console.log(`✅ Deleted ${deleted.count} email scan records`)

    // Show remaining count
    const remaining = await prisma.emailScan.count()
    console.log(`📊 Remaining email scans: ${remaining}`)

    console.log('✨ Cleanup completed!')
  } catch (error) {
    console.error('❌ Error during cleanup:', error)
  } finally {
    await prisma.$disconnect()
  }
}

cleanupEmailScans()
