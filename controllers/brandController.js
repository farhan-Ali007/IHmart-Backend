const Brand = require('../models/brandModel.js')
const slugify = require('slugify')
const { uploadImage, deleteImage } = require('../config/cloudinary')


const createBrand = async (req, res) => {
    try {
        const body = req.body && typeof req.body === "object" ? req.body : {};
        const { name, alt } = body;
        const file = req.file;

        if (!name) return res.status(400).json({ message: "Brand name is required." });
        if (!file) return res.status(400).json({ message: "Brand logo is required." });

        const brandName = slugify(name, { lower: true, strict: true });
        const brandSlug = brandName;

        const brandExists = await Brand.findOne({
            $or: [{ name: brandName }, { slug: brandSlug }],
        });
        if (brandExists) return res.status(400).json({ message: "Brand already exists." });

        const uploadedImage = await uploadImage(file)
        const imageUrl = uploadedImage.url


        const brand = new Brand({
            name: brandName,
            slug: brandSlug,
            logo: imageUrl,
            logo_public_id: uploadedImage.public_id,
            alt: typeof alt === 'string' ? alt.trim() : ''
        })
        await brand.save()

        res.status(201).json({
            message: "Brand created successfully.",
            brand
        })
    } catch (error) {
        console.log("Error in creating brand", error)
        res.status(500).json({ message: "Internal server error" })
    }
}

const getAllBrands = async (req, res) => {
    try {
        const brands = await Brand.find({})
        res.status(200).json({ brands })
    } catch (error) {
        console.log("Error in getting all brands", error)
        res.status(500).json({ message: "Internal server error" })
    }
}


const updateBrand = async (req, res) => {
    try {
        const { id } = req.params;
        const body = req.body && typeof req.body === "object" ? req.body : {};
        const { name, alt } = body;
        const file = req.file;

        const brand = await Brand.findById(id);
        if (!brand) {
            return res.status(404).json({ message: "Brand not found." });
        }

        if (!file && !name && alt === undefined) {
            return res.status(400).json({
                message:
                    "Nothing to update. Use multipart form-data with name, alt and/or logo.",
            });
        }

        const updateData = {
            logo: brand.logo,
            logo_public_id: brand.logo_public_id,
        };

        if (name) {
            const brandName = slugify(name, { lower: true, strict: true });
            const brandSlug = brandName;

            const brandExists = await Brand.findOne({
                name: brandName,
                _id: { $ne: id },
            });
            if (brandExists) {
                return res.status(400).json({ message: "Brand name already exists." });
            }

            const slugExists = await Brand.findOne({
                slug: brandSlug,
                _id: { $ne: id },
            });
            if (slugExists) {
                return res.status(400).json({ message: "Brand slug already exists." });
            }

            updateData.name = brandName;
            updateData.slug = brandSlug;
        }

        if (alt !== undefined) {
            updateData.alt = String(alt).trim();
        }

        if (file) {
            if (brand.logo_public_id) {
                try {
                    await deleteImage(brand.logo_public_id);
                } catch (error) {
                    console.log("Error deleting old brand logo", error);
                }
            }

            const uploadedImage = await uploadImage(file);
            updateData.logo = uploadedImage.url;
            updateData.logo_public_id = uploadedImage.public_id;
        }

        const updatedBrand = await Brand.findByIdAndUpdate(id, updateData, {
            returnDocument: "after",
        });

        res.status(200).json({
            message: "Brand updated successfully.",
            brand: updatedBrand
        });
    } catch (error) {
        console.log("Error in updating brand", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const deleteBrand = async (req, res) => {
    try {
        const { id } = req.params;
        const brand = await Brand.findById(id);
        if (!brand) return res.status(404).json({ message: "Brand not found." });
        if (brand.logo_public_id) {
            try {
                await deleteImage(brand.logo_public_id);
            } catch (error) {
                console.log("Error deleting brand logo", error);
            }
        }
        await Brand.findByIdAndDelete(id);
        res.status(200).json({
            message: "Brand deleted successfully."
        })
    } catch (error) {
        console.log("Error in deleting brand", error)
        res.status(500).json({ message: "Internal server error" })
    }
}

const getBrandBySlug = async (req, res) => {
    try {
        const { slug } = req.params;
        const brand = await Brand.findOne({ slug });
        if (!brand) return res.status(404).json({ message: "Brand not found." });
        res.status(200).json({ brand })
    } catch (error) {
        console.log("Error in getting brand by slug", error)
        res.status(500).json({ message: "Internal server error" })
    }
}

module.exports = { createBrand, getAllBrands, updateBrand, deleteBrand, getBrandBySlug }