const Notification = require("../models/notificationModel");

const checkProductStockAlerts = async (product) => {
    if (!product || product.trackInventory === false) {
        return;
    }

    const stock = product.stock;
    const threshold =
        product.lowStockThreshold != null ? product.lowStockThreshold : 5;

    if (stock <= 0) {
        const exists = await Notification.exists({
            type: "out_of_stock",
            relatedProduct: product._id,
            isRead: false,
        });
        if (!exists) {
            await Notification.create({
                title: "Out of stock",
                message: `"${product.title}" is out of stock.`,
                type: "out_of_stock",
                relatedProduct: product._id,
                isRead: false,
            });
        }
        return;
    }

    if (stock <= threshold) {
        const exists = await Notification.exists({
            type: "low_stock",
            relatedProduct: product._id,
            isRead: false,
        });
        if (!exists) {
            await Notification.create({
                title: "Low stock",
                message: `"${product.title}" has ${stock} left (threshold ${threshold}).`,
                type: "low_stock",
                relatedProduct: product._id,
                isRead: false,
            });
        }
    }
};

const notifyNewOrder = async (order) => {
    return Notification.create({
        title: "New order received",
        message: `Order ${order.orderNumber} — total ${order.totalAmount} (COD).`,
        type: "new_order",
        relatedOrder: order._id,
        isRead: false,
    });
};

const notifyOrderCancelled = async (order) => {
    return Notification.create({
        title: "Order cancelled",
        message: `Order ${order.orderNumber} was cancelled.`,
        type: "order_cancelled",
        relatedOrder: order._id,
        isRead: false,
    });
};

module.exports = {
    notifyNewOrder,
    notifyOrderCancelled,
    checkProductStockAlerts,
};