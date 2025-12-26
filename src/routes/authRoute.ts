import express from 'express'
import { refreshToken, signUp } from '../controllers/authController'
import { signIn } from '../controllers/authController'
import { signOut } from '../controllers/authController'

const router = express.Router()

router.post('/signup', signUp)

router.post('/signin', signIn)

router.post('/signout', signOut)

router.post('/refresh', refreshToken) 

export default router
