const {
    StaticPagesBundle,
    STATIC_PAGE_SLUGS,
    mergeWithDefaults,
} = require("../models/staticPagesModel");

const TITLE_MAX = 120;
const HEADING_MAX = 120;
const SECTION_MAX = 30;
const PARAGRAPHS_PER_SECTION_MAX = 25;
const PARAGRAPH_MAX_CHARS = 8000;

const normalizeSections = (sections) => {
    if (!Array.isArray(sections)) {
        return { error: "sections must be an array." };
    }
    if (sections.length > SECTION_MAX) {
        return { error: `Maximum ${SECTION_MAX} sections per page.` };
    }
    const out = [];
    for (const raw of sections) {
        const heading = String(raw?.heading ?? "").trim();
        if (heading.length > HEADING_MAX) {
            return {
                error: `Section headings must be ${HEADING_MAX} characters or less.`,
            };
        }
        const paragraphs = Array.isArray(raw?.paragraphs)
            ? raw.paragraphs
                  .map((p) => String(p || "").trim())
                  .filter(Boolean)
            : [];
        if (paragraphs.length > PARAGRAPHS_PER_SECTION_MAX) {
            return {
                error: `Maximum ${PARAGRAPHS_PER_SECTION_MAX} paragraphs per section.`,
            };
        }
        for (const p of paragraphs) {
            if (p.length > PARAGRAPH_MAX_CHARS) {
                return {
                    error: `Each paragraph must be ${PARAGRAPH_MAX_CHARS} characters or less.`,
                };
            }
        }
        if (!heading && paragraphs.length === 0) continue;
        out.push({ heading, paragraphs });
    }
    if (out.length === 0) {
        return { error: "Add at least one section with text." };
    }
    return { sections: out };
};

const getPublicStaticPage = async (req, res) => {
    try {
        const slug = String(req.params.slug || "").trim();
        if (!STATIC_PAGE_SLUGS.includes(slug)) {
            return res.status(404).json({ message: "Page not found." });
        }
        const { pages } = await StaticPagesBundle.getBundle();
        res.status(200).json({ success: true, page: pages[slug] });
    } catch (error) {
        console.error("Error in getPublicStaticPage:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getAdminStaticPages = async (req, res) => {
    try {
        const { pages } = await StaticPagesBundle.getBundle();
        res.status(200).json({ success: true, pages, slugs: [...STATIC_PAGE_SLUGS] });
    } catch (error) {
        console.error("Error in getAdminStaticPages:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const updateAdminStaticPage = async (req, res) => {
    try {
        const slug = String(req.params.slug || "").trim();
        if (!STATIC_PAGE_SLUGS.includes(slug)) {
            return res.status(404).json({ message: "Page not found." });
        }
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({ message: "Request body is required." });
        }

        const title = String(req.body.title || "").trim();
        if (!title) {
            return res.status(400).json({ message: "Page title is required." });
        }
        if (title.length > TITLE_MAX) {
            return res.status(400).json({
                message: `Title must be ${TITLE_MAX} characters or less.`,
            });
        }

        const normalized = normalizeSections(req.body.sections);
        if (normalized.error) {
            return res.status(400).json({ message: normalized.error });
        }

        await StaticPagesBundle.findByIdAndUpdate(
            "static-pages",
            {
                $set: {
                    [`pages.${slug}`]: {
                        title,
                        sections: normalized.sections,
                    },
                },
            },
            { upsert: true, new: true }
        );

        const { pages } = await StaticPagesBundle.getBundle();
        res.status(200).json({
            success: true,
            message: "Page content saved.",
            page: pages[slug],
        });
    } catch (error) {
        console.error("Error in updateAdminStaticPage:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

module.exports = {
    getPublicStaticPage,
    getAdminStaticPages,
    updateAdminStaticPage,
};