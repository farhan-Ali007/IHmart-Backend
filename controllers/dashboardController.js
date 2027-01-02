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

const VALID_CHART_RANGES = new Set(["today", "7d", "30d", "year"]);

const parseChartRange = (raw) => {
    const value = String(raw || "30d").trim().toLowerCase();
    return VALID_CHART_RANGES.has(value) ? value : "30d";
};

/** Chart window: start (inclusive), end (now), Mongo $dateToString format for buckets. */
const getChartWindow = (range) => {
    const end = new Date();
    const start = new Date(end);

    if (range === "today") {
        start.setHours(0, 0, 0, 0);
        return { start, end, dateFormat: "%H:00" };
    }
    if (range === "7d") {
        start.setDate(start.getDate() - 6);
        start.setHours(0, 0, 0, 0);
        return { start, end, dateFormat: "%Y-%m-%d" };
    }
    if (range === "year") {
        start.setFullYear(start.getFullYear() - 1);
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        return { start, end, dateFormat: "%Y-%m" };
    }
    // 30d default — 30 calendar days including today
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    return { start, end, dateFormat: "%Y-%m-%d" };
};

const buildSalesPipeline = (revenueMatch, window) => [
    {
        $match: {
            ...revenueMatch,
            createdAt: { $gte: window.start, $lte: window.end },
        },
    },
    {
        $group: {
            _id: {
                $dateToString: {
                    format: window.dateFormat,
                    date: "$createdAt",
                    timezone: "Asia/Karachi",
                },
            },
            sales: { $sum: "$totalAmount" },
            orders: { $sum: 1 },
        },
    },
    { $sort: { _id: 1 } },
];

const buildStatusInRangePipeline = (window) => [
    {
        $match: {
            createdAt: { $gte: window.start, $lte: window.end },
        },
    },
    {
        $group: {
            _id: "$orderStatus",
            count: { $sum: 1 },
        },
    },
];

const getDashboardStats = async (req, res) => {
    try {
        const chartRange = parseChartRange(req.query.range);
        const chartWindow = getChartWindow(chartRange);
        const revenueMatch = { orderStatus: { $ne: "cancelled" } };

        const [
            statusBuckets,
            revenueAgg,
            recentOrders,
            customerCount,
            lowStockCount,
            outOfStockCount,
            salesByBucket,
            statusInRangeBuckets,
            periodRevenueAgg,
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
            Order.aggregate(
                buildSalesPipeline(revenueMatch, chartWindow)
            ),
            Order.aggregate(buildStatusInRangePipeline(chartWindow)),
            Order.aggregate([
                {
                    $match: {
                        ...revenueMatch,
                        createdAt: {
                            $gte: chartWindow.start,
                            $lte: chartWindow.end,
                        },
                    },
                },
                {
                    $group: {
                        _id: null,
                        totalSales: { $sum: "$totalAmount" },
                        orderCount: { $sum: 1 },
                    },
                },
            ]),
        ]);

        const countsByStatus = Object.fromEntries(
            statusBuckets.map((b) => [b._id, b.count])
        );

        const countsByStatusInRange = Object.fromEntries(
            statusInRangeBuckets.map((b) => [b._id, b.count])
        );

        const totalOrders = statusBuckets.reduce((sum, b) => sum + b.count, 0);
        const totalSales = revenueAgg[0]?.totalSales ?? 0;
        const payingOrders = revenueAgg[0]?.orderCount ?? 0;

        const ordersInRange = statusInRangeBuckets.reduce(
            (sum, b) => sum + b.count,
            0
        );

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
                chart: {
                    range: chartRange,
                    granularity:
                        chartRange === "today"
                            ? "hour"
                            : chartRange === "year"
                              ? "month"
                              : "day",
                    salesOverview: salesByBucket.map((row) => ({
                        date: row._id,
                        sales: row.sales,
                        orders: row.orders,
                    })),
                    ordersByStatus: {
                        pending: countsByStatusInRange.pending ?? 0,
                        confirmed: countsByStatusInRange.confirmed ?? 0,
                        processing: countsByStatusInRange.processing ?? 0,
                        shipped: countsByStatusInRange.shipped ?? 0,
                        delivered: countsByStatusInRange.delivered ?? 0,
                        cancelled: countsByStatusInRange.cancelled ?? 0,
                    },
                    ordersInRange,
                    periodSales: periodRevenueAgg[0]?.totalSales ?? 0,
                    periodOrders: periodRevenueAgg[0]?.orderCount ?? 0,
                },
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