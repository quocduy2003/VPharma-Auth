import { Request, Response } from 'express'
import prisma from '../libs/db'
import bcrypt from 'bcrypt'
export const authMe = async (req: Request, res: Response) => {
  try {
    const user = req.user
    return res.status(200).json({ user })
  } catch (error) {
    console.error('Error during auth-me:', error)
    return res.status(500).json({ message: 'Internal server error' })
  }
}

export const updateMe = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' })
    }

    const {
      displayName,
      phone,
      companyName,
      email
    } = req.body

    const updateData: any = {}

    if (displayName) updateData.displayName = displayName
    if (phone) updateData.phone = phone
    if (companyName) updateData.companyName = companyName

    if (email) {
      const exists = await prisma.user.findFirst({
        where: {
          email,
          NOT: { id: userId }
        }
      })

      if (exists) {
        return res.status(409).json({ message: 'Email already exists' })
      }

      updateData.email = email
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        username: true,
        email: true,
        phone: true,
        displayName: true,
        companyName: true,
        createdAt: true
      }
    })
    console.log('Updated user:', updatedUser)

    return res.status(200).json({
      message: 'Profile updated successfully',
      user: updatedUser
    })
  } catch (error) {
    console.error('Error during update-me:', error)
    return res.status(500).json({ message: 'Internal server error' })
  }
}

/**
 * PUT /auth/me/password
 * 👉 Đổi mật khẩu (bắt buộc password cũ)
 */
export const changePassword = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' })
    }

    const { oldPassword, newPassword } = req.body

    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        message: 'Old password and new password are required'
      })
    }

    const user = await prisma.user.findUnique({
      where: { id: userId }
    })

    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password)
    if (!isMatch) {
      return res.status(401).json({ message: 'The new password must be different from the old password' })
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10)

    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword }
    })

    // 🔥 Logout tất cả session
    await prisma.session.deleteMany({
      where: { userId }
    })

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: true,
      sameSite: 'none'
    })

    return res.status(200).json({
      message: 'Password changed successfully. Please login again.'
    })
  } catch (error) {
    console.error('Error during change password:', error)
    return res.status(500).json({ message: 'Internal server error' })
  }
}


export const test = async (req: Request, res: Response) => {
  return res.sendStatus(204)
}
