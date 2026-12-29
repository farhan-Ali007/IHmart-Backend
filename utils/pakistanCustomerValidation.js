/**
 * Pakistani mobile: 11 digits, starts with 03 (e.g. 03001234567).
 * Accepts +92 / 92 prefix and normalizes to local 03XXXXXXXXX for storage.
 */

const normalizePakistanMobile = (input) => {
    let digits = String(input || "").replace(/\D/g, "");
    if (digits.startsWith("92")) {
        digits = digits.slice(2);
    }
    if (digits.length === 10 && digits.startsWith("3")) {
        digits = `0${digits}`;
    }
    return digits;
};

const validatePakistanMobile = (input) => {
    const raw = String(input || "").trim();
    if (!raw) {
        return { ok: false, message: "Phone number is required." };
    }
    const normalized = normalizePakistanMobile(raw);
    if (!/^03\d{9}$/.test(normalized)) {
        return {
            ok: false,
            message:
                "Enter a valid Pakistani mobile number (11 digits, e.g. 03001234567).",
        };
    }
    return { ok: true, normalized, display: raw };
};

const validateCustomerName = (name) => {
    const value = String(name || "").trim();
    if (value.length < 2) {
        return "Full name must be at least 2 characters.";
    }
    if (!/[\p{L}]/u.test(value)) {
        return "Full name should contain letters.";
    }
    return null;
};

const validateCity = (city) => {
    const value = String(city || "").trim();
    if (value.length < 2) {
        return "City must be at least 2 characters.";
    }
    if (!/[\p{L}]/u.test(value)) {
        return "Enter a valid city name.";
    }
    return null;
};

/** Area / locality for delivery (city is collected separately). */
const validateDeliveryAddress = (address) => {
    const value = String(address || "").trim();
    if (value.length < 3) {
        return "Enter your area or locality (at least 3 characters).";
    }
    if (!/[\p{L}]/u.test(value)) {
        return "Area should include letters (e.g. mohallah or block name).";
    }
    return null;
};

const validateOrderCustomerDetails = (details) => {
    if (!details || typeof details !== "object") {
        throw new Error("customerDetails is required.");
    }

    const nameErr = validateCustomerName(details.name);
    if (nameErr) throw new Error(nameErr);

    const phoneResult = validatePakistanMobile(details.phone);
    if (!phoneResult.ok) throw new Error(phoneResult.message);

    const cityErr = validateCity(details.city);
    if (cityErr) throw new Error(cityErr);

    const addressErr = validateDeliveryAddress(details.address);
    if (addressErr) throw new Error(addressErr);

    return {
        name: String(details.name).trim(),
        phone: phoneResult.normalized,
        city: String(details.city).trim(),
        address: String(details.address).trim(),
    };
};

module.exports = {
    normalizePakistanMobile,
    validatePakistanMobile,
    validateOrderCustomerDetails,
};