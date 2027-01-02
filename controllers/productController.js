const fs = require("fs").promises;
const mongoose = require("mongoose");

const Product = require("../models/productModel");
const Brand = require("../models/brandModel");
const Category = require("../models/categoryModel");
const SubCategory = require("../models/subCategoryModel");
const Tag = require("../models/tagModel");
const { uploadImage, deleteImage } = require("../config/cloudinary");
const { checkProductStockAlerts } = require("../services/notificationService");

const ALLOWED_FIELDS = [
    "title",
    "slug",
    "description",
    "longDescription",
    "seo",
    "price",
    "salePrice",
    "sku",
    "barcode",
    "brand",
    "categories",
    "subCategory",
    "tags",
    "stock",
    "lowStockThreshold",
    "trackInventory",
    "shipping",
    "faqs",
    "status",
    "isFeatured",
    "saleBadge",
    "specialOffer",
    "weight",
    "weightUnit",
];

const PUBLIC_POPULATE = [
    { path: "brand", select: "name slug logo alt" },
    { path: "categories", select: "name slug Image alt" },
    { path: "subCategory", select: "name slug image" },
    { path: "tags", select: "name" },
];

const parsePayload = (body) => {
    if (!body || typeof body !== "object") {
        return { error: "Request body is missing." };
    }

    let payload = {};
    if (typeof body.data === "string" && body.data.trim()) {
        try {
            payload = JSON.parse(body.data);
        } catch {
            return { error: "Invalid JSON in data field." };
        }
    } else {
        payload = { ...body };
        delete payload.data;
    }

    if (!payload || typeof payload !== "object") {
        return { error: "Invalid product payload." };
    }

    return { payload };
};

const toObjectId = (value, label) => {
    if (value == null || value === "") return null;
    if (!mongoose.Types.ObjectId.isValid(value)) {
        throw new Error(`Invalid ${label} id.`);
    }
    return new mongoose.Types.ObjectId(value);
};

const toObjectIdArray = (values, label) => {
    if (!Array.isArray(values) || values.length === 0) {
        throw new Error(`${label} must be a non-empty array.`);
    }
    return values.map((id) => toObjectId(id, label));
};

const pickFields = (payload) => {
    const doc = {};
    for (const key of ALLOWED_FIELDS) {
        if (payload[key] !== undefined) {
            doc[key] = payload[key];
        }
    }
    return doc;
};

const normalizePromotionFields = (fields) => {
    if (fields.specialOffer !== undefined) {
        const so = fields.specialOffer && typeof fields.specialOffer === "object"
            ? { ...fields.specialOffer }
            : { enabled: false };

        if (so.price != null && so.price !== "") {
            so.price = Number(so.price);
        }
        if (so.startDate) {
            so.startDate = new Date(so.startDate);
        } else if (so.startDate === "" || so.startDate === null) {
            so.startDate = undefined;
        }
        if (so.endDate) {
            so.endDate = new Date(so.endDate);
        } else if (so.endDate === "" || so.endDate === null) {
            so.endDate = undefined;
        }
        fields.specialOffer = so;
    }

    if (fields.faqs !== undefined) {
        fields.faqs = (Array.isArray(fields.faqs) ? fields.faqs : [])
            .map((row) => ({
                question: String(row?.question || "").trim(),
                answer: String(row?.answer || "").trim(),
            }))
            .filter((row) => row.question && row.answer);
    }

    if (fields.saleBadge !== undefined && fields.saleBadge) {
        fields.saleBadge = {
            enabled: Boolean(fields.saleBadge.enabled),
            label: String(fields.saleBadge.label || "Sale").trim().slice(0, 40),
        };
    }

    if (fields.salePrice === "" || fields.salePrice === undefined) {
        if (Object.prototype.hasOwnProperty.call(fields, "salePrice")) {
            fields.salePrice = null;
        }
    } else if (fields.salePrice != null) {
        fields.salePrice = Number(fields.salePrice);
        if (!Number.isFinite(fields.salePrice)) {
            fields.salePrice = null;
        }
    }

    const specialOn = Boolean(fields.specialOffer?.enabled);
    const saleSet =
        fields.salePrice != null && Number.isFinite(fields.salePrice);

    if (specialOn) {
        fields.salePrice = null;
        if (!fields.saleBadge) {
            fields.saleBadge = { enabled: false, label: "Sale" };
        } else {
            fields.saleBadge.enabled = false;
        }
    } else if (saleSet && fields.specialOffer !== undefined) {
        fields.specialOffer = { enabled: false };
    } else if (fields.salePrice === null) {
        if (!fields.saleBadge) {
            fields.saleBadge = { enabled: false, label: "Sale" };
        } else {
            fields.saleBadge.enabled = false;
        }
        if (!fields.specialOffer) {
            fields.specialOffer = { enabled: false };
        }
    }

    if (fields.saleBadge?.enabled && !saleSet && !specialOn) {
        fields.saleBadge.enabled = false;
    }

    if (fields.seo !== undefined) {
        const raw =
            fields.seo && typeof fields.seo === "object" ? fields.seo : {};
        fields.seo = {
            metaTitle: String(raw.metaTitle || "").trim(),
            metaDescription: String(raw.metaDescription || "").trim(),
        };
    }
};

