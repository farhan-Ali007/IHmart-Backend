const Counter = require("../models/counterModel");

const COUNTER_ID = "order";
const PREFIX = "IH";
const PAD_LENGTH = 6;

/** IH000000, IH000001, … atomic across concurrent checkouts. */
const generateOrderNumber = async () => {
    const counter = await Counter.findByIdAndUpdate(
        COUNTER_ID,
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: "after" }
    );

    const displayIndex = counter.seq - 1;
    return `${PREFIX}${String(displayIndex).padStart(PAD_LENGTH, "0")}`;
};

module.exports = generateOrderNumber;