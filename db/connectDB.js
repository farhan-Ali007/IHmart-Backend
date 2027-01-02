const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config();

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
        globalCache._ihmartMongoose.promise = mongoose
            .connect(process.env.MONGO_URI)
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