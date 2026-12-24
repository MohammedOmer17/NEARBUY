const https = require("https");

const validateCoordinates = (location, label = "Location") => {
  if (!location || typeof location !== "object") {
    throw new Error(`${label} is required`);
  }

  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error(`${label} must contain valid latitude and longitude numbers`);
  }
  if (latitude < -90 || latitude > 90) {
    throw new Error(`${label} latitude must be between -90 and 90`);
  }
  if (longitude < -180 || longitude > 180) {
    throw new Error(`${label} longitude must be between -180 and 180`);
  }
  return { latitude, longitude };
};

const getGeoapifyApiKey = () => {
  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey || typeof apiKey !== "string" || apiKey.trim() === "") {
    const error = new Error("Geoapify API key is not configured");
    error.code = "GEOAPIFY_CONFIG_ERROR";
    throw error;
  }
  return apiKey.trim();
};

const geoapifyRequest = (url) =>
  new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { "User-Agent": "NearBuy-Hyperlocal-Platform/1.0" } }, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        if (!body) {
          reject(new Error("Empty Geoapify response"));
          return;
        }
        try {
          const data = JSON.parse(body);
          if (res.statusCode >= 400) {
            const error = new Error("Geoapify request failed");
            error.statusCode = res.statusCode === 429 ? 429 : 502;
            reject(error);
            return;
          }
          resolve(data);
        } catch {
          reject(new Error("Invalid Geoapify response"));
        }
      });
    });
    req.on("error", () => reject(new Error("Unable to reach Geoapify")));
    req.setTimeout(15000, () => {
      req.destroy(new Error("Geoapify request timed out"));
    });
  });

const normalizeDistance = (meters) => {
  const safeMeters = Number(meters) || 0;
  return { meters: safeMeters, kilometers: Number((safeMeters / 1000).toFixed(2)) };
};

const normalizeDuration = (seconds) => {
  const safeSeconds = Number(seconds) || 0;
  return { seconds: safeSeconds, minutes: Number((safeSeconds / 60).toFixed(2)) };
};

const calculateHaversineDistanceKm = (lat1, lon1, lat2, lon2) => {
  const earthRadiusKm = 6371;
  const toRad = (degrees) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const calculateRoute = async (origin, destination) => {
  const validatedOrigin = validateCoordinates(origin, "Origin");
  const validatedDestination = validateCoordinates(destination, "Destination");
  const apiKey = getGeoapifyApiKey();
  const waypoints = `${validatedOrigin.latitude},${validatedOrigin.longitude}|${validatedDestination.latitude},${validatedDestination.longitude}`;
  const url = `https://api.geoapify.com/v1/routing?waypoints=${encodeURIComponent(waypoints)}&mode=drive&apiKey=${encodeURIComponent(apiKey)}`;
  const data = await geoapifyRequest(url);
  const feature = data?.features?.[0];
  const properties = feature?.properties;
  const geometry = feature?.geometry;
  const geometryCoordinates = geometry?.coordinates;

  let routePoints = [];
  if (geometry?.type === "LineString" && Array.isArray(geometryCoordinates)) {
    routePoints = geometryCoordinates;
  } else if (geometry?.type === "MultiLineString" && Array.isArray(geometryCoordinates)) {
    routePoints = geometryCoordinates.flatMap((line) => Array.isArray(line) ? line : []);
  } else if (Array.isArray(geometryCoordinates)) {
    routePoints = geometryCoordinates;
  }

  if (!properties || routePoints.length < 2) {
    throw new Error("Geoapify returned no usable road route");
  }

  const coordinates = routePoints
    .filter((point) => Array.isArray(point) && point.length >= 2)
    .map((point) => [Number(point[1]), Number(point[0])])
    .filter((point) => Number.isFinite(point[0]) && Number.isFinite(point[1]));
  return {
    distance: normalizeDistance(properties.distance),
    duration: normalizeDuration(properties.time),
    route: { coordinates, source: "geoapify" },
  };
};

const calculateDistanceAndDuration = async (origin, destination) => {
  const route = await calculateRoute(origin, destination);
  return { distance: route.distance, duration: route.duration };
};

const reverseGeocodeLocation = async (latitude, longitude) => {
  const coords = validateCoordinates({ latitude, longitude });
  const apiKey = getGeoapifyApiKey();
  const url = `https://api.geoapify.com/v1/geocode/reverse?lat=${coords.latitude}&lon=${coords.longitude}&format=json&apiKey=${encodeURIComponent(apiKey)}`;
  const data = await geoapifyRequest(url);
  const result = data?.results?.[0];
  if (!result) throw new Error("No address found for these coordinates");

  const locality =
    result.suburb ||
    result.neighbourhood ||
    result.city ||
    result.county ||
    "Hyderabad";
  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    label: result.formatted || `${locality}, Hyderabad`,
    address: result.formatted || "",
    formattedAddress: result.formatted || "",
    locality,
    pincode: result.postcode || "",
    source: "geoapify",
  };
};

const forwardGeocodeLocation = async (text, options = {}) => {
  if (!text || typeof text !== "string" || !text.trim()) {
    throw new Error("Address text is required");
  }
  const apiKey = getGeoapifyApiKey();
  const limit = Math.min(Math.max(Number(options.limit) || 5, 1), 10);
  const params = new URLSearchParams({
    text: text.trim(),
    format: "json",
    limit: String(limit),
    apiKey,
  });
  if (options.latitude !== undefined && options.longitude !== undefined) {
    params.set("bias", `proximity:${Number(options.longitude)},${Number(options.latitude)}`);
  }
  const data = await geoapifyRequest(`https://api.geoapify.com/v1/geocode/search?${params}`);
  return (data?.results || []).map((item) => ({
    latitude: Number(item.lat),
    longitude: Number(item.lon),
    label: item.formatted || item.address_line1 || text,
    address: item.formatted || "",
    locality: item.suburb || item.city || item.county || "",
    pincode: item.postcode || "",
  }));
};

const searchAddresses = (text, options = {}) => forwardGeocodeLocation(text, options);

const getCaptainToShopRoute = (captainLocation, shopLocation) => calculateRoute(captainLocation, shopLocation);
const getCaptainToCustomerRoute = (captainLocation, customerLocation) => calculateRoute(captainLocation, customerLocation);
const getShopToCustomerRoute = (shopLocation, customerLocation) => calculateRoute(shopLocation, customerLocation);

module.exports = {
  validateCoordinates,
  calculateDistanceAndDuration,
  calculateRoute,
  getCaptainToShopRoute,
  getCaptainToCustomerRoute,
  getShopToCustomerRoute,
  reverseGeocodeLocation,
  forwardGeocodeLocation,
  searchAddresses,
  calculateHaversineDistanceKm,
};
