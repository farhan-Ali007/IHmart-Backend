const express = require('express')
const { isAuthorized, isAdmin } = require('../middlewares/authMiddleware.js')
const { signup, login, logout, getCurrentUser, getAllUsers, updateUserRole, deleteUser, updateUserStatus, updateLastActive } = require('../controllers/authController.js')
const router = express.Router()


router.post('/signup', signup)
router.post('/login', login)
router.get('/logout', logout)
router.get('/current', isAuthorized, getCurrentUser)
router.get('/list', isAuthorized, isAdmin, getAllUsers)
router.put('/update-role/:id', isAuthorized, isAdmin, updateUserRole)
router.put('/update-status/:id', isAuthorized, isAdmin, updateUserStatus)
router.patch('/last-active', isAuthorized, updateLastActive)
router.delete('/:id', isAuthorized, isAdmin, deleteUser);

module.exports = router;