/**
 * One delivery fee per order:
 * - Free if every product has freeShipping.
 * - Otherwise the highest deliveryCharges among non–free-shipping lines
 *   (not summed per item).
 */
const computeOrderShippingCharge = (products) => {
    if (!Array.isArray(products) || products.length === 0) return 0;

    if (products.every((p) => Boolean(p?.shipping?.freeShipping))) return 0;

    let maxCharge = 0;
    for (const product of products) {
        if (product?.shipping?.freeShipping) continue;
        const charge = Math.max(
            0,
            Number(product?.shipping?.deliveryCharges) || 0
        );
        if (charge > maxCharge) maxCharge = charge;
    }
    return maxCharge;
};

module.exports = { computeOrderShippingCharge };