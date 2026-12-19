const express = require('express')
const {
  getProductivity,
  getLeaderboard,
  recordPomodoroCompletion,
  updateLeaderboardPreference,
  updateDailyGoal,
} = require('../controllers/productivityController')
const authenticateUser = require('../middleware/authenticateUser')
const requireTrustedOrigin = require('../middleware/requireTrustedOrigin')

const router = express.Router()

router.use(requireTrustedOrigin, authenticateUser)
router.get('/', getProductivity)
router.get('/leaderboard', getLeaderboard)
router.patch('/goal', updateDailyGoal)
router.patch('/leaderboard-preference', updateLeaderboardPreference)
router.post('/pomodoros', recordPomodoroCompletion)

module.exports = router
