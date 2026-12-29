const express = require("express");
const router = express.Router();
const multer = require("multer");
const upload = multer({ dest: process.env.VERCEL ? "/tmp/uploads" : "uploads/" });
const { isAuthorized, isAdmin } = require("../middlewares/authMiddleware.js");
const {
    createCategory,
    getAllCategories,
    deleteCategory,
    editCategory,
} = require("../controllers/categoryController.js");

router.post(
    "/create",
    isAuthorized,
    isAdmin,
    upload.single("image"),
    createCategory
);
router.get("/list", getAllCategories);
router.put("/:id", isAuthorized, isAdmin, upload.single("image"), editCategory);
router.delete("/:id", isAuthorized, isAdmin, deleteCategory);

module.exports = router;
