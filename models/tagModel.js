const mongoose = require('mongoose')
const tagSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true,
        },
        isSystem: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

const Tag = mongoose.model('Tags', tagSchema)
module.exports = Tag;