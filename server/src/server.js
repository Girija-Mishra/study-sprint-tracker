require('dotenv').config()

const app = require('./app')
const mongoose = require('mongoose')
const connectDB = require('./config/db')

const PORT = process.env.PORT || 5000

async function startServer() {
  try {
    await connectDB()

    if (mongoose.connection.readyState !== 1) {
      throw new Error('Database connection was not established')
    }

    app.listen(PORT, () => {
      console.log(`Study Sprint Tracker API is running on port ${PORT}`)
    })
  } catch (error) {
    console.error('Could not start the server:', error.message)
  }
}

startServer()