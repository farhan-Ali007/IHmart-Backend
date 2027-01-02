const dns = require("dns");
const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config();

/**
 * Some ISPs / routers break Node's `querySrv` for `mongodb+srv://` (ECONNREFUSED).
 * Use public DNS for SRV lookups; override with MONGO_DNS_SERVERS=8.8.8.8,1.1.1.1
 */
const configureMongoDns = () => {
    const uri = process.env.MONGO_URI || "";
    if (!uri.startsWith("mongodb+srv://")) return;

    const fromEnv = process.env.MONGO_DNS_SERVERS?.trim();
    const servers = fromEnv
        ? fromEnv.split(",").map((s) => s.trim()).filter(Boolean)
        : ["8.8.8.8", "8.8.4.4", "1.1.1.1"];

    dns.setServers(servers);
};

/** Reuse connection on Vercel serverless (avoid exhausting Atlas connections). */
const globalCache = global;

if (!globalCache._ihmartMongoose) {
    globalCache._ihmartMongoose = { conn: null, promise: null };
}

const connectDB = async () => {
    if (globalCache._ihmartMongoose.conn) {
        return globalCache._ihmartMongoose.conn;
    }

    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is not set.");
    }

    if (!globalCache._ihmartMongoose.promise) {
        configureMongoDns();
        globalCache._ihmartMongoose.promise = mongoose
            .connect(process.env.MONGO_URI, {
                serverSelectionTimeoutMS: 15000,
            })
            .then((mongooseInstance) => {
                console.log("Connected to MongoDB");
                return mongooseInstance;
            })
            .catch((error) => {
                globalCache._ihmartMongoose.promise = null;
                console.error("Error connecting to MongoDB", error);
                throw error;
            });
    }

    globalCache._ihmartMongoose.conn =
        await globalCache._ihmartMongoose.promise;
    return globalCache._ihmartMongoose.conn;
};

module.exports = connectDB;