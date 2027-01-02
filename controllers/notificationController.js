const Notification = require("../models/notificationModel");

const noStore = (res) => {
    res.set(
        "Cache-Control",
        "private, no-store, no-cache, must-revalidate"
    );
};

const getNotifications = async (req, res) => {
    try {
        noStore(res);
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            50,
            Math.max(1, parseInt(req.query.limit, 10) || 20)
        );
        const skip = (page - 1) * limit;

        const filter = {};
        if (req.query.unread === "true") {
            filter.isRead = false;
        }

        const [notifications, total] = await Promise.all([
            Notification.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate("relatedOrder", "orderNumber orderStatus totalAmount")
                .populate("relatedProduct", "title slug stock"),
            Notification.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            notifications,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit) || 1,
            },
        });
    } catch (error) {
        console.error("Error in getNotifications:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getUnreadCount = async (req, res) => {
    try {
        noStore(res);
        const count = await Notification.countDocuments({ isRead: false });
        res.status(200).json({ success: true, count });
    } catch (error) {
        console.error("Error in getUnreadCount:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const markAsRead = async (req, res) => {
    try {
        const notification = await Notification.findByIdAndUpdate(
            req.params.id,
            { isRead: true },
            { returnDocument: "after" }
        );

        if (!notification) {
            return res.status(404).json({ message: "Notification not found." });
        }

        res.status(200).json({ success: true, notification });
    } catch (error) {
        console.error("Error in markAsRead:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const markAllAsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            { isRead: false },
            { $set: { isRead: true } }
        );
        res.status(200).json({ success: true, message: "All notifications marked as read." });
    } catch (error) {
        console.error("Error in markAllAsRead:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

module.exports = {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
};