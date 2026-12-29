const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
    {
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true,
        },
        title: { type: String, required: true, trim: true },
        image: { type: String, default: "" },
        selectedVariants: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        itemTotal: { type: Number, required: true, min: 0 },
    },
    { _id: false }
);

const customerDetailsSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        phone: { type: String, required: true, trim: true },
        city: { type: String, required: true, trim: true },
        address: { type: String, required: true, trim: true },
    },
    { _id: false }
);

const orderSchema = new mongoose.Schema(
    {
        orderNumber: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        customerDetails: {
            type: customerDetailsSchema,
            required: true,
        },
        items: {
            type: [orderItemSchema],
            validate: {
                validator: (items) => items.length > 0,
                message: "Order must include at least one item.",
            },
        },
        subtotal: { type: Number, required: true, min: 0 },
        shippingCharge: { type: Number, required: true, min: 0 },
        discount: { type: Number, default: 0, min: 0 },
        totalAmount: { type: Number, required: true, min: 0 },
        paymentMethod: {
            type: String,
            enum: ["COD"],
            default: "COD",
        },
        paymentStatus: {
            type: String,
            enum: ["pending", "paid"],
            default: "pending",
        },
        orderStatus: {
            type: String,
            enum: [
                "pending",
                "confirmed",
                "processing",
                "shipped",
                "delivered",
                "cancelled",
            ],
            default: "pending",
            index: true,
        },
        stockRestored: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

const Order =
    mongoose.models.Order || mongoose.model("Order", orderSchema);

module.exports = Order;
