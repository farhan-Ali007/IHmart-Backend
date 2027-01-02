const express = require('express')
const router = express.Router()
const { isAuthorized, isAdmin, isStaff } = require("../middlewares/authMiddleware.js");
const { createTag, getAllTags, deleteTag, updateTag } = require('../controllers/tagController.js');

router.post('/create', isAuthorized, isAdmin, createTag)
router.get("/list", isAuthorized, isStaff, getAllTags);
router.delete('/:id', isAuthorized, isAdmin, deleteTag)
router.put('/:id', isAuthorized, isAdmin, updateTag)

module.exports = router;