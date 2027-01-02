/** Default policy / help copy — seeded when no DB record exists yet. */
const DEFAULT_STATIC_PAGES = {
    about: {
        title: "About us",
        sections: [
            {
                paragraphs: [
                    "IH Mart is your online destination for quality grooming, personal care, and electronics at fair prices — delivered across Pakistan with cash on delivery on eligible orders.",
                    "We source trusted brands, keep our listings accurate, and focus on fast support from order to delivery. Whether you are shopping for home use or stocking up, we are here to help you choose the right product.",
                ],
            },
            {
                heading: "Why shop with us",
                paragraphs: [
                    "Clear pricing, genuine products, and responsive customer service on WhatsApp and phone.",
                    "Easy order tracking and straightforward return support for damaged or wrong items (see our return policy).",
                ],
            },
            {
                heading: "Get in touch",
                paragraphs: [
                    "Questions about an order or a product? Visit our Contact page for phone, email, and social links — we are happy to help.",
                ],
            },
        ],
    },
    shipping: {
        title: "Shipping & delivery",
        sections: [
            {
                paragraphs: [
                    "We deliver across Pakistan. Delivery times depend on your city and carrier availability; most orders arrive within 3–7 business days after confirmation.",
                    "Shipping charges may apply based on order weight and destination. The amount shown at checkout (or communicated after order confirmation) is final unless we contact you about a remote-area surcharge.",
                    "You will receive updates by phone or SMS when your order is packed and dispatched.",
                ],
            },
        ],
    },
    faq: {
        title: "FAQ's",
        sections: [
            {
                heading: "How do I place an order?",
                paragraphs: [
                    "Browse products, add items to your cart, and complete checkout with your delivery details. Cash on delivery is available on eligible orders.",
                ],
            },
            {
                heading: "Can I change or cancel my order?",
                paragraphs: [
                    "Contact us as soon as possible after placing your order. We can help if your order has not yet been packed.",
                ],
            },
            {
                heading: "What payment methods do you accept?",
                paragraphs: [
                    "We primarily offer cash on delivery (COD). Other methods will be listed at checkout when available.",
                ],
            },
        ],
    },
    returns: {
        title: "Return & exchange policy",
        sections: [
            {
                paragraphs: [
                    "If you receive a damaged, defective, or wrong item, contact us within 48 hours of delivery with photos and your order details. We will arrange a replacement or refund where applicable.",
                    "Opened or used products (except when faulty) may not be eligible for return. Sale items may be final sale unless required otherwise by law.",
                    "Refunds for approved returns are processed after we receive and inspect the product.",
                ],
            },
        ],
    },
    privacy: {
        title: "Privacy policy",
        sections: [
            {
                paragraphs: [
                    "We collect information you provide at checkout (name, phone, address, email) to process and deliver orders and to contact you about your purchase.",
                    "We do not sell your personal data. We may share details with delivery partners only as needed to fulfill your order.",
                    "We use reasonable measures to protect your information. For questions about your data, use the contact details on our Contact page.",
                ],
            },
        ],
    },
    terms: {
        title: "Terms of service",
        sections: [
            {
                paragraphs: [
                    "By using IH Mart’s website and placing an order, you agree to these terms and our policies linked in the footer.",
                    "Product images and descriptions are for guidance; we aim to keep listings accurate. Prices and availability may change without notice until your order is confirmed.",
                    "We may refuse or cancel orders in cases of pricing errors, suspected fraud, or stock unavailability, and will notify you if that happens.",
                ],
            },
        ],
    },
};

const STATIC_PAGE_SLUGS = Object.freeze([
    "about",
    "shipping",
    "faq",
    "returns",
    "privacy",
    "terms",
]);

module.exports = {
    DEFAULT_STATIC_PAGES,
    STATIC_PAGE_SLUGS,
};