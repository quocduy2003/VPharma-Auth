import express from 'express'
import dotenv from 'dotenv'
import { connectDB } from './libs/db'
import authRouter from './routes/authRoute'
import userRouter from './routes/userRoute'
import cookieParser from 'cookie-parser'
import { protectedRoute } from './middlewares/authMiddleware'
import cors from 'cors'
import folderRouter from './routes/folderRoute'
import folderArticleRouter from './routes/folderArticleRoute'
dotenv.config()
const app = express()
const PORT = process.env.PORT || 5001

// Middleware to parse JSON requests
app.use(express.json())
app.use(cookieParser())
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }))
// public routes
app.use('/api/auth', authRouter)


//private route
app.use(protectedRoute)
app.use('/api/users', userRouter)
app.use('/api/folders', folderRouter);
app.use('/api/folders', folderArticleRouter);



connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`)
  })
})
