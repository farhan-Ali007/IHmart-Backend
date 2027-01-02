const Tag = require("../models/tagModel");

const SYSTEM_TAGS = ["new", "trending", "bestseller"];

const seedSystemTags = async () => {
    for (const name of SYSTEM_TAGS) {
        const existing = await Tag.findOne({ name });
        if (!existing) {
            await Tag.create({ name, isSystem: true });
            continue;
        }
        if (!existing.isSystem) {
            existing.isSystem = true;
            await existing.save();
        }
    }
};

module.exports = { seedSystemTags, SYSTEM_TAGS };