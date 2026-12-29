const express = require("express");
const router = express.Router();
const { isAuthorized, isAdmin } = require("../middlewares/authMiddleware");
const { getDashboardStats } = require("../controllers/dashboardController");

router.get("/stats", isAuthorized, isAdmin, getDashboardStats);

module.exports = router;