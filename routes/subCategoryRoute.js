const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ dest: process.env.VERCEL ? "/tmp/uploads" : "uploads/" });
const { createSub, getAllSubs, deleteSub, editSub, getSubCategoryBySlug } = require('../controllers/subCategoryController');
const { isAuthorized, isAdmin } = require('../middlewares/authMiddleware')

router.post('/create', isAuthorized, isAdmin, upload.single('image'), createSub);
router.get('/list', getAllSubs);
router.get('/:slug', getSubCategoryBySlug);
router.delete('/:id', isAuthorized, isAdmin, deleteSub);
router.put('/:id', isAuthorized, isAdmin, upload.single('image'), editSub);

module.exports = router;