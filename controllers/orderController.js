const mongoose = require("mongoose");

const Order = require("../models/orderModel");
const Product = require("../models/productModel");
const generateOrderNumber = require("../utils/generateOrderNumber");
const {
    notifyNewOrder,
    notifyOrderCancelled,
    checkProductStockAlerts,
} = require("../services/notificationService");
const { getDefaultShippingCharge } = require("../utils/getStoreSettings");

const ORDER_STATUSES = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
];
const PAYMENT_STATUSES = ["pending", "paid"];

const {
    normalizePakistanMobile,
    validateOrderCustomerDetails,
    validatePakistanMobile,
} = require("../utils/pakistanCustomerValidation");

const normalizePhone = (phone) => normalizePakistanMobile(phone);

const getUnitPrice = (product) => {
    if (
        product.salePrice != null &&
        product.salePrice >= 0 &&
        product.salePrice < product.price
    ) {
        return product.salePrice;
    }
    return product.price;
};

const mergeCartItems = (items) => {
    const map = new Map();
    for (const raw of items) {
        const productId = String(raw.productId || raw.product || "").trim();
        const qty = Number(raw.quantity);
        if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
            throw new Error("Each item needs a valid productId.");
        }
        if (!Number.isInteger(qty) || qty < 1) {
            throw new Error("Each item needs a positive whole number quantity.");
        }
        map.set(productId, (map.get(productId) || 0) + qty);
    }
    if (map.size === 0) {
        throw new Error("Cart is empty.");
    }
    return map;
};

const validateCustomerDetails = (details) =>
    validateOrderCustomerDetails(details);

const restoreStock = async (deductions) => {
    for (const { productId, quantity } of deductions) {
        await Product.updateOne(
            { _id: productId },
            { $inc: { stock: quantity, sold: -quantity } }
        );
    }
};

/** Restores inventory once when an order is cancelled (idempotent via stockRestored). */
const restoreOrderInventory = async (order) => {
    if (order.stockRestored) {
        return;
    }

    for (const item of order.items) {
        const product = await Product.findById(item.product);
        if (!product || product.trackInventory === false) {
            continue;
        }
        await Product.updateOne(
            { _id: item.product },
            { $inc: { stock: item.quantity, sold: -item.quantity } }
        );

        try {
            const refreshed = await Product.findById(item.product);
            if (refreshed) {
                await checkProductStockAlerts(refreshed);
            }
        } catch (alertError) {
            console.error("Stock alert after restock failed:", alertError);
        }
    }

    order.stockRestored = true;
};

/** Works on standalone MongoDB (no replica set). Uses atomic updates + rollback. */
const placeOrder = async ({ cartMap, customer, userId }) => {
    const productIds = [...cartMap.keys()].map(
        (id) => new mongoose.Types.ObjectId(id)
    );

    const products = await Product.find({
        _id: { $in: productIds },
        status: "active",
    });

    if (products.length !== productIds.length) {
        throw new Error("One or more products are unavailable or not active.");
    }

    const productById = new Map(products.map((p) => [p._id.toString(), p]));
    const stockDeductions = [];
    const orderItems = [];
    let subtotal = 0;

    try {
        for (const [productId, quantity] of cartMap.entries()) {
            const product = productById.get(productId);
            if (!product) {
                throw new Error(`Product not found: ${productId}`);
            }

            if (product.trackInventory !== false) {
                const updated = await Product.findOneAndUpdate(
                    {
                        _id: product._id,
                        stock: { $gte: quantity },
                        status: "active",
                    },
                    { $inc: { stock: -quantity, sold: quantity } },
                    { returnDocument: "after" }
                );

                if (!updated) {
                    throw new Error(
                        `Insufficient stock for "${product.title}".`
                    );
                }
                stockDeductions.push({
                    productId: product._id,
                    quantity,
                });

                try {
                    await checkProductStockAlerts(updated);
                } catch (alertError) {
                    console.error("Stock alert failed:", alertError);
                }
            }

            const unitPrice = getUnitPrice(product);
            const itemTotal = unitPrice * quantity;
            subtotal += itemTotal;

            orderItems.push({
                product: product._id,
                title: product.title,
                image: product.images?.[0]?.url || "",
                selectedVariants: {},
                quantity,
                unitPrice,
                itemTotal,
            });
        }

        const shippingCharge = await getDefaultShippingCharge();
        const discount = 0;
        const totalAmount = subtotal + shippingCharge - discount;

        return await Order.create({
            orderNumber: await generateOrderNumber(),
            customer: userId || null,
            customerDetails: customer,
            items: orderItems,
            subtotal,
            shippingCharge,
            discount,
            totalAmount,
            paymentMethod: "COD",
            paymentStatus: "pending",
            orderStatus: "pending",
        });
    } catch (error) {
        await restoreStock(stockDeductions);
        throw error;
    }
};

const createOrder = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({
                message:
                    "Request body is missing. Send JSON with items and customerDetails.",
            });
        }

        const { items, customerDetails } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ message: "items array is required." });
        }

        if (req.user?.status && req.user.status !== "active") {
            return res.status(403).json({
                message: "Your account cannot place orders.",
            });
        }

        const customer = validateCustomerDetails(customerDetails);
        const cartMap = mergeCartItems(items);

        const order = await placeOrder({
            cartMap,
            customer,
            userId: req.user?._id,
        });

        try {
            await notifyNewOrder(order);
        } catch (notifyError) {
            console.error("Failed to create new-order notification:", notifyError);
        }

        return res.status(201).json({
            success: true,
            message: "Order placed successfully. Pay cash on delivery.",
            order,
        });
    } catch (error) {
        console.error("Error in createOrder:", error);
        return res.status(400).json({
            message: error.message || "Could not place order.",
        });
    }
};

