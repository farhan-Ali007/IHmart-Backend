const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
    {
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true,
            index: true,
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        authorName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80,
        },
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
        },
        title: {
            type: String,
            trim: true,
            maxlength: 120,
            default: "",
        },
        comment: {
            type: String,
            required: true,
            trim: true,
            maxlength: 2000,
        },
        verifiedPurchase: {
            type: Boolean,
            default: false,
        },
        status: {
            type: String,
            enum: ["published", "hidden"],
            default: "published",
            index: true,
        },
    },
    { timestamps: true }
);

reviewSchema.index(
    { product: 1, user: 1 },
    {
        unique: true,
        partialFilterExpression: { user: { $type: "objectId" } },
    }
);

const Review =
    mongoose.models.Review || mongoose.model("Review", reviewSchema);

module.exports = Review;