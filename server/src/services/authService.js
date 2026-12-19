const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')

const TOKEN_LIFETIME_SECONDS = 24 * 60 * 60
const BCRYPT_ROUNDS = 12

function getJwtSecret() {
  const secret = process.env.JWT_SECRET

  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 bytes.')
  }

  return secret
}

function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS)
}

function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash)
}

function createToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      ver: user.tokenVersion || 0,
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: TOKEN_LIFETIME_SECONDS,
    },
  )
}

function verifyToken(token) {
  return jwt.verify(token, getJwtSecret(), {
    algorithms: ['HS256'],
  })
}

function isJwtError(error) {
  return ['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(
    error.name,
  )
}

module.exports = {
  TOKEN_LIFETIME_SECONDS,
  createToken,
  getJwtSecret,
  hashPassword,
  isJwtError,
  verifyPassword,
  verifyToken,
}
