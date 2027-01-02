const Banner = require("../models/bannerModel");
const { uploadImage, deleteImage } = require("../config/cloudinary");

const LINK_TYPES = ["none", "external", "product", "category", "subCategory"];
const PLACEMENTS = ["hero", "promo"];

const parseOptionalNumber = (value, fallback) => {
    if (value == null || value === "") return fallback;
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
};

const toPathAndQuery = (value) => {
    const target = String(value || "").trim();
    if (!target) return "";
    if (!/^https?:\/\//i.test(target)) return target;
    try {
        const u = new URL(target);
        return `${u.pathname}${u.search}`;
    } catch {
        return target;
    }
};

const normalizeLinkTarget = (linkType, raw) => {
    const type = linkType || "none";
    let target = String(raw || "").trim();
    if (type === "none" || !target) return "";

    if (type === "external") {
        return /^https?:\/\//i.test(target) ? target : `https://${target}`;
    }

    const path = toPathAndQuery(target);

    if (type === "product") {
        const fromPath = path.match(/\/products\/([^/?#]+)/i);
        if (fromPath) return decodeURIComponent(fromPath[1]);
        if (path.startsWith("/products/")) {
            return decodeURIComponent(
                path.slice("/products/".length).split(/[?#]/)[0] || ""
            );
        }
        return target.replace(/^\/+/, "").split(/[?#]/)[0];
    }

    if (type === "category") {
        const fromQuery = path.match(/[?&]category=([^&]+)/i);
        if (fromQuery) return decodeURIComponent(fromQuery[1]);
        return target;
    }

    if (type === "subCategory") {
        const fromQuery = path.match(/[?&]subCategory=([^&]+)/i);
        if (fromQuery) return decodeURIComponent(fromQuery[1]);
        return target;
    }

    return target;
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

        const resolvedType = linkType || "none";
        const resolvedTarget = normalizeLinkTarget(resolvedType, linkTarget);

        const linkError = validateLink(resolvedType, resolvedTarget);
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
            linkType: resolvedType,
            linkTarget: resolvedTarget,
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
        const nextLinkTarget = normalizeLinkTarget(
            nextLinkType,
            linkTarget != null ? linkTarget : banner.linkTarget
        );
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
        if (linkTarget != null || linkType != null) {
            banner.linkTarget = nextLinkTarget;
        }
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