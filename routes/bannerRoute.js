const express = require("express");
const multer = require("multer");
const router = express.Router();
const upload = multer({
    dest: process.env.VERCEL ? "/tmp/uploads" : "uploads/",
});
const { isAuthorized, isAdmin } = require("../middlewares/authMiddleware");
const {
    createBanner,
    getPublicBanners,
    getAdminBanners,
    updateBanner,
    deleteBanner,
} = require("../controllers/bannerController");

router.get("/list", getPublicBanners);
router.get("/admin/list", isAuthorized, isAdmin, getAdminBanners);
router.post(
    "/create",
    isAuthorized,
    isAdmin,
    upload.single("image"),
    createBanner
);
router.put(
    "/:id",
    isAuthorized,
    isAdmin,
    upload.single("image"),
    updateBanner
);
router.delete("/:id", isAuthorized, isAdmin, deleteBanner);

module.exports = router;