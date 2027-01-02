const express = require("express");
const router = express.Router();
const { isAuthorized, isStaff } = require("../middlewares/authMiddleware");
const { getDashboardStats } = require("../controllers/dashboardController");

router.get("/stats", isAuthorized, isStaff, getDashboardStats);

module.exports = router;