const normalizeRefs = async (fields, { existingCategories } = {}) => {
    if (fields.brand !== undefined) {
        if (fields.brand === null || fields.brand === "") {
            fields.brand = null;
        } else {
            const brandId = toObjectId(fields.brand, "brand");
            const brand = await Brand.findById(brandId);
            if (!brand) throw new Error("Brand not found.");
            fields.brand = brandId;
        }
    }

    if (fields.categories !== undefined) {
        fields.categories = await toObjectIdArray(fields.categories, "category");
        const count = await Category.countDocuments({
            _id: { $in: fields.categories },
        });
        if (count !== fields.categories.length) {
            throw new Error("One or more categories were not found.");
        }
    }

    if (fields.subCategory !== undefined) {
        if (fields.subCategory === null || fields.subCategory === "") {
            fields.subCategory = null;
        } else {
            const subId = toObjectId(fields.subCategory, "subCategory");
            const sub = await SubCategory.findById(subId);
            if (!sub) throw new Error("Subcategory not found.");
            const categoryIds =
                fields.categories?.length > 0
                    ? fields.categories
                    : existingCategories;
            if (categoryIds?.length) {
                const inList = categoryIds.some((id) => id.equals(sub.category));
                if (!inList) {
                    throw new Error(
                        "Subcategory does not belong to the selected categories."
                    );
                }
            }
            fields.subCategory = subId;
        }
    }

    if (fields.tags !== undefined) {
        if (!Array.isArray(fields.tags)) {
            throw new Error("tags must be an array.");
        }
        if (fields.tags.length === 0) {
            fields.tags = [];
        } else {
            fields.tags = fields.tags.map((id) => toObjectId(id, "tag"));
            const count = await Tag.countDocuments({ _id: { $in: fields.tags } });
            if (count !== fields.tags.length) {
                throw new Error("One or more tags were not found.");
            }
        }
    }
};

const uploadFiles = async (files, imageAlts = []) => {
    const images = [];
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
            const uploaded = await uploadImage(file);
            images.push({
                url: uploaded.url,
                publicId: uploaded.public_id,
                alt:
                    typeof imageAlts[i] === "string"
                        ? imageAlts[i].trim()
                        : "",
            });
        } finally {
            if (file.path) {
                await fs.unlink(file.path).catch(() => {});
            }
        }
    }
    return images;
};

const deleteProductImages = async (images = []) => {
    for (const image of images) {
        if (image?.publicId) {
            await deleteImage(image.publicId).catch((err) => {
                console.error("Cloudinary delete failed:", image.publicId, err);
            });
        }
    }
};

