const INDIAN_PINCODE_PATTERN = /^[1-9]\d{5}$/;

function normalizeIndianPincode(value) {
  const pincode = String(value || "").trim();
  return INDIAN_PINCODE_PATTERN.test(pincode) ? pincode : null;
}

function extractIndianPincode(address) {
  const matches = [
    ...String(address || "").matchAll(/(?:^|\D)([1-9]\d{5})(?=\D|$)/g),
  ].map((match) => match[1]);
  const uniqueMatches = [...new Set(matches)];

  return uniqueMatches.length === 1 ? uniqueMatches[0] : null;
}

function getShopPincode(shop) {
  return normalizeIndianPincode(shop?.pincode) || extractIndianPincode(shop?.address);
}

module.exports = {
  normalizeIndianPincode,
  extractIndianPincode,
  getShopPincode,
};
