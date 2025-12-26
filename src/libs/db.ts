import prisma from './prisma'

export async function connectDB() {
  try {
    await prisma.$connect()
    console.log('Database connected successfully!')
  } catch (error) {
    console.error('Database connection failed:', error)
    process.exit(1) // optional: dừng server khi DB lỗi
  }
}

export default prisma