const assertProductHasImages = (images) => {
    if (!Array.isArray(images) || images.length === 0) {
        throw new Error("At least one product image is required.");
    }
    if (images.length > 10) {
        throw new Error("A maximum of 10 images is allowed.");
    }
};

const applyExistingImagesOrder = async (product, nextImages) => {
    assertProductHasImages(nextImages);
    const byPublicId = new Map(
        (product.images || []).map((img) => [String(img.publicId), img])
    );
    const normalized = [];
    for (const entry of nextImages) {
        const publicId = String(entry?.publicId || "");
        if (!publicId || !byPublicId.has(publicId)) {
            throw new Error("Invalid image in images list.");
        }
        const prev = byPublicId.get(publicId);
        normalized.push({
            url: prev.url,
            publicId: prev.publicId,
            alt:
                typeof entry.alt === "string" ? entry.alt.trim() : prev.alt || "",
        });
    }
    const kept = new Set(normalized.map((i) => i.publicId));
    const removed = (product.images || []).filter(
        (img) => !kept.has(img.publicId)
    );
    if (removed.length) {
        await deleteProductImages(removed);
    }
    return normalized;
};

const buildImagesFromSlots = async (
    product,
    slots,
    files,
    imageAlts = []
) => {
    if (!Array.isArray(slots) || slots.length === 0) {
        throw new Error("imageSlots must be a non-empty array.");
    }
    assertProductHasImages(slots);

    const byPublicId = new Map(
        (product?.images || []).map((img) => [String(img.publicId), img])
    );
    const images = [];
    const uploadedPaths = [];

    for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (slot?.existingPublicId) {
            const publicId = String(slot.existingPublicId);
            const prev = byPublicId.get(publicId);
            if (!prev) {
                throw new Error("One or more existing images were not found.");
            }
            images.push({
                url: prev.url,
                publicId: prev.publicId,
                alt:
                    typeof imageAlts[i] === "string"
                        ? imageAlts[i].trim()
                        : prev.alt || "",
            });
            continue;
        }
        if (slot?.newFileIndex != null) {
            const idx = Number(slot.newFileIndex);
            const file = files[idx];
            if (!file) {
                throw new Error("Missing image upload for imageSlots.");
            }
            try {
                const uploaded = await uploadImage(file);
                images.push({
                    url: uploaded.url,
                    publicId: uploaded.public_id,
                    alt:
                        typeof imageAlts[i] === "string"
                            ? imageAlts[i].trim()
                            : "",
                });
            } finally {
                if (file.path) {
                    uploadedPaths.push(file.path);
                }
            }
            continue;
        }
        throw new Error("Each imageSlots entry must include existingPublicId or newFileIndex.");
    }

    for (const filePath of uploadedPaths) {
        await fs.unlink(filePath).catch(() => {});
    }

    if (product?.images?.length) {
        const kept = new Set(images.map((img) => img.publicId));
        const removed = product.images.filter((img) => !kept.has(img.publicId));
        if (removed.length) {
            await deleteProductImages(removed);
        }
    }

    return images;
};

const sendDuplicateKey = (res, error) => {
    if (error?.code === 11000) {
        const field = Object.keys(error.keyPattern || {})[0] || "field";
        return res.status(409).json({ message: `Duplicate ${field}.` });
    }
    return null;
};

