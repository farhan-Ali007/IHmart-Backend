const express = require("express");
const router = express.Router();
const {
    isAuthorized,
    isAdmin,
    isStaff,
} = require("../middlewares/authMiddleware");
const {
    getPublicSettings,
    getAdminSettings,
    updateSettings,
} = require("../controllers/settingsController");

router.get("/public", getPublicSettings);
router.get("/", isAuthorized, isStaff, getAdminSettings);
router.patch("/", isAuthorized, isAdmin, updateSettings);

module.exports = router;