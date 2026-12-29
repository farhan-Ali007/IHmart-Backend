const express = require('express')
const router = express.Router()
const multer = require('multer')
const upload = multer({ dest: process.env.VERCEL ? '/tmp/uploads' : 'uploads/' })
const { isAuthorized, isAdmin } = require(`../middlewares/authMiddleware.js`)
const { createBrand, getAllBrands, updateBrand, deleteBrand, getBrandBySlug } = require('../controllers/brandController.js')

router.post('/create', isAuthorized, isAdmin, upload.single('logo'), createBrand)
router.get('/list', getAllBrands)
router.get('/:slug', getBrandBySlug)
router.put('/:id', isAuthorized, isAdmin, upload.single('logo'), updateBrand)
router.delete('/:id', isAuthorized, isAdmin, deleteBrand)

module.exports = router;