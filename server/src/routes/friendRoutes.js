const express = require('express')
const {
  acceptRequest,
  getFriends,
  removeFriend,
  removeRequest,
  searchUsers,
  sendRequest,
} = require('../controllers/friendController')
const authenticateUser = require('../middleware/authenticateUser')
const requireTrustedOrigin = require('../middleware/requireTrustedOrigin')

const router = express.Router()

router.use(requireTrustedOrigin, authenticateUser)
router.get('/search', searchUsers)
router.get('/', getFriends)
router.post('/requests', sendRequest)
router.post('/requests/:requestId/accept', acceptRequest)
router.delete('/requests/:requestId', removeRequest)
router.delete('/:friendId', removeFriend)

module.exports = router
