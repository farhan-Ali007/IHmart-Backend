const express = require('express')
const { isAuthorized, isAdmin } = require('../middlewares/authMiddleware.js')
const {
    signup,
    login,
    logout,
    getCurrentUser,
    getAllUsers,
    updateUserRole,
    deleteUser,
    updateUserStatus,
    updateLastActive,
    forgotPassword,
    resetPassword,
    changePassword,
} = require("../controllers/authController.js");
const router = express.Router()


router.post("/signup", signup);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.patch("/change-password", isAuthorized, changePassword);
router.post("/logout", logout);
/** @deprecated Prefer POST — GET can be cached and skip Set-Cookie clear in production. */
router.get("/logout", logout);
router.get("/current", isAuthorized, getCurrentUser);
router.get('/list', isAuthorized, isAdmin, getAllUsers)
router.put('/update-role/:id', isAuthorized, isAdmin, updateUserRole)
router.put('/update-status/:id', isAuthorized, isAdmin, updateUserStatus)
router.patch('/last-active', isAuthorized, updateLastActive)
router.delete('/:id', isAuthorized, isAdmin, deleteUser);

module.exports = router;