const Order = require("../models/orderModel");
const Product = require("../models/productModel");
const User = require("../models/authModel");

const ACTIVE_STATUSES = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
];

const getDashboardStats = async (req, res) => {
    try {
        const revenueMatch = { orderStatus: { $ne: "cancelled" } };

        const [
            statusBuckets,
            revenueAgg,
            recentOrders,
            customerCount,
            lowStockCount,
            outOfStockCount,
            salesByDay,
        ] = await Promise.all([
            Order.aggregate([
                {
                    $group: {
                        _id: "$orderStatus",
                        count: { $sum: 1 },
                    },
                },
            ]),
            Order.aggregate([
                { $match: revenueMatch },
                {
                    $group: {
                        _id: null,
                        totalSales: { $sum: "$totalAmount" },
                        orderCount: { $sum: 1 },
                    },
                },
            ]),
            Order.find({})
                .sort({ createdAt: -1 })
                .limit(10)
                .select(
                    "orderNumber orderStatus paymentStatus totalAmount customerDetails.name createdAt"
                ),
            User.countDocuments({ role: "user" }),
            Product.countDocuments({
                trackInventory: { $ne: false },
                status: "active",
                $expr: {
                    $and: [
                        { $gt: ["$stock", 0] },
                        { $lte: ["$stock", "$lowStockThreshold"] },
                    ],
                },
            }),
            Product.countDocuments({
                trackInventory: { $ne: false },
                status: "active",
                stock: 0,
            }),
            Order.aggregate([
                {
                    $match: {
                        ...revenueMatch,
                        createdAt: {
                            $gte: new Date(
                                Date.now() - 30 * 24 * 60 * 60 * 1000
                            ),
                        },
                    },
                },
                {
                    $group: {
                        _id: {
                            $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$createdAt",
                            },
                        },
                        sales: { $sum: "$totalAmount" },
                        orders: { $sum: 1 },
                    },
                },
                { $sort: { _id: 1 } },
            ]),
        ]);

        const countsByStatus = Object.fromEntries(
            statusBuckets.map((b) => [b._id, b.count])
        );

        const totalOrders = statusBuckets.reduce((sum, b) => sum + b.count, 0);
        const totalSales = revenueAgg[0]?.totalSales ?? 0;
        const payingOrders = revenueAgg[0]?.orderCount ?? 0;

        res.status(200).json({
            success: true,
            stats: {
                totalOrders,
                totalSales,
                payingOrders,
                customers: customerCount,
                ordersByStatus: {
                    pending: countsByStatus.pending ?? 0,
                    confirmed: countsByStatus.confirmed ?? 0,
                    processing: countsByStatus.processing ?? 0,
                    shipped: countsByStatus.shipped ?? 0,
                    delivered: countsByStatus.delivered ?? 0,
                    cancelled: countsByStatus.cancelled ?? 0,
                },
                activeOrders: ACTIVE_STATUSES.reduce(
                    (sum, status) => sum + (countsByStatus[status] ?? 0),
                    0
                ),
                inventory: {
                    lowStock: lowStockCount,
                    outOfStock: outOfStockCount,
                },
                recentOrders,
                salesOverview: salesByDay.map((row) => ({
                    date: row._id,
                    sales: row.sales,
                    orders: row.orders,
                })),
            },
        });
    } catch (error) {
        console.error("Error in getDashboardStats:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

module.exports = {
    getDashboardStats,
};