const createProduct = async (req, res) => {
    try {
        const parsed = parsePayload(req.body);
        if (parsed.error) {
            return res.status(400).json({ message: parsed.error });
        }

        const { payload } = parsed;
        const files = req.files || [];

        if (!files.length) {
            return res.status(400).json({
                message:
                    "At least one image is required. Use multipart form-data with images[] and a data JSON field.",
            });
        }

        if (!payload.title?.trim() || !payload.description?.trim()) {
            return res.status(400).json({
                message: "title and description are required in data.",
            });
        }
        if (payload.price == null || Number(payload.price) < 0) {
            return res.status(400).json({ message: "Valid price is required." });
        }

        const fields = pickFields(payload);
        fields.price = Number(fields.price);
        if (fields.stock != null) fields.stock = Number(fields.stock);
        normalizePromotionFields(fields);

        await normalizeRefs(fields);

        const images = await uploadFiles(files, payload.imageAlts || []);
        fields.images = images;
        fields.creator = req.user._id;

        const product = await Product.create(fields);

        const populated = await Product.findById(product._id).populate(
            PUBLIC_POPULATE
        );

        res.status(201).json({
            success: true,
            message: "Product created.",
            product: populated,
        });
    } catch (error) {
        if (sendDuplicateKey(res, error)) return;
        console.error("Error in createProduct:", error);
        if (error.name === "ValidationError") {
            return res.status(400).json({ message: error.message });
        }
        if (error.message) {
            return res.status(400).json({ message: error.message });
        }
        res.status(500).json({ message: "Internal server error" });
    }
};

const effectivePriceExpr = {
    $cond: {
        if: {
            $and: [
                { $ne: [{ $ifNull: ["$salePrice", null] }, null] },
                { $lt: ["$salePrice", "$price"] },
            ],
        },
        then: "$salePrice",
        else: "$price",
    },
};

const parseCatalogSort = (sortKey) => {
    switch (String(sortKey || "").trim()) {
        case "price_asc":
            return { price: 1, createdAt: -1 };
        case "price_desc":
            return { price: -1, createdAt: -1 };
        case "newest":
        default:
            return { createdAt: -1 };
    }
};

const escapeRegex = (value) =>
    String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Regex search so filters (price $expr, category, etc.) can combine — $text cannot. */
const buildCatalogSearchClause = (search) => {
    const term = String(search || "").trim();
    if (!term) return null;
    const pattern = escapeRegex(term);
    return {
        $or: [
            { title: { $regex: pattern, $options: "i" } },
            { description: { $regex: pattern, $options: "i" } },
            { longDescription: { $regex: pattern, $options: "i" } },
        ],
    };
};

