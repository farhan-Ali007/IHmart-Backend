const express = require("express");
const router = express.Router();
const { isAuthorized, isStaff } = require("../middlewares/authMiddleware");
const {
    getAdminSearchSuggestions,
    getAdminCustomers,
    getAdminCustomerById,
} = require("../controllers/adminController");

router.get("/search-suggest", isAuthorized, isStaff, getAdminSearchSuggestions);
router.get("/customers/list", isAuthorized, isStaff, getAdminCustomers);
router.get("/customers/:id", isAuthorized, isStaff, getAdminCustomerById);

module.exports = router;