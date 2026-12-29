const mongoose = require("mongoose");

const bannerSchema = new mongoose.Schema(
    {
        title: { type: String, trim: true, default: "" },
        subtitle: { type: String, trim: true, default: "" },
        ctaText: { type: String, trim: true, default: "" },
        image: { type: String, required: true, trim: true },
        imagePublicId: { type: String, required: true, trim: true },
        alt: { type: String, trim: true, default: "" },
        placement: {
            type: String,
            enum: ["hero", "promo"],
            default: "hero",
            index: true,
        },
        linkType: {
            type: String,
            enum: ["none", "external", "product", "category", "subCategory"],
            default: "none",
        },
        linkTarget: { type: String, trim: true, default: "" },
        sortOrder: { type: Number, default: 0, index: true },
        isActive: { type: Boolean, default: true, index: true },
    },
    { timestamps: true }
);

module.exports =
    mongoose.models.Banner || mongoose.model("Banner", bannerSchema);