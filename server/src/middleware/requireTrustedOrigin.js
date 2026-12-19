function getAllowedOrigins() {
  if (process.env.CLIENT_ORIGIN) {
    return process.env.CLIENT_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  }

  if (process.env.NODE_ENV === 'production') {
    return []
  }

  return ['http://localhost:5173']
}

function requireTrustedOrigin(req, res, next) {
  const origin = req.get('origin')

  if (
    origin &&
    !getAllowedOrigins().includes(origin)
  ) {
    return res.status(403).json({
      success: false,
      message: 'Request origin is not allowed.',
    })
  }

  return next()
}

module.exports = requireTrustedOrigin
