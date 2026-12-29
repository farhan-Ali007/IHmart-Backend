const Banner = require("../models/bannerModel");
const { uploadImage, deleteImage } = require("../config/cloudinary");

const LINK_TYPES = ["none", "external", "product", "category", "subCategory"];
const PLACEMENTS = ["hero", "promo"];

const parseOptionalNumber = (value, fallback) => {
    if (value == null || value === "") return fallback;
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
};

const validateLink = (linkType, linkTarget) => {
    const type = linkType || "none";
    if (!LINK_TYPES.includes(type)) {
        return "Invalid linkType.";
    }
    if (type === "none") return null;
    if (!linkTarget || !String(linkTarget).trim()) {
        return "linkTarget is required when linkType is not none.";
    }
    return null;
};

const createBanner = async (req, res) => {
    try {
        const {
            title,
            subtitle,
            ctaText,
            alt,
            placement,
            linkType,
            linkTarget,
            sortOrder,
            isActive,
        } = req.body;

        if (!req.file) {
            return res.status(400).json({ message: "Banner image is required." });
        }

        const place = placement || "hero";
        if (!PLACEMENTS.includes(place)) {
            return res.status(400).json({ message: "Invalid placement." });
        }

        const linkError = validateLink(linkType, linkTarget);
        if (linkError) {
            return res.status(400).json({ message: linkError });
        }

        let uploaded;
        try {
            uploaded = await uploadImage(req.file, "banner");
        } catch {
            return res.status(500).json({ message: "Failed to upload banner image." });
        }

        const banner = await Banner.create({
            title: typeof title === "string" ? title.trim() : "",
            subtitle: typeof subtitle === "string" ? subtitle.trim() : "",
            ctaText: typeof ctaText === "string" ? ctaText.trim() : "",
            alt: typeof alt === "string" ? alt.trim() : "",
            placement: place,
            linkType: linkType || "none",
            linkTarget:
                typeof linkTarget === "string" ? linkTarget.trim() : "",
            sortOrder: parseOptionalNumber(sortOrder, 0),
            isActive: isActive === "false" || isActive === false ? false : true,
            image: uploaded.url,
            imagePublicId: uploaded.public_id,
        });

        res.status(201).json({
            success: true,
            message: "Banner created.",
            banner,
        });
    } catch (error) {
        console.error("Error in createBanner:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getPublicBanners = async (req, res) => {
    try {
        const filter = { isActive: true };
        if (req.query.placement) {
            if (!PLACEMENTS.includes(req.query.placement)) {
                return res.status(400).json({ message: "Invalid placement." });
            }
            filter.placement = req.query.placement;
        }

        const banners = await Banner.find(filter)
            .sort({ sortOrder: 1, createdAt: -1 })
            .select("-imagePublicId -__v");

        res.status(200).json({ success: true, banners });
    } catch (error) {
        console.error("Error in getPublicBanners:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getAdminBanners = async (req, res) => {
    try {
        const filter = {};
        if (req.query.placement && PLACEMENTS.includes(req.query.placement)) {
            filter.placement = req.query.placement;
        }
        if (req.query.isActive === "true") filter.isActive = true;
        if (req.query.isActive === "false") filter.isActive = false;

        const banners = await Banner.find(filter)
            .sort({ placement: 1, sortOrder: 1, createdAt: -1 })
            .select("-__v");

        res.status(200).json({ success: true, banners });
    } catch (error) {
        console.error("Error in getAdminBanners:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const updateBanner = async (req, res) => {
    try {
        const banner = await Banner.findById(req.params.id);
        if (!banner) {
            return res.status(404).json({ message: "Banner not found." });
        }

        const {
            title,
            subtitle,
            ctaText,
            alt,
            placement,
            linkType,
            linkTarget,
            sortOrder,
            isActive,
        } = req.body;

        if (placement != null && !PLACEMENTS.includes(placement)) {
            return res.status(400).json({ message: "Invalid placement." });
        }

        const nextLinkType = linkType != null ? linkType : banner.linkType;
        const nextLinkTarget =
            linkTarget != null ? linkTarget : banner.linkTarget;
        const linkError = validateLink(nextLinkType, nextLinkTarget);
        if (linkError) {
            return res.status(400).json({ message: linkError });
        }

        if (title != null) banner.title = String(title).trim();
        if (subtitle != null) banner.subtitle = String(subtitle).trim();
        if (ctaText != null) banner.ctaText = String(ctaText).trim();
        if (alt != null) banner.alt = String(alt).trim();
        if (placement != null) banner.placement = placement;
        if (linkType != null) banner.linkType = linkType;
        if (linkTarget != null) banner.linkTarget = String(linkTarget).trim();
        if (sortOrder != null) {
            banner.sortOrder = parseOptionalNumber(sortOrder, banner.sortOrder);
        }
        if (isActive != null) {
            banner.isActive = isActive === "false" || isActive === false ? false : true;
        }

        if (req.file) {
            try {
                const uploaded = await uploadImage(req.file, "banner");
                if (banner.imagePublicId) {
                    try {
                        await deleteImage(banner.imagePublicId);
                    } catch (err) {
                        console.error("Banner image delete failed:", err);
                    }
                }
                banner.image = uploaded.url;
                banner.imagePublicId = uploaded.public_id;
            } catch {
                return res
                    .status(500)
                    .json({ message: "Failed to upload banner image." });
            }
        }

        await banner.save();

        res.status(200).json({
            success: true,
            message: "Banner updated.",
            banner,
        });
    } catch (error) {
        console.error("Error in updateBanner:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const deleteBanner = async (req, res) => {
    try {
        const banner = await Banner.findById(req.params.id);
        if (!banner) {
            return res.status(404).json({ message: "Banner not found." });
        }

        if (banner.imagePublicId) {
            try {
                await deleteImage(banner.imagePublicId);
            } catch (err) {
                console.error("Banner image delete failed:", err);
            }
        }

        await banner.deleteOne();

        res.status(200).json({
            success: true,
            message: "Banner deleted.",
        });
    } catch (error) {
        console.error("Error in deleteBanner:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

module.exports = {
    createBanner,
    getPublicBanners,
    getAdminBanners,
    updateBanner,
    deleteBanner,
};