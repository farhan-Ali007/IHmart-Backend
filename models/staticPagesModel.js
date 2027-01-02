const mongoose = require("mongoose");
const {
    DEFAULT_STATIC_PAGES,
    STATIC_PAGE_SLUGS,
} = require("../data/defaultStaticPages");

const PAGES_DOC_ID = "static-pages";

const staticSectionSchema = new mongoose.Schema(
    {
        heading: { type: String, trim: true, default: "" },
        paragraphs: { type: [String], default: [] },
    },
    { _id: false }
);

const staticPageContentSchema = new mongoose.Schema(
    {
        title: { type: String, trim: true, required: true },
        sections: { type: [staticSectionSchema], default: [] },
    },
    { _id: false }
);

const pagesShape = {};
for (const slug of STATIC_PAGE_SLUGS) {
    pagesShape[slug] = { type: staticPageContentSchema };
}

const staticPagesBundleSchema = new mongoose.Schema(
    {
        _id: { type: String, default: PAGES_DOC_ID },
        pages: pagesShape,
    },
    { timestamps: true }
);

const mergeWithDefaults = (stored = {}) => {
    const out = {};
    for (const slug of STATIC_PAGE_SLUGS) {
        const fallback = DEFAULT_STATIC_PAGES[slug];
        const custom = stored[slug];
        if (custom?.title) {
            out[slug] = {
                title: custom.title,
                sections: Array.isArray(custom.sections)
                    ? custom.sections.map((s) => ({
                          heading: s?.heading?.trim() || "",
                          paragraphs: (s?.paragraphs || [])
                              .map((p) => String(p || "").trim())
                              .filter(Boolean),
                      }))
                    : [],
            };
        } else {
            out[slug] = fallback;
        }
    }
    return out;
};

staticPagesBundleSchema.statics.getBundle = async function getBundle() {
    let doc = await this.findById(PAGES_DOC_ID).lean();
    if (!doc) {
        doc = await this.create({
            _id: PAGES_DOC_ID,
            pages: DEFAULT_STATIC_PAGES,
        });
        doc = doc.toObject();
    }
    const stored =
        doc.pages && typeof doc.pages === "object"
            ? doc.pages
            : {};
    return { doc, pages: mergeWithDefaults(stored) };
};

module.exports = {
    StaticPagesBundle:
        mongoose.models.StaticPagesBundle ||
        mongoose.model("StaticPagesBundle", staticPagesBundleSchema),
    PAGES_DOC_ID,
    STATIC_PAGE_SLUGS,
    mergeWithDefaults,
};