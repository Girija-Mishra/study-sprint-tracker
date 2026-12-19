const express = require('express')
const {
  getCurrentUser,
  login,
  logout,
  signup,
} = require('../controllers/authController')
const authenticateUser = require('../middleware/authenticateUser')
const requireTrustedOrigin = require('../middleware/requireTrustedOrigin')

const router = express.Router()

router.post('/signup', requireTrustedOrigin, signup)
router.post('/login', requireTrustedOrigin, login)
router.post('/logout', requireTrustedOrigin, authenticateUser, logout)
router.get('/me', authenticateUser, getCurrentUser)

module.exports = router
