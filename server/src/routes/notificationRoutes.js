const express = require('express')
const {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} = require('../controllers/notificationController')
const authenticateUser = require('../middleware/authenticateUser')
const requireTrustedOrigin = require('../middleware/requireTrustedOrigin')

const router = express.Router()

router.use(requireTrustedOrigin, authenticateUser)
router.get('/', getNotifications)
router.patch('/read-all', markAllNotificationsRead)
router.patch('/:notificationId/read', markNotificationRead)

module.exports = router
