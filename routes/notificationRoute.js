const express = require("express");
const router = express.Router();
const { isAuthorized, isStaff } = require("../middlewares/authMiddleware");
const {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
} = require("../controllers/notificationController");

router.get("/", isAuthorized, isStaff, getNotifications);
router.get("/unread-count", isAuthorized, isStaff, getUnreadCount);
router.patch("/read-all", isAuthorized, isStaff, markAllAsRead);
router.patch("/:id/read", isAuthorized, isStaff, markAsRead);

module.exports = router;