const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        message: { type: String, required: true, trim: true },
        type: {
            type: String,
            enum: ["new_order", "order_cancelled", "low_stock", "out_of_stock"],
            required: true,
        },
        relatedOrder: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            default: null,
        },
        relatedProduct: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            default: null,
        },
        isRead: { type: Boolean, default: false, index: true },
    },
    { timestamps: true }
);

module.exports =
    mongoose.models.Notification ||
    mongoose.model("Notification", notificationSchema);