/**
 * Copy all collections from local MongoDB to Atlas (same DB name, e.g. ihmart).
 *
 * Usage (from backend/):
 *   1. Ensure local mongod is running with your data.
 *   2. MONGO_URI in .env = Atlas .../ihmart?...
 *   3. node scripts/migrate-local-to-atlas.js
 *
 * Optional: MONGO_URI_LOCAL=mongodb://localhost:27017/ihmart
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");

const LOCAL_URI =
    process.env.MONGO_URI_LOCAL || "mongodb://localhost:27017/ihmart";
const ATLAS_URI = process.env.MONGO_URI;

if (!ATLAS_URI || ATLAS_URI.includes("localhost")) {
    console.error("Set MONGO_URI in .env to your Atlas connection string (ihmart DB).");
    process.exit(1);
}

const copyCollection = async (localDb, atlasDb, name) => {
    const src = localDb.collection(name);
    const dest = atlasDb.collection(name);
    const total = await src.countDocuments();
    if (total === 0) {
        console.log(`  ${name}: (empty, skip)`);
        return;
    }
    await dest.deleteMany({});
    const cursor = src.find({}).batchSize(500);
    let batch = [];
    let copied = 0;
    const flush = async () => {
        if (batch.length === 0) return;
        await dest.insertMany(batch, { ordered: false });
        copied += batch.length;
        batch = [];
    };
    for await (const doc of cursor) {
        batch.push(doc);
        if (batch.length >= 500) await flush();
    }
    await flush();
    const indexes = await src.indexes();
    for (const idx of indexes) {
        if (idx.name === "_id_") continue;
        try {
            const { key, name: idxName, ...opts } = idx;
            await dest.createIndex(key, { ...opts, name: idxName });
        } catch (err) {
            console.warn(`  ${name}: index ${idx.name} — ${err.message}`);
        }
    }
    console.log(`  ${name}: ${copied} documents`);
};

const main = async () => {
    console.log("Source:", LOCAL_URI.replace(/:[^:@/]+@/, ":****@"));
    console.log("Target:", ATLAS_URI.replace(/:[^:@/]+@/, ":****@"));
    const local = mongoose.createConnection(LOCAL_URI);
    const atlas = mongoose.createConnection(ATLAS_URI);
    await local.asPromise();
    await atlas.asPromise();
  console.log("Connected.\n");

    const localDb = local.db;
    const atlasDb = atlas.db;
    console.log(`Copy ${local.db.databaseName} → ${atlas.db.databaseName}\n`);

    const collections = await localDb.listCollections().toArray();
    for (const { name } of collections) {
        if (name.startsWith("system.")) continue;
        await copyCollection(localDb, atlasDb, name);
    }

    await local.close();
    await atlas.close();
    console.log("\nDone. Restart the API and check admin + storefront.");
};

main().catch((err) => {
    console.error(err);
    process.exit(1);
});