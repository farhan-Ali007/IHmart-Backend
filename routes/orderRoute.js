const express = require("express");
const router = express.Router();
const {
    isAuthorized,
    isAdmin,
    isStaff,
    optionalAuth,
} = require("../middlewares/authMiddleware");
const {
    createOrder,
    guestOrderLookup,
    getMyOrders,
    getAdminOrders,
    updateAdminOrderStatus,
    getOrderByNumber,
} = require("../controllers/orderController");

router.post("/", optionalAuth, createOrder);
router.post("/lookup", guestOrderLookup);
router.get("/my-orders", isAuthorized, getMyOrders);
router.get("/admin/list", isAuthorized, isStaff, getAdminOrders);
router.patch(
    "/admin/:id/status",
    isAuthorized,
    isAdmin,
    updateAdminOrderStatus
);
router.get("/:orderNumber", optionalAuth, getOrderByNumber);

module.exports = router;
