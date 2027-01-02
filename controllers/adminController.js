const mongoose = require("mongoose");
const Order = require("../models/orderModel");
const Product = require("../models/productModel");
const User = require("../models/authModel");

const CUSTOMER_SELECT =
    "username email phone role status lastActive createdAt updatedAt";

const escapeRegex = (value) =>
    String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getAdminSearchSuggestions = async (req, res) => {
    try {
        const term = String(req.query.q || req.query.search || "").trim();
        const perType = Math.min(
            8,
            Math.max(1, parseInt(req.query.limit, 10) || 5)
        );

        if (term.length < 2) {
            return res.status(200).json({
                success: true,
                orders: [],
                products: [],
            });
        }

        const pattern = escapeRegex(term);

        const [orders, products] = await Promise.all([
            Order.find({
                $or: [
                    { orderNumber: { $regex: pattern, $options: "i" } },
                    { "customerDetails.phone": { $regex: pattern, $options: "i" } },
                    { "customerDetails.name": { $regex: pattern, $options: "i" } },
                ],
            })
                .sort({ createdAt: -1 })
                .limit(perType)
                .select(
                    "orderNumber customerDetails.name orderStatus totalAmount createdAt"
                )
                .lean(),
            Product.find({
                title: { $regex: pattern, $options: "i" },
            })
                .sort({ createdAt: -1 })
                .limit(perType)
                .select("title slug status stock")
                .lean(),
        ]);

        res.status(200).json({ success: true, orders, products });
    } catch (error) {
        console.error("Error in getAdminSearchSuggestions:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

/** Managers can list admins but must not see administrator email/phone. */
const redactAdminContactsForManager = (rows, viewerRole) => {
    if (viewerRole !== "manager") return rows;
    return rows.map((row) => {
        if (row.role !== "admin") return row;
        return {
            ...row,
            email: null,
            phone: null,
            emailHidden: true,
        };
    });
};

const attachOrderStats = async (users) => {
    if (!users.length) return users.map((u) => ({ ...u, orderCount: 0, totalSpent: 0 }));
    const ids = users.map((u) => u._id);
    const stats = await Order.aggregate([
        {
            $match: {
                customer: { $in: ids },
                orderStatus: { $ne: "cancelled" },
            },
        },
        {
            $group: {
                _id: "$customer",
                orderCount: { $sum: 1 },
                totalSpent: { $sum: "$totalAmount" },
            },
        },
    ]);
    const byId = new Map(stats.map((s) => [String(s._id), s]));
    return users.map((u) => {
        const row = byId.get(String(u._id));
        return {
            ...u,
            orderCount: row?.orderCount ?? 0,
            totalSpent: row?.totalSpent ?? 0,
        };
    });
};

const getAdminCustomers = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            100,
            Math.max(1, parseInt(req.query.limit, 10) || 20)
        );
        const skip = (page - 1) * limit;

        const filter = {};

        const role = String(req.query.role || "user").trim();
        if (role === "all") {
            /* no role filter — search entire directory */
        } else if (role === "user" || role === "admin" || role === "manager") {
            filter.role = role;
        } else {
            filter.role = "user";
        }

        if (req.query.status) {
            const status = String(req.query.status).trim();
            if (["active", "inactive", "suspended"].includes(status)) {
                filter.status = status;
            }
        }

        const search = String(req.query.search || "").trim();
        if (search) {
            const pattern = escapeRegex(search);
            filter.$or = [
                { username: { $regex: pattern, $options: "i" } },
                { email: { $regex: pattern, $options: "i" } },
                { phone: { $regex: pattern, $options: "i" } },
            ];
        }

        const staffFirst = role === "all";
        const roleRankSwitch = {
            $switch: {
                branches: [
                    { case: { $eq: ["$role", "admin"] }, then: 0 },
                    { case: { $eq: ["$role", "manager"] }, then: 1 },
                ],
                default: 2,
            },
        };

        const [rawUsers, total] = await Promise.all([
            staffFirst
                ? User.aggregate([
                      { $match: filter },
                      { $addFields: { roleRank: roleRankSwitch } },
                      { $sort: { roleRank: 1, createdAt: -1 } },
                      { $skip: skip },
                      { $limit: limit },
                      {
                          $project: {
                              roleRank: 0,
                              password: 0,
                              resetPasswordToken: 0,
                              resetPasswordExpires: 0,
                          },
                      },
                  ])
                : User.find(filter)
                      .sort({ createdAt: -1 })
                      .skip(skip)
                      .limit(limit)
                      .select(CUSTOMER_SELECT)
                      .lean(),
            User.countDocuments(filter),
        ]);

        let customers = await attachOrderStats(rawUsers);
        customers = redactAdminContactsForManager(
            customers,
            req.user?.role
        );

        res.status(200).json({
            success: true,
            customers,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit) || 1,
            },
        });
    } catch (error) {
        console.error("Error in getAdminCustomers:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getAdminCustomerById = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Invalid customer id." });
        }

        const user = await User.findById(id).select(CUSTOMER_SELECT).lean();
        if (!user) {
            return res.status(404).json({ message: "Customer not found." });
        }

        let [withStats] = await attachOrderStats([user]);
        [withStats] = redactAdminContactsForManager(
            [withStats],
            req.user?.role
        );

        const recentOrders = await Order.find({
            customer: id,
        })
            .sort({ createdAt: -1 })
            .limit(10)
            .select(
                "orderNumber orderStatus paymentStatus totalAmount createdAt customerDetails.name"
            )
            .lean();

        res.status(200).json({
            success: true,
            customer: withStats,
            recentOrders,
        });
    } catch (error) {
        console.error("Error in getAdminCustomerById:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

module.exports = {
    getAdminSearchSuggestions,
    getAdminCustomers,
    getAdminCustomerById,
};