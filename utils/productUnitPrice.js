/** Storefront unit price: active special offer → sale price → regular. */

const isSpecialOfferActive = (product, now = new Date()) => {
    const so = product?.specialOffer;
    if (!so?.enabled) return false;
    const offerPrice = Number(so.price);
    const regular = Number(product?.price);
    if (!Number.isFinite(offerPrice) || !Number.isFinite(regular)) {
        return false;
    }
    if (offerPrice < 0 || offerPrice >= regular) return false;

    const nowMs = now instanceof Date ? now.getTime() : Number(now);
    if (so.startDate) {
        const startMs = new Date(so.startDate).getTime();
        if (Number.isFinite(startMs) && nowMs < startMs) return false;
    }
    if (so.endDate) {
        const endMs = new Date(so.endDate).getTime();
        if (Number.isFinite(endMs) && nowMs > endMs) return false;
    }
    return true;
};

const getUnitPrice = (product, now = new Date()) => {
    const regular = Number(product?.price);
    if (!Number.isFinite(regular)) return 0;

    if (isSpecialOfferActive(product, now)) {
        return Number(product.specialOffer.price);
    }

    const sale = product?.salePrice != null ? Number(product.salePrice) : null;
    if (
        sale != null &&
        Number.isFinite(sale) &&
        sale >= 0 &&
        sale < regular
    ) {
        return sale;
    }

    return regular;
};

module.exports = {
    getUnitPrice,
    isSpecialOfferActive,
};