const buildPublicProductFilter = async (query) => {
    const clauses = [{ status: "active" }];

    const brandList = String(query.brands || "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
    if (brandList.length > 0) {
        clauses.push({
            brand: {
                $in: brandList.map((id) => toObjectId(id, "brand")),
            },
        });
    } else if (query.brand) {
        clauses.push({ brand: toObjectId(query.brand, "brand") });
    }

    if (query.category) {
        const catId = toObjectId(query.category, "category");
        const subIds = await SubCategory.find({ category: catId }).distinct(
            "_id"
        );
        const categoryOr = [{ categories: catId }];
        if (subIds.length > 0) {
            categoryOr.push({ subCategory: { $in: subIds } });
        }
        clauses.push({ $or: categoryOr });
    }
    if (query.subCategory) {
        clauses.push({
            subCategory: toObjectId(query.subCategory, "subCategory"),
        });
    }
    if (query.featured === "true") {
        clauses.push({ isFeatured: true });
    }

    const searchClause = buildCatalogSearchClause(query.search);
    if (searchClause) clauses.push(searchClause);

    const minPrice = query.minPrice != null ? Number(query.minPrice) : null;
    const maxPrice = query.maxPrice != null ? Number(query.maxPrice) : null;
    const priceExprs = [];
    if (Number.isFinite(minPrice) && minPrice >= 0) {
        priceExprs.push({ $gte: [effectivePriceExpr, minPrice] });
    }
    if (Number.isFinite(maxPrice) && maxPrice >= 0) {
        priceExprs.push({ $lte: [effectivePriceExpr, maxPrice] });
    }
    if (priceExprs.length === 1) {
        clauses.push({ $expr: priceExprs[0] });
    } else if (priceExprs.length > 1) {
        clauses.push({ $expr: { $and: priceExprs } });
    }

    if (clauses.length === 1) return clauses[0];
    return { $and: clauses };
};

const getPublicCatalogMeta = async (req, res) => {
    try {
        const [boundsRow, brandIds] = await Promise.all([
            Product.aggregate([
                { $match: { status: "active" } },
                {
                    $group: {
                        _id: null,
                        minPrice: { $min: effectivePriceExpr },
                        maxPrice: { $max: effectivePriceExpr },
                    },
                },
            ]),
            Product.distinct("brand", {
                status: "active",
                brand: { $ne: null },
            }),
        ]);

        const brands = await Brand.find({
            _id: { $in: brandIds.filter(Boolean) },
        })
            .select("name slug logo alt")
            .sort({ name: 1 });

        const bounds = boundsRow[0] || { minPrice: 0, maxPrice: 0 };

        res.status(200).json({
            success: true,
            minPrice: Math.floor(bounds.minPrice || 0),
            maxPrice: Math.ceil(bounds.maxPrice || 0),
            brands,
        });
    } catch (error) {
        console.error("Error in getPublicCatalogMeta:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getProductSearchSuggestions = async (req, res) => {
    try {
        const term = String(req.query.q || req.query.search || "").trim();
        const limit = Math.min(
            15,
            Math.max(1, parseInt(req.query.limit, 10) || 10)
        );

        if (term.length < 2) {
            return res.status(200).json({ success: true, suggestions: [] });
        }

        const pattern = escapeRegex(term);
        const products = await Product.find({
            status: "active",
            title: { $regex: pattern, $options: "i" },
        })
            .select("title slug")
            .sort({ sold: -1, createdAt: -1 })
            .limit(limit)
            .lean();

        res.status(200).json({
            success: true,
            suggestions: products.map((p) => ({
                title: p.title,
                slug: p.slug,
            })),
        });
    } catch (error) {
        console.error("Error in getProductSearchSuggestions:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getPublicProducts = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            50,
            Math.max(1, parseInt(req.query.limit, 10) || 20)
        );
        const skip = (page - 1) * limit;

        const filter = await buildPublicProductFilter(req.query);
        const sort = parseCatalogSort(req.query.sort);

        const [products, total] = await Promise.all([
            Product.find(filter)
                .sort(sort)
                .skip(skip)
                .limit(limit)
                .populate(PUBLIC_POPULATE)
                .select("-reviews"),
            Product.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            products,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit) || 1,
            },
        });
    } catch (error) {
        console.error("Error in getPublicProducts:", error);
        res.status(400).json({
            message: error.message || "Could not fetch products.",
        });
    }
};

const getAdminProducts = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            100,
            Math.max(1, parseInt(req.query.limit, 10) || 20)
        );
        const skip = (page - 1) * limit;

        const filter = {};
        if (req.query.status) {
            filter.status = req.query.status;
        }
        if (req.query.search?.trim()) {
            const pattern = escapeRegex(req.query.search.trim());
            filter.title = { $regex: pattern, $options: "i" };
        }

        if (req.query.stock === "low") {
            filter.trackInventory = { $ne: false };
            filter.$expr = {
                $and: [
                    { $gt: ["$stock", 0] },
                    { $lte: ["$stock", "$lowStockThreshold"] },
                ],
            };
        } else if (req.query.stock === "out") {
            filter.trackInventory = { $ne: false };
            filter.stock = 0;
        }

        const [products, total] = await Promise.all([
            Product.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate(PUBLIC_POPULATE)
                .populate("creator", "username email"),
            Product.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            products,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit) || 1,
            },
        });
    } catch (error) {
        console.error("Error in getAdminProducts:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getProductBySlug = async (req, res) => {
    try {
        const product = await Product.findOne({
            slug: req.params.slug,
            status: "active",
        })
            .populate(PUBLIC_POPULATE)
            .select("-reviews")
            .lean();

        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        res.status(200).json({ success: true, product });
    } catch (error) {
        console.error("Error in getProductBySlug:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const collectRelatedProductIds = async (product, limit = 5) => {
    const exclude = [product._id];
    const collected = [];

    const take = async (extraFilter) => {
        const need = limit - collected.length;
        if (need <= 0) return;
        const docs = await Product.find({
            status: "active",
            _id: { $nin: exclude },
            ...extraFilter,
        })
            .sort({ createdAt: -1 })
            .limit(need)
            .select("_id")
            .lean();
        for (const doc of docs) {
            exclude.push(doc._id);
            collected.push(doc._id);
        }
    };

    if (product.categories?.length) {
        await take({ categories: { $in: product.categories } });
    }
    if (product.subCategory && collected.length < limit) {
        await take({ subCategory: product.subCategory });
    }
    if (product.brand && collected.length < limit) {
        await take({ brand: product.brand });
    }
    if (collected.length < limit) {
        const remaining = limit - collected.length;
        const sampled = await Product.aggregate([
            { $match: { status: "active", _id: { $nin: exclude } } },
            { $sample: { size: remaining } },
            { $project: { _id: 1 } },
        ]);
        for (const doc of sampled) {
            collected.push(doc._id);
        }
    }

    return collected;
};

const getRelatedProductsBySlug = async (req, res) => {
    try {
        const limit = Math.min(
            10,
            Math.max(1, parseInt(req.query.limit, 10) || 5)
        );
        const product = await Product.findOne({
            slug: req.params.slug,
            status: "active",
        })
            .select("_id categories subCategory brand")
            .lean();

        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        const ids = await collectRelatedProductIds(product, limit);
        if (ids.length === 0) {
            return res.status(200).json({ success: true, products: [] });
        }

        const products = await Product.find({ _id: { $in: ids } })
            .populate(PUBLIC_POPULATE)
            .select("-reviews")
            .lean();

        const orderMap = new Map(ids.map((id, i) => [id.toString(), i]));
        products.sort(
            (a, b) =>
                orderMap.get(a._id.toString()) -
                orderMap.get(b._id.toString())
        );

        res.status(200).json({ success: true, products });
    } catch (error) {
        console.error("Error in getRelatedProductsBySlug:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getProductById = async (req, res) => {
    try {
        const product = await Product.findById(req.params.id)
            .populate(PUBLIC_POPULATE)
            .populate("creator", "username email");

        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        res.status(200).json({ success: true, product });
    } catch (error) {
        console.error("Error in getProductById:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const updateProduct = async (req, res) => {
    try {
        const { id } = req.params;
        const product = await Product.findById(id);
        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        const parsed = parsePayload(req.body);
        if (parsed.error) {
            return res.status(400).json({ message: parsed.error });
        }

        const { payload } = parsed;
        const files = req.files || [];

        const hasImageUpdate =
            Array.isArray(payload.imageSlots) ||
            (Array.isArray(payload.images) && payload.images.length > 0);

        if (
            !files.length &&
            !hasImageUpdate &&
            Object.keys(pickFields(payload)).length === 0
        ) {
            return res.status(400).json({
                message: "Nothing to update. Send data and/or new images.",
            });
        }

        const fields = pickFields(payload);
        if (fields.price != null) fields.price = Number(fields.price);
        if (fields.stock != null) fields.stock = Number(fields.stock);
        normalizePromotionFields(fields);

        await normalizeRefs(fields, {
            existingCategories: product.categories,
        });

        const hasImageSlots = Array.isArray(payload.imageSlots);
        const hasImagesOnly =
            Array.isArray(payload.images) && payload.images.length > 0;

        if (hasImageSlots) {
            fields.images = await buildImagesFromSlots(
                product,
                payload.imageSlots,
                files,
                payload.imageAlts || []
            );
        } else if (hasImagesOnly && !files.length) {
            fields.images = await applyExistingImagesOrder(
                product,
                payload.images
            );
        } else if (files.length) {
            await deleteProductImages(product.images);
            fields.images = await uploadFiles(files, payload.imageAlts || []);
        }

        const stockTouched =
            fields.stock != null || fields.lowStockThreshold != null;

        if (Object.prototype.hasOwnProperty.call(fields, "salePrice")) {
            product.salePrice =
                fields.salePrice === null ? null : fields.salePrice;
            delete fields.salePrice;
        }

        Object.assign(product, fields);
        await product.save();

        if (stockTouched) {
            try {
                await checkProductStockAlerts(product);
            } catch (alertError) {
                console.error("Stock alert failed:", alertError);
            }
        }

        const updated = await Product.findById(id).populate(PUBLIC_POPULATE);

        res.status(200).json({
            success: true,
            message: "Product updated.",
            product: updated,
        });
    } catch (error) {
        if (sendDuplicateKey(res, error)) return;
        console.error("Error in updateProduct:", error);
        res.status(400).json({
            message: error.message || "Could not update product.",
        });
    }
};

const deleteProduct = async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        await deleteProductImages(product.images);
        await product.deleteOne();

        res.status(200).json({
            success: true,
            message: "Product deleted.",
        });
    } catch (error) {
        console.error("Error in deleteProduct:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const sendProductFeedPage = async (res, pageIds, page, limit, totalCount) => {
    const total =
        totalCount != null ? totalCount : Array.isArray(pageIds) ? pageIds.length : 0;
    const slice = Array.isArray(pageIds) ? pageIds : [];

    if (slice.length === 0) {
        return res.status(200).json({
            success: true,
            products: [],
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit) || 1,
                hasMore: false,
            },
        });
    }

    const products = await Product.find({ _id: { $in: slice } })
        .populate(PUBLIC_POPULATE)
        .select("-reviews");

    const orderMap = new Map(
        slice.map((id, index) => [id.toString(), index])
    );
    products.sort(
        (a, b) =>
            orderMap.get(a._id.toString()) - orderMap.get(b._id.toString())
    );

    const pages = Math.ceil(total / limit) || 1;

    return res.status(200).json({
        success: true,
        products,
        pagination: {
            page,
            limit,
            total,
            pages,
            hasMore: page < pages,
        },
    });
};

const parseFeedPagination = (req) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
        20,
        Math.max(1, parseInt(req.query.limit, 10) || 8)
    );
    return { page, limit };
};

const TRENDING_TAG_NAME = "trending";

const countActiveProducts = () =>
    Product.countDocuments({ status: "active" });

const buildTrendingFeedOrder = async (page, limit) => {
    const trendingTag = await Tag.findOne({
        name: new RegExp(`^${TRENDING_TAG_NAME}$`, "i"),
    });

    let trendingIds = [];
    if (trendingTag) {
        const docs = await Product.find({
            status: "active",
            tags: trendingTag._id,
        })
            .sort({ createdAt: -1 })
            .select("_id")
            .lean();
        trendingIds = docs.map((d) => d._id);
    }

    const total = await countActiveProducts();
    const skip = (page - 1) * limit;
    const end = skip + limit;
    const sliceFromTrending = trendingIds.slice(skip, end);
    let slice = [...sliceFromTrending];

    if (slice.length < limit) {
        const need = limit - slice.length;
        const otherSkip = Math.max(0, skip - trendingIds.length);
        const others = await Product.find({
            status: "active",
            ...(trendingIds.length ? { _id: { $nin: trendingIds } } : {}),
        })
            .sort({ createdAt: -1 })
            .skip(otherSkip)
            .limit(need)
            .select("_id")
            .lean();
        slice = [...slice, ...others.map((o) => o._id)];
    }

    return { ids: slice, total };
};

/** Trending tag first, then newest active products (homepage rail). */
const getTrendingFeed = async (req, res) => {
    try {
        const { page, limit } = parseFeedPagination(req);
        const { ids, total } = await buildTrendingFeedOrder(page, limit);
        await sendProductFeedPage(res, ids, page, limit, total);
    } catch (error) {
        console.error("Error in getTrendingFeed:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

/** Tags bestseller / bestsellers (manual), then most sold (active). */
const BEST_SELLER_TAG_PATTERN = /^bestsellers?$/i;

const buildBestsellersFeedOrder = async (page, limit) => {
    const tags = await Tag.find({ name: BEST_SELLER_TAG_PATTERN }).select("_id");
    const tagIds = tags.map((t) => t._id);

    let taggedIds = [];
    if (tagIds.length > 0) {
        const tagged = await Product.find({
            status: "active",
            tags: { $in: tagIds },
        })
            .sort({ sold: -1, createdAt: -1 })
            .select("_id")
            .lean();
        taggedIds = tagged.map((d) => d._id);
    }

    const total = await countActiveProducts();
    const skip = (page - 1) * limit;
    const end = skip + limit;
    const sliceFromTagged = taggedIds.slice(skip, end);
    let slice = [...sliceFromTagged];

    if (slice.length < limit) {
        const need = limit - slice.length;
        const otherSkip = Math.max(0, skip - taggedIds.length);
        const rest = await Product.find({
            status: "active",
            ...(taggedIds.length ? { _id: { $nin: taggedIds } } : {}),
        })
            .sort({ sold: -1, createdAt: -1 })
            .skip(otherSkip)
            .limit(need)
            .select("_id")
            .lean();
        slice = [...slice, ...rest.map((r) => r._id)];
    }

    return { ids: slice, total };
};

const getBestsellersFeed = async (req, res) => {
    try {
        const { page, limit } = parseFeedPagination(req);
        const { ids, total } = await buildBestsellersFeedOrder(page, limit);
        await sendProductFeedPage(res, ids, page, limit, total);
    } catch (error) {
        console.error("Error in getBestsellersFeed:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const NEW_ARRIVAL_TAG_NAME = "new";

const buildNewArrivalsFeedOrder = async (page, limit) => {
    const newTag = await Tag.findOne({
        name: new RegExp(`^${NEW_ARRIVAL_TAG_NAME}$`, "i"),
    });

    let taggedIds = [];
    if (newTag) {
        const tagged = await Product.find({
            status: "active",
            tags: newTag._id,
        })
            .sort({ createdAt: -1 })
            .select("_id")
            .lean();
        taggedIds = tagged.map((d) => d._id);
    }

    const total = await countActiveProducts();
    const skip = (page - 1) * limit;
    const end = skip + limit;
    const sliceFromTagged = taggedIds.slice(skip, end);
    let slice = [...sliceFromTagged];

    if (slice.length < limit) {
        const need = limit - slice.length;
        const otherSkip = Math.max(0, skip - taggedIds.length);
        const rest = await Product.find({
            status: "active",
            ...(taggedIds.length ? { _id: { $nin: taggedIds } } : {}),
        })
            .sort({ createdAt: -1 })
            .skip(otherSkip)
            .limit(need)
            .select("_id")
            .lean();
        slice = [...slice, ...rest.map((r) => r._id)];
    }

    return { ids: slice, total };
};

/** `new` tag first, then newest active products. */
const getNewArrivalsFeed = async (req, res) => {
    try {
        const { page, limit } = parseFeedPagination(req);
        const { ids, total } = await buildNewArrivalsFeedOrder(page, limit);
        await sendProductFeedPage(res, ids, page, limit, total);
    } catch (error) {
        console.error("Error in getNewArrivalsFeed:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

module.exports = {
    createProduct,
    getPublicCatalogMeta,
    getProductSearchSuggestions,
    getPublicProducts,
    getTrendingFeed,
    getNewArrivalsFeed,
    getBestsellersFeed,
    getAdminProducts,
    getProductBySlug,
    getRelatedProductsBySlug,
    getProductById,
    updateProduct,
    deleteProduct,
};