const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const mongoSanitize = require("express-mongo-sanitize");
const compression = require("compression");
const morgan = require("morgan");

const connectDB = require("./db/connectDB");
const authRoutes = require("./routes/authRoute");
const categoryRoutes = require("./routes/categoryRoute");
const subCategoryRoutes = require("./routes/subCategoryRoute");
const brandRoutes = require("./routes/brandRoute");
const tagRoutes = require("./routes/tagRoute");
const productRoutes = require("./routes/productRoute");
const orderRoutes = require("./routes/orderRoute");
const notificationRoutes = require("./routes/notificationRoute");
const bannerRoutes = require("./routes/bannerRoute");
const settingsRoutes = require("./routes/settingsRoute");
const staticPagesRoutes = require("./routes/staticPagesRoute");
const dashboardRoutes = require("./routes/dashboardRoute");
const adminRoutes = require("./routes/adminRoute");

const app = express();

const isProduction = process.env.NODE_ENV === "production";

app.use(
    cors({
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        credentials: true,
    })
);
app.use(morgan("dev"));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(compression({
    filter: (req, res) => {
        if (req.headers["x-no-compression"]) {
            return false;
        }
        return compression.filter(req, res);
    },
    level: isProduction ? 6 : 1,
    threshold: 1024,
}));
app.use(cookieParser());
app.use(helmet());
// Express 5: req.query is read-only; default middleware assigns to query and crashes
app.use((req, res, next) => {
    if (req.body && Object.keys(req.body).length > 0) {
        req.body = mongoSanitize.sanitize(req.body);
    }
    next();
});

//API Endpoints
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/category", categoryRoutes);
app.use("/api/v1/subCategory", subCategoryRoutes);
app.use("/api/v1/brand", brandRoutes);
app.use("/api/v1/tag", tagRoutes);
app.use("/api/v1/product", productRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/banners", bannerRoutes);
app.use("/api/v1/settings", settingsRoutes);
app.use("/api/v1/pages", staticPagesRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/admin", adminRoutes);

app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok", version: process.version });
});

app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            message:
                "Invalid JSON in request body. Use double quotes for keys and strings, no trailing commas, no comments.",
        });
    }
    next(err);
});

const { seedSystemTags } = require("./services/seedSystemTags");

const startServer = async () => {
    await connectDB();
    try {
        await seedSystemTags();
    } catch (err) {
        console.error("System tag seed failed:", err);
    }
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
};

if (!process.env.VERCEL) {
    startServer();
}

module.exports = app;