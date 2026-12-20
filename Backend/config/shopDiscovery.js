const DEFAULT_SHOP_DISCOVERY_RADIUS_KM = 3;

function getShopDiscoveryRadiusKm() {
  const configuredRadius = process.env.SHOP_DISCOVERY_RADIUS_KM;
  if (configuredRadius === undefined || configuredRadius.trim() === "") {
    return DEFAULT_SHOP_DISCOVERY_RADIUS_KM;
  }

  const radiusKm = Number(configuredRadius);
  if (!Number.isFinite(radiusKm) || radiusKm <= 0) {
    throw new Error("SHOP_DISCOVERY_RADIUS_KM must be a positive number.");
  }

  return radiusKm;
}

module.exports = {
  DEFAULT_SHOP_DISCOVERY_RADIUS_KM,
  getShopDiscoveryRadiusKm,
};
