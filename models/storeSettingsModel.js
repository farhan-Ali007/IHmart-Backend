const mongoose = require("mongoose");

const SETTINGS_ID = "store";

const DEFAULT_ANNOUNCEMENTS = [
    "Free shipping on qualifying orders — shop premium essentials at IH Mart",
    "Cash on delivery available nationwide",
    "New arrivals added weekly — browse the latest collection",
];

const storeSettingsSchema = new mongoose.Schema(
    {
        _id: { type: String, default: SETTINGS_ID },
        storeName: { type: String, trim: true, default: "IH Mart" },
        contactEmail: { type: String, trim: true, default: "" },
        contactPhone: { type: String, trim: true, default: "" },
        address: { type: String, trim: true, default: "" },
        city: { type: String, trim: true, default: "" },
        announcementMessages: {
            type: [String],
            default: () => [...DEFAULT_ANNOUNCEMENTS],
        },
        defaultShippingCharge: { type: Number, min: 0, default: 250 },
        lowStockThreshold: { type: Number, min: 0, default: 5 },
    },
    { timestamps: true }
);

storeSettingsSchema.statics.getSingleton = async function getSingleton() {
    let doc = await this.findById(SETTINGS_ID);
    if (!doc) {
        const envShipping =
            process.env.SHIPPING_CHARGE != null &&
            process.env.SHIPPING_CHARGE !== ""
                ? Number(process.env.SHIPPING_CHARGE)
                : 250;
        doc = await this.create({
            _id: SETTINGS_ID,
            defaultShippingCharge: Number.isFinite(envShipping)
                ? envShipping
                : 250,
        });
    }
    return doc;
};

module.exports = {
    StoreSettings:
        mongoose.models.StoreSettings ||
        mongoose.model("StoreSettings", storeSettingsSchema),
    SETTINGS_ID,
};