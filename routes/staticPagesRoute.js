const express = require("express");
const router = express.Router();
const {
    isAuthorized,
    isAdmin,
    isStaff,
} = require("../middlewares/authMiddleware");
const {
    getPublicStaticPage,
    getAdminStaticPages,
    updateAdminStaticPage,
} = require("../controllers/staticPagesController");

router.get("/public/:slug", getPublicStaticPage);
router.get("/", isAuthorized, isStaff, getAdminStaticPages);
router.patch("/:slug", isAuthorized, isAdmin, updateAdminStaticPage);

module.exports = router;