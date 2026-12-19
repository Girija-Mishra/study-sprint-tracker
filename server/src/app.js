const express = require('express')
const cors = require('cors')
const cookieParser = require('cookie-parser')
const authRoutes = require('./routes/authRoutes')
const sessionRoutes = require('./routes/sessionRoutes')
const friendRoutes = require('./routes/friendRoutes')
const studyGroupRoutes = require('./routes/studyGroupRoutes')
const notificationRoutes = require('./routes/notificationRoutes')
const productivityRoutes = require('./routes/productivityRoutes')
const sprintRoutes = require('./routes/sprintRoutes')

const app = express()

const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  : process.env.NODE_ENV === 'production'
    ? []
    : ['http://localhost:5173']

app.use(
  cors({
    origin(origin, callback) {
      callback(null, Boolean(origin && allowedOrigins.includes(origin)))
    },
    credentials: true,
  }),
)
app.use(express.json())
app.use(cookieParser())
app.use('/api/auth', authRoutes)
app.use('/api/sessions', sessionRoutes)
app.use('/api/friends', friendRoutes)
app.use('/api/groups', studyGroupRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/productivity', productivityRoutes)
app.use('/api', sprintRoutes)

app.get('/api/health', (request, response) => {
  response.json({
    success: true,
    message: 'Study Sprint Tracker API is running',
  })
})

module.exports = app