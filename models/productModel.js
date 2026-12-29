
const mongoose = require('mongoose');
const slugify = require('slugify');

const productImageSchema = new mongoose.Schema(
    {
        url: {
            type: String,
            required: true,
            trim: true,
        },
        publicId: {
            type: String,
            required: true,
            trim: true,
        },
        alt: {
            type: String,
            default: '',
            trim: true,
        },
    },
    { _id: false }
);

const faqSchema = new mongoose.Schema(
    {
        question: {
            type: String,
            required: true,
            trim: true,
        },
        answer: {
            type: String,
            required: true,
            trim: true,
        },
    },
    { _id: false }
);

const volumeTierSchema = new mongoose.Schema(
    {
        minQuantity: {
            type: Number,
            required: true,
            min: 1,
        },
        price: {
            type: Number,
            required: true,
            min: 0,
        },
    },
    { _id: false }
);

const productSchema = new mongoose.Schema(
    {
        // Basic Information
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200,
        },
        slug: {
            type: String,
            unique: true,
            lowercase: true,
            trim: true,
            index: true,
        },
        description: {
            type: String,
            required: true,
            trim: true,
        },
        longDescription: {
            type: String,
            trim: true,
            default: '',
        },

        // SEO
        seo: {
            metaTitle: {
                type: String,
                trim: true,
                default: '',
            },
            metaDescription: {
                type: String,
                trim: true,
                maxlength: 320,
                default: '',
            },
        },

        // Pricing
        price: {
            type: Number,
            required: true,
            min: 0,
        },
        salePrice: {
            type: Number,
            min: 0,
            validate: {
                validator(value) {
                    return value == null || value <= this.price;
                },
                message: 'Sale price cannot exceed the regular price.',
            },
        },

        // Special Offers
        specialOffer: {
            enabled: {
                type: Boolean,
                default: false,
            },
            price: {
                type: Number,
                min: 0,
            },
            startDate: Date,
            endDate: Date,
        },

        // Deal of the Day
        dealOfTheDay: {
            enabled: {
                type: Boolean,
                default: false,
            },
            price: {
                type: Number,
                min: 0,
            },
            startDate: Date,
            endDate: Date,
        },

        // Product Information
        sku: {
            type: String,
            trim: true,
            uppercase: true,
            sparse: true,
        },
        barcode: {
            type: String,
            trim: true,
            sparse: true,
        },
        brand: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Brand',
            default: null,
        },
        weight: {
            type: Number,
            min: 0,
            default: null,
        },
        weightUnit: {
            type: String,
            enum: ['g', 'kg', 'ml', 'l'],
            default: 'g',
        },

        // Categories & Tags
        categories: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Categories',
            },
        ],
        subCategory: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'SubCategory',
            default: null,
        },
        tags: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Tags',
            },
        ],

        // Inventory
        stock: {
            type: Number,
            required: true,
            min: 0,
            default: 0,
        },
        sold: {
            type: Number,
            default: 0,
            min: 0,
        },
        lowStockThreshold: {
            type: Number,
            default: 5,
            min: 0,
        },
        trackInventory: {
            type: Boolean,
            default: true,
        },

        // Shipping
        shipping: {
            freeShipping: {
                type: Boolean,
                default: false,
            },
            deliveryCharges: {
                type: Number,
                default: 250,
                min: 0,
            },
        },

        // Product Media
        images: {
            type: [productImageSchema],
            validate: {
                validator: images => images.length > 0,
                message: 'At least one product image is required.',
            },
        },

        // Reviews
        averageRating: {
            type: Number,
            default: 0,
            min: 0,
            max: 5,
        },
        totalReviews: {
            type: Number,
            default: 0,
            min: 0,
        },
        reviews: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Review',
            },
        ],

        // FAQs
        faqs: {
            type: [faqSchema],
            default: [],
        },

        // Volume Pricing
        volumePricing: {
            enabled: {
                type: Boolean,
                default: false,
            },
            tiers: {
                type: [volumeTierSchema],
                default: [],
            },
        },

        // Publishing
        status: {
            type: String,
            enum: ['draft', 'active', 'archived'],
            default: 'draft',
            index: true,
        },
        isFeatured: {
            type: Boolean,
            default: false,
        },

        /** Admin-controlled promo ribbon on cards (e.g. Sale, Clearance). */
        saleBadge: {
            enabled: {
                type: Boolean,
                default: false,
            },
            label: {
                type: String,
                trim: true,
                default: 'Sale',
                maxlength: 40,
            },
        },

        // Ownership
        creator: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

// Generate slug
productSchema.pre('validate', function () {
    if (this.isModified('title') && !this.slug) {
        this.slug = slugify(this.title, {
            lower: true,
            strict: true,
            trim: true,
        });
    }
});

// Shipping validation
productSchema.pre('validate', function () {
    if (this.shipping?.freeShipping) {
        this.shipping.deliveryCharges = 0;
    }
});

// Validate promotional prices
productSchema.pre('validate', function () {
    const regularPrice = this.price;

    for (const promotion of [
        this.specialOffer,
        this.dealOfTheDay,
    ]) {
        if (promotion?.enabled) {
            if (promotion.price == null || promotion.price > regularPrice) {
                this.invalidate(
                    promotion === this.specialOffer
                        ? 'specialOffer.price'
                        : 'dealOfTheDay.price',
                    'Promotional price must be set and cannot exceed the regular price.'
                );
            }

            if (
                promotion.startDate &&
                promotion.endDate &&
                promotion.startDate >= promotion.endDate
            ) {
                this.invalidate(
                    promotion === this.specialOffer
                        ? 'specialOffer.endDate'
                        : 'dealOfTheDay.endDate',
                    'Promotion end date must be after its start date.'
                );
            }
        }
    }
});

// Indexes
productSchema.index({
    title: 'text',
    description: 'text',
    longDescription: 'text',
});

productSchema.index({ categories: 1, status: 1 });
productSchema.index({ brand: 1, status: 1 });
productSchema.index({ price: 1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ sold: -1 });
productSchema.index({ averageRating: -1 });

const Product =
    mongoose.models.Product ||
    mongoose.model('Product', productSchema);

module.exports = Product;
