import bcrypt from 'bcrypt'
import { Request, Response } from 'express'
import prisma from '../libs/db'
import jwt from 'jsonwebtoken'
import cryto from 'crypto'

const ACCESS_TOKEN_TTL = '120m'
const REFRESH_TOKEN_TTL = 14 * 24 * 60 * 60 * 1000 // 14 days in milliseconds

export const signUp = async (req: Request, res: Response) => {
  // Logic for user sign-up
  try {
    const { username, email, password, phone, displayName, companyName } = req.body

    if (!username || !displayName || !password || !companyName || !phone) {
      return res.status(400).json({
        message: 'Username, displayName, companyName, phone and password are required'
      })
    }

    //Check username or email exist
    const dulicate = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] }
    })
    if (dulicate) {
      return res.status(409).json({ message: 'Username or email already exists' })
    }

    // Hash password\
    const hashedPassword = await bcrypt.hash(password, 10) // salt rounds = 10

    // Create user in the database
    const newUser =await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        phone,
        displayName,
        companyName
      }
    })

    await prisma.folder.create({
      data: {
        name: "Lưu trữ chung",
        userId: newUser.id,
        parentId: null
      }
    })

    //Return
    return res.sendStatus(204)
  } catch (error) {
    console.error('Error during sign-up:', error)
    return res.status(500).json({ message: 'Internal server error' })
  }
}

export const signIn = async (req: Request, res: Response) => {
  try {
    //get input
    const { username, password } = req.body
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required' })
    }

    //get hashed password from db
    const user = await prisma.user.findUnique({
      where: { username }
    })

    if (!user) {
      return res.status(401).json({ message: 'Invalid username or password' })
    }

    // Compare passwords
    const isPasswordValid = await bcrypt.compare(password, user.password)
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid username or password' })
    }

    //if match, create jwt token
    const accessToken = jwt.sign(
      { userId: user.id, username: user.username },
      process.env.ACCESS_TOKEN_SECRET as string,
      { expiresIn: ACCESS_TOKEN_TTL }
    )

    //create refresh token
    const refreshToken = cryto.randomBytes(64).toString('hex')

    //crearte new session save refresh token
    await prisma.session.create({
      data: {
        userId: user.id,
        refreshToken,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL)
      }
    })

    //return refresh token in cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none', //backend, fontend deloyed on different domain
      maxAge: REFRESH_TOKEN_TTL
    })
    return res.status(200).json({
      message: `User ${user.username} signed in successfully`,
      accessToken
    })
  } catch (error) {
    console.error('Error during sign-in:', error)
    return res.status(500).json({ message: 'Internal server error' })
  }
}

export const signOut = async (req: Request, res: Response) => {
  try {
    //get refresh token from cookie
    const token = req.cookies?.refreshToken
    if (token) {
      //delete session in Session table
      await prisma.session.delete({
        where: { refreshToken: token }
      })
      res.clearCookie('refreshToken', {})
      //delete cookie in client
    }
    return res.sendStatus(204)
  } catch (error) {
    console.error('Error during sign-out:', error)
    return res.status(500).json({ message: 'Internal server error' })
  }

}

//tạo acess token mới từ refresh token
export const refreshToken = async (req: Request, res: Response) => {
  console.log("Refresh token called", refreshToken);
  try {
    //lấy refresh token từ cookie
    const token = req.cookies?.refreshToken
    if (!token) {
      return res.status(401).json({ message: 'Refresh token not found' })
    }

    //so với token trong db
    const session = await prisma.session.findUnique({
      where: { refreshToken: token }
    })
    if (!session) {
      return res.status(401).json({ message: 'Invalid refresh token or expired' })
    }

    //kiểm tra hết hạn
    if(session.expiresAt < new Date()){
      return res.status(401).json({ message: 'Token has expired' })
    }

    //tạo access token mới
    const accessToken = jwt.sign(
      { userId: session.userId }, process.env.ACCESS_TOKEN_SECRET as string, { expiresIn: ACCESS_TOKEN_TTL }
    )

    //trả về
    return res.status(200).json({ accessToken })

  } catch (error) {
    console.error('Error during token refresh:', error)
    return res.status(500).json({ message: 'Internal server error' })
  }
}
