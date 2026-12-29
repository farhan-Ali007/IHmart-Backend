const express = require('express')
const router = express.Router()
const { isAuthorized, isAdmin } = require('../middlewares/authMiddleware.js');
const { createTag, getAllTags, deleteTag, updateTag } = require('../controllers/tagController.js');

router.post('/create', isAuthorized, isAdmin, createTag)
router.get('/list', isAuthorized, getAllTags)
router.delete('/:id', isAuthorized, isAdmin, deleteTag)
router.put('/:id', isAuthorized, isAdmin, updateTag)

module.exports = router;