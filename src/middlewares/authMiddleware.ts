import jwt from 'jsonwebtoken'
import prisma from '../libs/db'
import { User } from '../../generated/prisma/client'
import { Request, Response, NextFunction } from 'express'

export type SafeUser = Omit<User, 'password'>

declare module 'express' {
  interface Request {
    user?: SafeUser
  }
}
//authorization - verify who the user is
export const protectedRoute = async (req: Request, res: Response, next: NextFunction) => {
  try {
    //get token from header
    const authHeader = req.headers['authorization']
    const token = authHeader && authHeader.split(' ')[1]

    if (!token) {
      return res.status(401).json({ message: 'Access token not found' })
    }
    //confirm token
    jwt.verify(token, process.env.ACCESS_TOKEN_SECRET as string, async (err, decodedUser) => {
      if (err) {
        console.error(err)
        return res.status(403).json({ message: 'Access token expired or incorrect' })
      }
      //find user from token
      const user = await prisma.user.findUnique({
        where: { id: (decodedUser as any).userId },
        omit: {
          password: true
        }
      })

      if (!user) {
        return res.status(404).json({ message: 'User does not exist' })
      }

      //return user in req
      req.user = user
      next()
    })
  } catch (error) {
    console.error('Error while verifying jwt in auth middleware:', error)
    return res.status(500).json({ message: 'Unauthorized' })
  }
}
