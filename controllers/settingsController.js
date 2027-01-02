const { StoreSettings } = require("../models/storeSettingsModel");

const ALLOWED_FIELDS = [
    "storeName",
    "contactEmail",
    "contactPhone",
    "address",
    "city",
    "announcementMessages",
    "defaultShippingCharge",
    "lowStockThreshold",
];

const ANNOUNCEMENT_MAX_LINES = 10;
const ANNOUNCEMENT_MAX_CHARS = 200;

const normalizeAnnouncementMessages = (value) => {
    if (!Array.isArray(value)) return null;
    const lines = value
        .map((line) => String(line || "").trim())
        .filter(Boolean)
        .slice(0, ANNOUNCEMENT_MAX_LINES);
    for (const line of lines) {
        if (line.length > ANNOUNCEMENT_MAX_CHARS) {
            return { error: `Each marquee line must be ${ANNOUNCEMENT_MAX_CHARS} characters or less.` };
        }
    }
    return { lines };
};

const publicSettingsShape = (settings) => ({
    storeName: settings.storeName,
    contactEmail: settings.contactEmail,
    contactPhone: settings.contactPhone,
    address: settings.address,
    city: settings.city,
    defaultShippingCharge: settings.defaultShippingCharge,
    announcementMessages: (settings.announcementMessages || []).filter(Boolean),
});

const getPublicSettings = async (req, res) => {
    try {
        const settings = await StoreSettings.getSingleton();

        res.status(200).json({
            success: true,
            settings: publicSettingsShape(settings),
        });
    } catch (error) {
        console.error("Error in getPublicSettings:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getAdminSettings = async (req, res) => {
    try {
        const settings = await StoreSettings.getSingleton();
        res.status(200).json({ success: true, settings });
    } catch (error) {
        console.error("Error in getAdminSettings:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const updateSettings = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({ message: "Request body is required." });
        }

        const update = {};
        for (const key of ALLOWED_FIELDS) {
            if (req.body[key] == null) continue;
            if (key === "announcementMessages") {
                const normalized = normalizeAnnouncementMessages(req.body[key]);
                if (normalized.error) {
                    return res.status(400).json({ message: normalized.error });
                }
                update[key] = normalized.lines;
                continue;
            }
            if (
                key === "defaultShippingCharge" ||
                key === "lowStockThreshold"
            ) {
                const num = Number(req.body[key]);
                if (!Number.isFinite(num) || num < 0) {
                    return res.status(400).json({
                        message: `${key} must be a non-negative number.`,
                    });
                }
                update[key] = num;
            } else {
                update[key] = String(req.body[key]).trim();
            }
        }

        if (Object.keys(update).length === 0) {
            return res.status(400).json({ message: "No valid fields to update." });
        }

        const settings = await StoreSettings.findByIdAndUpdate(
            "store",
            { $set: update },
            { new: true, upsert: true }
        );

        res.status(200).json({
            success: true,
            message: "Store settings updated.",
            settings,
        });
    } catch (error) {
        console.error("Error in updateSettings:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

module.exports = {
    getPublicSettings,
    getAdminSettings,
    updateSettings,
};