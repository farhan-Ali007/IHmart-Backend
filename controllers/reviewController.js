const mongoose = require("mongoose");

const Product = require("../models/productModel");
const Review = require("../models/reviewModel");
const Order = require("../models/orderModel");

const ORDER_STATUSES_ELIGIBLE = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
];

const syncProductReviewStats = async (productId) => {
    const rows = await Review.aggregate([
        {
            $match: {
                product: new mongoose.Types.ObjectId(productId),
                status: "published",
            },
        },
        {
            $group: {
                _id: null,
                averageRating: { $avg: "$rating" },
                totalReviews: { $sum: 1 },
            },
        },
    ]);

    const stats = rows[0] || { averageRating: 0, totalReviews: 0 };
    const averageRating = Math.round((stats.averageRating || 0) * 10) / 10;
    const totalReviews = stats.totalReviews || 0;

    const reviewIds = await Review.find({
        product: productId,
        status: "published",
    })
        .sort({ createdAt: -1 })
        .select("_id")
        .lean();

    await Product.updateOne(
        { _id: productId },
        {
            averageRating,
            totalReviews,
            reviews: reviewIds.map((r) => r._id),
        }
    );

    return { averageRating, totalReviews };
};

const userHasPurchasedProduct = async (userId, productId) => {
    if (!userId || !productId) return false;
    const found = await Order.exists({
        customer: userId,
        orderStatus: { $in: ORDER_STATUSES_ELIGIBLE },
        "items.product": productId,
    });
    return Boolean(found);
};

const getActiveProductBySlug = async (slug) =>
    Product.findOne({ slug, status: "active" }).select("_id slug title");

const getProductReviews = async (req, res) => {
    try {
        const product = await getActiveProductBySlug(req.params.slug);
        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            20,
            Math.max(1, parseInt(req.query.limit, 10) || 10)
        );
        const skip = (page - 1) * limit;

        const filter = {
            product: product._id,
            status: "published",
        };

        const [reviews, total, productStats] = await Promise.all([
            Review.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .select(
                    "_id authorName rating title comment verifiedPurchase createdAt"
                )
                .lean(),
            Review.countDocuments(filter),
            Product.findById(product._id)
                .select("averageRating totalReviews")
                .lean(),
        ]);

        res.status(200).json({
            success: true,
            reviews,
            summary: {
                averageRating: productStats?.averageRating || 0,
                totalReviews: productStats?.totalReviews || 0,
            },
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit) || 1,
            },
        });
    } catch (error) {
        console.error("Error in getProductReviews:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const createProductReview = async (req, res) => {
    try {
        const product = await getActiveProductBySlug(req.params.slug);
        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        const rating = Number(req.body.rating);
        const comment = String(req.body.comment || "").trim();
        const title = String(req.body.title || "").trim();

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res
                .status(400)
                .json({ message: "Rating must be an integer from 1 to 5." });
        }
        if (comment.length < 10) {
            return res.status(400).json({
                message: "Review must be at least 10 characters.",
            });
        }

        const existing = await Review.findOne({
            product: product._id,
            user: req.user._id,
        });
        if (existing) {
            return res.status(409).json({
                message: "You have already reviewed this product.",
            });
        }

        const verifiedPurchase = await userHasPurchasedProduct(
            req.user._id,
            product._id
        );

        const review = await Review.create({
            product: product._id,
            user: req.user._id,
            authorName: req.user.username?.trim() || "Customer",
            rating,
            title,
            comment,
            verifiedPurchase,
            status: "published",
        });

        const summary = await syncProductReviewStats(product._id);

        res.status(201).json({
            success: true,
            message: "Thank you for your review.",
            review: {
                _id: review._id,
                authorName: review.authorName,
                rating: review.rating,
                title: review.title,
                comment: review.comment,
                verifiedPurchase: review.verifiedPurchase,
                createdAt: review.createdAt,
            },
            summary,
        });
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({
                message: "You have already reviewed this product.",
            });
        }
        console.error("Error in createProductReview:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getMyReviewForProduct = async (req, res) => {
    try {
        const product = await getActiveProductBySlug(req.params.slug);
        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        const review = await Review.findOne({
            product: product._id,
            user: req.user._id,
        })
            .select("rating title comment verifiedPurchase createdAt")
            .lean();

        const canReview = !review;
        const verifiedEligible = await userHasPurchasedProduct(
            req.user._id,
            product._id
        );

        res.status(200).json({
            success: true,
            review: review || null,
            canReview,
            verifiedEligible,
        });
    } catch (error) {
        console.error("Error in getMyReviewForProduct:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

module.exports = {
    getProductReviews,
    createProductReview,
    getMyReviewForProduct,
    syncProductReviewStats,
};