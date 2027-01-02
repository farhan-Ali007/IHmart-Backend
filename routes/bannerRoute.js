const express = require("express");
const multer = require("multer");
const router = express.Router();
const BANNER_IMAGE_MIMES = new Set(["image/jpeg", "image/webp"]);

const upload = multer({
    dest: process.env.VERCEL ? "/tmp/uploads" : "uploads/",
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (BANNER_IMAGE_MIMES.has(file.mimetype)) {
            cb(null, true);
            return;
        }
        cb(new Error("Only JPG and WebP images are allowed."));
    },
});
const {
    isAuthorized,
    isAdmin,
    isStaff,
} = require("../middlewares/authMiddleware");
const {
    createBanner,
    getPublicBanners,
    getAdminBanners,
    updateBanner,
    deleteBanner,
} = require("../controllers/bannerController");

router.get("/list", getPublicBanners);
router.get("/admin/list", isAuthorized, isStaff, getAdminBanners);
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