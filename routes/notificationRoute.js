const express = require("express");
const router = express.Router();
const { isAuthorized, isAdmin } = require("../middlewares/authMiddleware");
const {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
} = require("../controllers/notificationController");

router.get("/", isAuthorized, isAdmin, getNotifications);
router.get("/unread-count", isAuthorized, isAdmin, getUnreadCount);
router.patch("/read-all", isAuthorized, isAdmin, markAllAsRead);
router.patch("/:id/read", isAuthorized, isAdmin, markAsRead);

module.exports = router;