const getMyOrders = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            50,
            Math.max(1, parseInt(req.query.limit, 10) || 10)
        );
        const skip = (page - 1) * limit;

        const filter = { customer: req.user._id };

        const [orders, total] = await Promise.all([
            Order.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .select("-__v"),
            Order.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            orders,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit) || 1,
            },
        });
    } catch (error) {
        console.error("Error in getMyOrders:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getAdminOrders = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            100,
            Math.max(1, parseInt(req.query.limit, 10) || 20)
        );
        const skip = (page - 1) * limit;

        const filter = {};

        if (req.query.orderStatus) {
            filter.orderStatus = req.query.orderStatus;
        }
        if (req.query.paymentStatus) {
            filter.paymentStatus = req.query.paymentStatus;
        }

        const customerId = req.query.customer?.trim();
        if (customerId) {
            if (!mongoose.Types.ObjectId.isValid(customerId)) {
                return res.status(400).json({ message: "Invalid customer id." });
            }
            filter.customer = customerId;
        }

        const search = req.query.search?.trim();
        if (search) {
            filter.$or = [
                { orderNumber: new RegExp(search, "i") },
                { "customerDetails.phone": new RegExp(search, "i") },
                { "customerDetails.name": new RegExp(search, "i") },
            ];
        }

        const [orders, total] = await Promise.all([
            Order.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate("customer", "username email")
                .select("-__v"),
            Order.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            orders,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit) || 1,
            },
        });
    } catch (error) {
        console.error("Error in getAdminOrders:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const updateAdminOrderStatus = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({ message: "Request body is required." });
        }

        const { orderStatus, paymentStatus } = req.body;

        if (orderStatus == null && paymentStatus == null) {
            return res.status(400).json({
                message: "Provide orderStatus and/or paymentStatus.",
            });
        }

        if (
            orderStatus != null &&
            !ORDER_STATUSES.includes(orderStatus)
        ) {
            return res.status(400).json({ message: "Invalid orderStatus." });
        }

        if (
            paymentStatus != null &&
            !PAYMENT_STATUSES.includes(paymentStatus)
        ) {
            return res.status(400).json({ message: "Invalid paymentStatus." });
        }

        const order = await Order.findById(req.params.id);
        if (!order) {
            return res.status(404).json({ message: "Order not found." });
        }

        if (order.orderStatus === "cancelled" && orderStatus !== "cancelled") {
            return res.status(400).json({
                message: "Cancelled orders cannot change status. Create a new order instead.",
            });
        }

        const previousStatus = order.orderStatus;

        if (orderStatus != null) {
            order.orderStatus = orderStatus;
        }
        if (paymentStatus != null) {
            order.paymentStatus = paymentStatus;
        }

        const becameCancelled =
            order.orderStatus === "cancelled" &&
            previousStatus !== "cancelled";

        if (becameCancelled) {
            await restoreOrderInventory(order);
        }

        await order.save();

        if (becameCancelled) {
            try {
                await notifyOrderCancelled(order);
            } catch (notifyError) {
                console.error(
                    "Failed to create cancel notification:",
                    notifyError
                );
            }
        }

        const updated = await Order.findById(order._id)
            .populate("customer", "username email")
            .select("-__v");

        res.status(200).json({
            success: true,
            message: "Order updated.",
            order: updated,
        });
    } catch (error) {
        console.error("Error in updateAdminOrderStatus:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const guestOrderLookup = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({ message: "Request body is required." });
        }

        const orderNumber = req.body.orderNumber?.trim();
        const phone = req.body.phone;

        if (!orderNumber || !phone) {
            return res.status(400).json({
                message: "orderNumber and phone are required.",
            });
        }

        const phoneCheck = validatePakistanMobile(phone);
        if (!phoneCheck.ok) {
            return res.status(400).json({ message: phoneCheck.message });
        }

        const order = await Order.findOne({ orderNumber });

        const phoneMatches =
            order &&
            normalizePhone(order.customerDetails?.phone) ===
                normalizePhone(phone);

        if (!phoneMatches) {
            return res.status(404).json({
                message: "Order not found or phone number does not match.",
            });
        }

        res.status(200).json({ success: true, order });
    } catch (error) {
        console.error("Error in guestOrderLookup:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getOrderByNumber = async (req, res) => {
    try {
        const { orderNumber } = req.params;
        const order = await Order.findOne({ orderNumber });

        if (!order) {
            return res.status(404).json({ message: "Order not found." });
        }

        const isOwner =
            req.user &&
            order.customer &&
            order.customer.toString() === req.user._id.toString();
        const isAdmin = req.user?.role === "admin";

        if (!isOwner && !isAdmin) {
            return res.status(403).json({ message: "Access denied." });
        }

        res.status(200).json({ success: true, order });
    } catch (error) {
        console.error("Error in getOrderByNumber:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

module.exports = {
    createOrder,
    guestOrderLookup,
    getMyOrders,
    getAdminOrders,
    updateAdminOrderStatus,
    getOrderByNumber,
};
