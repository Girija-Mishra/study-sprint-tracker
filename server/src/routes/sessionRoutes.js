const express = require('express')
const {
  getSessions,
  createSession,
  updateSession,
  deleteSession,
} = require('../controllers/sessionController')
const authenticateUser = require('../middleware/authenticateUser')
const requireTrustedOrigin = require('../middleware/requireTrustedOrigin')

const router = express.Router()

router.use(requireTrustedOrigin, authenticateUser)
router.get('/', getSessions)
router.post('/', createSession)
router.put('/:id', updateSession)
router.delete('/:id', deleteSession)

module.exports = router
