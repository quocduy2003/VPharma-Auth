import express from 'express'
import { authMe, changePassword, updateMe } from '../controllers/userControllers'

const router = express.Router()

router.get('/me', authMe)

router.patch('/me', updateMe) 

router.patch('/me/password', changePassword)
export default router
