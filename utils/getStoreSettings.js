const { StoreSettings } = require("../models/storeSettingsModel");

const getStoreSettings = async () => StoreSettings.getSingleton();

const getDefaultShippingCharge = async () => {
    const settings = await getStoreSettings();
    return settings.defaultShippingCharge;
};

module.exports = {
    getStoreSettings,
    getDefaultShippingCharge,
};