const Tag = require("../models/tagModel.js");
const { SYSTEM_TAGS } = require("../services/seedSystemTags");


const createTag = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({
                message:
                    "Request body is missing. Send JSON: { \"name\": \"your-tag\" } with Content-Type: application/json.",
            });
        }
        const { name } = req.body;
        if (!name || !String(name).trim()) {
            return res.status(400).json({ message: "Tag name is required." });
        }
        const newName = String(name).toLowerCase().trim();
        const newTag = new Tag({ name: newName, isSystem: false });
        await newTag.save();

        res.status(200).json({
            success: true,
            message: "Tag added.",
            newTag
        })

    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({
                message: "A tag with this name already exists.",
            });
        }
        console.log("Error in creating tag", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getAllTags = async (req, res) => {
    try {

        const tags = await Tag.find({}).sort({ isSystem: -1, name: 1 }).lean();
        res.status(200).json({
            success: true,
            message: "All tags fetched successfully",
            tags,
        });

    } catch (error) {
        console.log("Error in fetching all tags.")
        res.status(500).json({ message: "Internal server error" })
    }
}

const deleteTag = async (req, res) => {
    try {
        const { id } = req.params;

        const tag = await Tag.findById(id);
        if (!tag) return res.status(404).json({ message: "Tag not found." });
        if (tag.isSystem) {
            return res.status(403).json({
                message: "System tags cannot be deleted.",
            });
        }

        const deletedTag = await Tag.findByIdAndDelete(id);

        res.status(200).json({
            success: true,
            message: "Tag deleted.",
            deletedTag
        })

    } catch (error) {
        console.log("Error in deleting tag", error)
        res.status(500).json({ message: "Internal server error" })
    }
}

// Update tag name
const updateTag = async (req, res) => {
    try {
        const { id } = req.params;
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({
                message:
                    "Request body is missing. Send JSON with Content-Type: application/json.",
            });
        }
        const { name } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Tag name is required.' });
        }

        const normalized = name.toLowerCase().trim();

        // Ensure tag exists
        const existing = await Tag.findById(id);
        if (!existing) {
            return res.status(404).json({ message: "Tag not found." });
        }
        if (existing.isSystem && normalized !== existing.name) {
            return res.status(403).json({
                message: "System tag names cannot be changed.",
            });
        }
        if (
            existing.isSystem &&
            !SYSTEM_TAGS.includes(normalized)
        ) {
            return res.status(403).json({
                message: "Invalid system tag name.",
            });
        }

        const duplicate = await Tag.findOne({
            name: normalized,
            _id: { $ne: id },
        });
        if (duplicate) {
            return res.status(409).json({
                message: "A tag with this name already exists.",
            });
        }

        existing.name = normalized;
        await existing.save();

        return res.status(200).json({
            success: true,
            message: 'Tag updated.',
            tag: existing,
        });
    } catch (error) {
        console.log('Error in updating tag', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
}

module.exports = { createTag, getAllTags, deleteTag, updateTag }