const User = require('../models/User')
const {
  createToken,
  hashPassword,
  verifyPassword,
} = require('../services/authService')

const COOKIE_NAME = 'studySprintToken'
const PASSWORD_MIN_LENGTH = 8
const PASSWORD_MAX_BYTES = 72
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const usernamePattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,29}$/

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api',
  }
}

function sendInvalidInput(res, errors) {
  return res.status(400).json({
    success: false,
    message: 'Please check the submitted information.',
    data: { errors },
  })
}

function getSignupErrors(body) {
  const errors = []

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return ['Request body must be an object.']
  }

  if (typeof body.name !== 'string' || !body.name.trim()) {
    errors.push('Name is required.')
  } else if (body.name.trim().length > 100) {
    errors.push('Name must be 100 characters or fewer.')
  }

  if (
    body.username !== undefined &&
    (typeof body.username !== 'string' ||
      !usernamePattern.test(body.username.trim()))
  ) {
    errors.push('Username must be 3 to 30 characters and use letters, numbers, dots, underscores, or hyphens.')
  }

  if (typeof body.email !== 'string' || !emailPattern.test(body.email.trim())) {
    errors.push('A valid email address is required.')
  } else if (body.email.trim().length > 254) {
    errors.push('Email must be 254 characters or fewer.')
  }

  if (
    typeof body.password !== 'string' ||
    body.password.length < PASSWORD_MIN_LENGTH ||
    Buffer.byteLength(body.password, 'utf8') > PASSWORD_MAX_BYTES
  ) {
    errors.push(
      `Password must be at least ${PASSWORD_MIN_LENGTH} characters and no more than ${PASSWORD_MAX_BYTES} UTF-8 bytes.`,
    )
  }

  return errors
}

function getLoginErrors(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return ['Request body must be an object.']
  }

  if (
    typeof body.email !== 'string' ||
    !emailPattern.test(body.email.trim()) ||
    typeof body.password !== 'string' ||
    !body.password ||
    Buffer.byteLength(body.password, 'utf8') > PASSWORD_MAX_BYTES
  ) {
    return ['Email and password are required.']
  }

  return []
}

function sendServerError(res, message, error) {
  console.error(message, error)
  return res.status(500).json({
    success: false,
    message,
  })
}

async function signup(req, res) {
  const errors = getSignupErrors(req.body)

  if (errors.length) {
    return sendInvalidInput(res, errors)
  }

  try {
    const email = req.body.email.trim().toLowerCase()
    const passwordHash = await hashPassword(req.body.password)
    const user = await User.create({
      name: req.body.name.trim(),
      ...(req.body.username
        ? { username: req.body.username.trim().toLowerCase() }
        : {}),
      email,
      passwordHash,
    })

    const token = createToken(user)
    res.cookie(COOKIE_NAME, token, {
      ...getCookieOptions(),
      maxAge: 24 * 60 * 60 * 1000,
    })

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      data: { user: user.toJSON() },
    })
  } catch (error) {
    if (error.code === 11000) {
      if (error.keyPattern?.username) {
        return res.status(409).json({
          success: false,
          message: 'That username is already taken.',
        })
      }
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      })
    }

    return sendServerError(res, 'Could not create account.', error)
  }
}

async function login(req, res) {
  const errors = getLoginErrors(req.body)

  if (errors.length) {
    return sendInvalidInput(res, errors)
  }

  try {
    const email = req.body.email.trim().toLowerCase()
    const user = await User.findOne({ email }).select('+passwordHash +tokenVersion')

    if (
      !user ||
      !(await verifyPassword(req.body.password, user.passwordHash))
    ) {
      return res.status(401).json({
        success: false,
        message: 'Email or password is incorrect.',
      })
    }

    const token = createToken(user)
    res.cookie(COOKIE_NAME, token, {
      ...getCookieOptions(),
      maxAge: 24 * 60 * 60 * 1000,
    })

    return res.json({
      success: true,
      message: 'Logged in successfully.',
      data: { user: user.toJSON() },
    })
  } catch (error) {
    return sendServerError(res, 'Could not log in.', error)
  }
}

async function logout(req, res) {
  try {
    await User.findByIdAndUpdate(req.user.id, {
      $inc: { tokenVersion: 1 },
    })
    res.clearCookie(COOKIE_NAME, getCookieOptions())

    return res.json({
      success: true,
      message: 'Logged out successfully.',
    })
  } catch (error) {
    return sendServerError(res, 'Could not log out.', error)
  }
}

function getCurrentUser(req, res) {
  return res.json({
    success: true,
    message: 'Current user retrieved successfully.',
    data: { user: req.user },
  })
}

module.exports = {
  getCurrentUser,
  getLoginErrors,
  getSignupErrors,
  login,
  logout,
  signup,
}
