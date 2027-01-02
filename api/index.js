const app = require("../server");
const connectDB = require("../db/connectDB");
const { seedSystemTags } = require("../services/seedSystemTags");

let bootPromise;

const ensureBoot = () => {
    if (!bootPromise) {
        bootPromise = (async () => {
            await connectDB();
            try {
                await seedSystemTags();
            } catch (err) {
                console.error("System tag seed failed:", err);
            }
        })();
    }
    return bootPromise;
};

/** Vercel serverless entry — same routes as local `server.js` (e.g. `/api/v1/...`). */
module.exports = async (req, res) => {
    await ensureBoot();
    return app(req, res);
};