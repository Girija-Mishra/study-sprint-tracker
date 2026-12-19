const express = require('express')
const {
  carryOverTasks,
  createSprint,
  createTask,
  deleteSprint,
  deleteTask,
  getSprints,
  getTasks,
  updateSprint,
  updateTask,
} = require('../controllers/sprintController')
const authenticateUser = require('../middleware/authenticateUser')
const requireTrustedOrigin = require('../middleware/requireTrustedOrigin')

const router = express.Router()

router.use(requireTrustedOrigin, authenticateUser)
router.get('/sprints', getSprints)
router.post('/sprints', createSprint)
router.patch('/sprints/:id', updateSprint)
router.delete('/sprints/:id', deleteSprint)
router.post('/sprints/:id/carry-over', carryOverTasks)
router.get('/tasks', getTasks)
router.post('/tasks', createTask)
router.patch('/tasks/:id', updateTask)
router.delete('/tasks/:id', deleteTask)

module.exports = router
