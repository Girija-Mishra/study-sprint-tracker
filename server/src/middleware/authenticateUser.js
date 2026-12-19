const User = require('../models/User')
const { isJwtError, verifyToken } = require('../services/authService')

function sendUnauthorized(res) {
  return res.status(401).json({
    success: false,
    message: 'Authentication is required.',
  })
}

async function authenticateUser(req, res, next) {
  const token = req.cookies && req.cookies.studySprintToken

  if (!token) {
    return sendUnauthorized(res)
  }

  try {
    const payload = verifyToken(token)

    if (
      typeof payload.sub !== 'string' ||
      !Number.isInteger(payload.ver)
    ) {
      return sendUnauthorized(res)
    }

    const user = await User.findById(payload.sub).select('+tokenVersion')

    if (!user || user.tokenVersion !== payload.ver) {
      return sendUnauthorized(res)
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
    }

    return next()
  } catch (error) {
    if (isJwtError(error)) {
      return sendUnauthorized(res)
    }

    console.error('Authentication middleware failed:', error)
    return res.status(500).json({
      success: false,
      message: 'Could not verify authentication.',
    })
  }
}

module.exports = authenticateUser
