const express = require('express')
const {
  createGroup,
  getGroup,
  getGroups,
  inviteFriend,
  joinGroup,
  leaveGroup,
  removeMember,
  rotateInviteCode,
  streamPresence,
  updatePresence,
} = require('../controllers/studyGroupController')
const {
  endFocusTimer,
  pauseFocusTimer,
  resumeFocusTimer,
  startFocusTimer,
} = require('../controllers/focusTimerController')
const authenticateUser = require('../middleware/authenticateUser')
const requireTrustedOrigin = require('../middleware/requireTrustedOrigin')

const router = express.Router()

router.use(requireTrustedOrigin, authenticateUser)
router.get('/presence/events', streamPresence)
router.post('/join', joinGroup)
router.get('/', getGroups)
router.post('/', createGroup)
router.post('/:groupId/invite-code', rotateInviteCode)
router.post('/:groupId/friends/:friendId', inviteFriend)
router.delete('/:groupId/members/:memberId', removeMember)
router.delete('/:groupId/leave', leaveGroup)
router.patch('/:groupId/presence', updatePresence)
router.post('/:groupId/focus-timer/start', startFocusTimer)
router.post('/:groupId/focus-timer/pause', pauseFocusTimer)
router.post('/:groupId/focus-timer/resume', resumeFocusTimer)
router.post('/:groupId/focus-timer/end', endFocusTimer)
router.get('/:groupId', getGroup)

module.exports = router
