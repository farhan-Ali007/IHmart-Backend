const express = require("express");
const multer = require("multer");

const {
    isAuthorized,
    isAdmin,
    isStaff,
} = require("../middlewares/authMiddleware");
const {
    getProductReviews,
    createProductReview,
    getMyReviewForProduct,
} = require("../controllers/reviewController");
const {
    createProduct,
    getPublicCatalogMeta,
    getProductSearchSuggestions,
    getPublicProducts,
    getTrendingFeed,
    getNewArrivalsFeed,
    getBestsellersFeed,
    getAdminProducts,
    getProductBySlug,
    getRelatedProductsBySlug,
    getProductById,
    updateProduct,
    deleteProduct,
} = require("../controllers/productController");

const router = express.Router();

const PRODUCT_IMAGE_MIMES = new Set(["image/jpeg", "image/webp"]);

const upload = multer({
    dest: process.env.VERCEL ? "/tmp/uploads" : "uploads/",
    limits: { fileSize: 5 * 1024 * 1024, files: 10 },
    fileFilter: (_req, file, cb) => {
        if (PRODUCT_IMAGE_MIMES.has(file.mimetype)) {
            cb(null, true);
            return;
        }
        cb(new Error("Only JPG and WebP images are allowed."));
    },
});

router.get("/catalog-meta", getPublicCatalogMeta);
router.get("/search-suggest", getProductSearchSuggestions);
router.get("/list", getPublicProducts);
router.get("/feed/trending", getTrendingFeed);
router.get("/feed/new-arrivals", getNewArrivalsFeed);
router.get("/feed/bestsellers", getBestsellersFeed);
router.get("/slug/:slug/reviews", getProductReviews);
router.get("/slug/:slug/reviews/me", isAuthorized, getMyReviewForProduct);
router.post("/slug/:slug/reviews", isAuthorized, createProductReview);
router.get("/slug/:slug/related", getRelatedProductsBySlug);
router.get("/slug/:slug", getProductBySlug);

router.get("/admin/list", isAuthorized, isStaff, getAdminProducts);
router.get("/admin/:id", isAuthorized, isStaff, getProductById);
router.post(
    "/create",
    isAuthorized,
    isAdmin,
    upload.array("images", 10),
    createProduct
);
router.put(
    "/admin/:id",
    isAuthorized,
    isAdmin,
    upload.array("images", 10),
    updateProduct
);
router.delete("/admin/:id", isAuthorized, isAdmin, deleteProduct);

module.exports = router;