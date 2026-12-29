const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const Shop = require("../models/ShopModel");
const ShopProduct = require("../models/ShopProduct");
const CustomerModel = require("../models/CustomerModel");
const {
  CanonicalProduct,
  computeProductIdentityKey,
  identityPart,
} = require("../models/CanonicalProduct");
const {
  lookupBarcode,
  normalizeBarcode,
  mapBarcodeFormat,
} = require("../services/barcodeLookupService");
const { isUsableImage, resolveProductImage } = require("../services/productImageResolver");

const requiredProductFields = ["name", "category", "price", "unit", "quantity"];

const getOwnerShop = async (ownerId) => {
  return Shop.findOne({ owner: ownerId });
};

const parsePositiveNumber = (value, fieldName) => {
  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue) || parsedValue < 0) {
    throw new Error(`${fieldName} must be a valid non-negative number`);
  }

  return parsedValue;
};

const validateProductPayload = (body) => {
  const missingFields = requiredProductFields.filter((field) => {
    if (field === "price") {
      return body[field] === undefined || body[field] === null || body[field] === "";
    }

    if (field === "quantity") {
      return body[field] === undefined || body[field] === null || body[field] === "";
    }

    return typeof body[field] !== "string" || body[field].trim() === "";
  });

  if (missingFields.length > 0) {
    return `Missing or invalid required fields: ${missingFields.join(", ")}`;
  }

  try {
    parsePositiveNumber(body.price, "Price");
    parsePositiveNumber(body.quantity, "Quantity");
  } catch (error) {
    return error.message;
  }

  return null;
};

const lookupProductBarcode = async (req, res) => {
  try {
    const code = req.params.code;
    const format = req.query.format;
    const qrPayload = req.query.qrPayload;
    const result = await lookupBarcode({
      ownerId: req.user._id,
      code,
      format: format ? mapBarcodeFormat(format) : undefined,
      qrPayload,
    });
    return res.status(200).json(result);
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({
        found: false,
        source: "none",
        barcode: null,
        barcodeFormat: "UNKNOWN",
        draft: null,
        message: error.message,
      });
    }
    if (error.status === 404) {
      return res.status(404).json({ message: error.message });
    }
    if (error.status === 502) {
      return res.status(502).json({
        found: false,
        source: "none",
        barcode: null,
        draft: null,
        message: error.message,
      });
    }
    console.error("Barcode lookup failed:", error);
    return res.status(500).json({ message: "Unable to perform barcode lookup" });
  }
};

const createProduct = async (req, res) => {
  const validationError = validateProductPayload(req.body);

  if (validationError) {
    return res.status(400).json({ message: validationError });
  }
  if (typeof req.body.image === "string" && /^data:image\//i.test(req.body.image.trim())) {
    return res.status(400).json({
      message: "Base64 image payloads are not supported. Upload the image or provide an image URL.",
    });
  }

  let ownerShop = null;
  try {
    ownerShop = await getOwnerShop(req.user._id);

    if (!ownerShop) {
      return res.status(404).json({ message: "Shop not found for this owner" });
    }

    // 1. Resolve or create CanonicalProduct
    let canonical = null;
    const { canonicalProductId } = req.body;
    let barcode = null;
    let barcodeFormat = null;
    let qrPayload = null;

    if (req.body.qrPayload) {
      qrPayload = String(req.body.qrPayload).slice(0, 4096);
    }

    if (req.body.barcode !== undefined && req.body.barcode !== null && req.body.barcode !== "") {
      const normalized = normalizeBarcode(req.body.barcode);
      if (!normalized.valid) {
        return res.status(400).json({ message: normalized.message });
      }
      barcode = normalized.barcode;
      barcodeFormat = normalized.format;
    } else if (req.body.barcodeFormat) {
      barcodeFormat = mapBarcodeFormat(req.body.barcodeFormat);
    }

    if (canonicalProductId) {
      if (!mongoose.Types.ObjectId.isValid(canonicalProductId)) {
        return res.status(400).json({ message: "Invalid catalogue product ID" });
      }
      canonical = await CanonicalProduct.findOne({ _id: canonicalProductId, isActive: { $ne: false } });
      if (!canonical) {
        return res.status(404).json({ message: "Catalogue product not found" });
      }
    }

    const measurement = ShopProduct.normalizeProductUnit(req.body.unit, req.body.packSize);
    const candidateIdentityKey = computeProductIdentityKey({
      name: req.body.name,
      brand: req.body.brand || "",
      category: req.body.category || "",
      unit: measurement.unit,
      packSize: measurement.packSize,
    });

    if (!canonical) {
      canonical = await CanonicalProduct.findOne({
        identityKey: candidateIdentityKey,
        isActive: { $ne: false },
      });
      if (!canonical && barcode) {
        const barcodeMatches = await CanonicalProduct.find({
          barcode,
          isActive: { $ne: false },
        }).limit(2);
        if (barcodeMatches.length === 1) canonical = barcodeMatches[0];
        if (barcodeMatches.length > 1) {
          return res.status(409).json({
            message: "Multiple catalogue products match this barcode. Resolve the product manually.",
          });
        }
      }
      if (!canonical) {
        const inactiveProduct = await CanonicalProduct.findOne({
          identityKey: candidateIdentityKey,
          isActive: false,
        }).select("_id");
        if (inactiveProduct) {
          return res.status(409).json({ message: "The matching catalogue product is inactive." });
        }
      }
    }

    // If still not found, create new shared canonical catalogue entry
    if (!canonical) {
      try {
        canonical = await CanonicalProduct.findOneAndUpdate(
          { identityKey: candidateIdentityKey },
          {
            $setOnInsert: {
              name: req.body.name.trim(),
              normalizedName: identityPart(req.body.name),
              identityKey: candidateIdentityKey,
              category: req.body.category.trim(),
              brand: typeof req.body.brand === "string" ? req.body.brand.trim() : "",
              unit: measurement.unit,
              packSize: measurement.packSize,
              description: typeof req.body.description === "string" ? req.body.description.trim() : "",
              image: resolveProductImage({
                name: req.body.name.trim(),
                brand: typeof req.body.brand === "string" ? req.body.brand.trim() : "",
                category: req.body.category.trim(),
                packSize: measurement.packSize,
                image: req.body.image,
              }),
              basePrice: Number(req.body.price),
              aliases: [req.body.name.trim().toLowerCase()],
              tier: "popular",
              isActive: true,
              ...(barcode ? { barcode, barcodeFormat } : {}),
              ...(qrPayload ? { qrPayload } : {}),
            },
          },
          { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
        );
      } catch (insertErr) {
        canonical = await CanonicalProduct.findOne({
          identityKey: candidateIdentityKey,
          isActive: { $ne: false },
        });
        if (!canonical) throw insertErr;
      }
    }

    if (canonical && barcode) {
      const canonicalUpdates = {};
      if (!canonical.barcode) canonicalUpdates.barcode = barcode;
      if (!canonical.barcodeFormat) canonicalUpdates.barcodeFormat = barcodeFormat;
      if (qrPayload && !canonical.qrPayload) canonicalUpdates.qrPayload = qrPayload;
      if (Object.keys(canonicalUpdates).length > 0) {
        await CanonicalProduct.updateOne({ _id: canonical._id }, { $set: canonicalUpdates });
        Object.assign(canonical, canonicalUpdates);
      }
    }

    // 2. Check for intra-shop duplicate listing
    let existingInShop = null;
    if (canonical) {
      existingInShop = await ShopProduct.findOne({ shop: ownerShop._id, canonicalProduct: canonical._id });
    } else {
      const escapedName = req.body.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const sameNameProducts = await ShopProduct.find({
        shop: ownerShop._id,
        name: new RegExp(`^${escapedName}$`, "i"),
        unit: measurement.unit,
      });
      existingInShop = sameNameProducts.find((product) =>
        computeProductIdentityKey({
          name: product.name,
          brand: product.brand,
          category: product.category,
          unit: product.unit,
          packSize: product.packSize,
        }) === candidateIdentityKey
      );
    }

    if (existingInShop) {
      return res.status(409).json({
        message: `You already have "${existingInShop.name}" in your shop inventory. Update its stock or price instead.`,
        existingShopProductId: String(existingInShop._id),
      });
    }
    if (!existingInShop && barcode) {
      existingInShop = await ShopProduct.findOne({ shop: ownerShop._id, barcode });
      if (existingInShop) {
        return res.status(409).json({
          message: `You already have "${existingInShop.name}" in your shop inventory. Update its stock or price instead.`,
          existingShopProductId: String(existingInShop._id),
        });
      }
    }

    const resolvedCanonicalImage = canonical ? resolveProductImage(canonical) : "";
    const productImage = resolveProductImage(canonical
      ? {
          ...canonical.toObject(),
          image: isUsableImage(resolvedCanonicalImage) ? resolvedCanonicalImage : req.body.image,
        }
      : {
          name: req.body.name,
          brand: req.body.brand,
          category: req.body.category,
          packSize: measurement.packSize,
          image: req.body.image,
        });

    // 3. Create shop listing referencing the canonical product
    const product = await ShopProduct.create({
      shop: ownerShop._id,
      canonicalProduct: canonical ? canonical._id : undefined,
      name: canonical ? canonical.name : req.body.name.trim(),
      description:
        typeof req.body.description === "string" && req.body.description.trim()
          ? req.body.description.trim()
          : canonical?.description || "",
      category: canonical ? canonical.category : req.body.category.trim(),
      brand: canonical
        ? canonical.brand
        : typeof req.body.brand === "string"
          ? req.body.brand.trim()
          : "",
      image: productImage,
      price: Number(req.body.price),
      unit: canonical ? canonical.unit : measurement.unit,
      packSize: canonical ? canonical.packSize : measurement.packSize,
      quantity: Number(req.body.quantity),
      lowStockThreshold: req.body.lowStockThreshold === undefined ? 5 : Number(req.body.lowStockThreshold),
      isAvailable: Number(req.body.quantity) > 0,
      barcode: barcode || canonical?.barcode || undefined,
      barcodeFormat: barcodeFormat || canonical?.barcodeFormat || undefined,
      qrPayload: qrPayload || canonical?.qrPayload || undefined,
    });

    await product.populate([
      { path: "shop", select: "shopName address contact status location" },
      { path: "canonicalProduct" },
    ]);

    invalidateShopCache(ownerShop._id);

    return res.status(201).json({ message: "Product created successfully", product });
  } catch (error) {
    console.error("Create product failed:", error);
    if (error.code === 11000) {
      const existingInShop = await ShopProduct.findOne({
        shop: ownerShop?._id,
        ...(req.body.canonicalProductId
          ? { canonicalProduct: req.body.canonicalProductId }
          : {}),
      }).select("_id");
      return res.status(409).json({
        message: "This product is already listed in your shop.",
        ...(existingInShop ? { existingShopProductId: String(existingInShop._id) } : {}),
      });
    }
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({
        message: messages.join(", ") || error.message,
        errors: error.errors,
      });
    }
    return res.status(500).json({ message: error.message || "Unable to create product" });
  }
};

// In-memory cache for fast shop product retrieval
const shopProductsCache = new Map();
const CACHE_TTL_MS = 60 * 1000;

const invalidateShopCache = (shopId) => {
  if (shopId) {
    shopProductsCache.delete(String(shopId));
  } else {
    shopProductsCache.clear();
  }
};

const sanitizeCustomerProduct = (product) => {
  const customerProduct = product.toObject ? product.toObject() : { ...product };
  delete customerProduct.quantity;
  delete customerProduct.lowStockThreshold;
  return customerProduct;
};

const getShopProductsResponse = async (req, res, includeInventory) => {
  const { shopId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(shopId)) {
    return res.status(400).json({ message: "Invalid shop ID" });
  }

  const { category, search, availability, countOnly, page, limit } = req.query;

  // Serve from in-memory cache for default full-shop queries to deliver sub-millisecond responses
  const isDefaultQuery = !category && !search && availability === undefined && !countOnly && !page && !limit;
  if (isDefaultQuery && !includeInventory) {
    const cached = shopProductsCache.get(String(shopId));
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return res.status(200).json(cached.data);
    }
  }

  const filter = { shop: shopId };

  if (category) {
    filter.category = new RegExp(String(category).trim(), "i");
  }

  if (search) {
    filter.name = new RegExp(String(search).trim(), "i");
  }

  if (availability !== undefined) {
    filter.isAvailable = String(availability).toLowerCase() === "true";
  }

  try {
    if (countOnly === "true") {
      const count = await ShopProduct.countDocuments(filter);
      return res.status(200).json({ count, totalCount: count });
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = limit !== undefined ? Math.min(200, Math.max(1, Number(limit))) : null;

    let queryBuilder = ShopProduct.find(filter)
      .sort({ createdAt: -1 })
      .populate({
        path: "shop",
        select: "shopName address contact status location",
        populate: {
          path: "owner",
          select: "isActive accountStatus",
        },
      })
      .populate("canonicalProduct", "name normalizedName category brand unit packSize image basePrice tier isActive")
      .lean();

    if (limitNum) {
      queryBuilder = queryBuilder.skip((pageNum - 1) * limitNum).limit(limitNum);
    }

    let rawProducts = await queryBuilder;
    if (!includeInventory) {
      rawProducts = rawProducts.filter((product) => {
        const shop = product?.shop;
        const canonical = product?.canonicalProduct;
        return (
          product?.isAvailable === true &&
          Number(product?.quantity) > 0 &&
          (!canonical || canonical.isActive !== false) &&
          Boolean(shop) &&
          shop.status === "active" &&
          shop.owner?.isActive === true &&
          shop.owner?.accountStatus === "approved"
        );
      });
      rawProducts.forEach((product, index) => {
        rawProducts[index] = sanitizeCustomerProduct(product);
      });
    }

    // Strict deduplication safeguard: ensure no shop ever returns duplicate cards for the same product
    const uniqueProducts = [];
    const seen = new Set();
    for (const p of rawProducts) {
      const canonId = p.canonicalProduct?._id || p.canonicalProduct;
      const key = canonId
        ? `c:${String(canonId)}`
        : `n:${(p.name || '').trim().toLowerCase()}|${(p.unit || '').trim().toLowerCase()}|${(p.packSize || '').trim().toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueProducts.push(p);
      }
    }

    const responsePayload = { products: uniqueProducts, totalCount: uniqueProducts.length };

    if (isDefaultQuery && !includeInventory) {
      shopProductsCache.set(String(shopId), {
        data: responsePayload,
        timestamp: Date.now(),
      });
    }

    return res.status(200).json(responsePayload);
  } catch (error) {
    console.error("Fetch shop products failed:", error);
    return res.status(500).json({ message: "Unable to retrieve products" });
  }
};

const getShopProducts = async (req, res) => getShopProductsResponse(req, res, false);

const getOwnerShopProducts = async (req, res) => {
  const { shopId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(shopId)) {
    return res.status(400).json({ message: "Invalid shop ID" });
  }

  try {
    const shop = await Shop.findOne({ _id: shopId, owner: req.user._id }).select("_id");
    if (!shop) {
      return res.status(404).json({ message: "Shop not found for this owner" });
    }

    return getShopProductsResponse(req, res, true);
  } catch (error) {
    console.error("Fetch owner shop products failed:", error);
    return res.status(500).json({ message: "Unable to retrieve shop products" });
  }
};

const getProductById = async (req, res) => {
  const { productId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return res.status(400).json({ message: "Invalid product ID" });
  }

  try {
    const product = await ShopProduct.findById(productId)
      .populate("shop", "shopName address contact status location")
      .populate("canonicalProduct");

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    return res.status(200).json({ product: sanitizeCustomerProduct(product) });
  } catch (error) {
    console.error("Fetch product by ID failed:", error);
    return res.status(500).json({ message: "Unable to retrieve product" });
  }
};

const calculateHaversineDistanceKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's mean radius in km
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const isValidCoord = (num, min, max) =>
  typeof num === 'number' && Number.isFinite(num) && num >= min && num <= max;

const getProductOffers = async (req, res) => {
  const { productId } = req.params;
  const { latitude, longitude, sort } = req.query;

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return res.status(400).json({ message: "Invalid product ID" });
  }

  try {
    let targetProduct = await ShopProduct.findById(productId)
      .populate("shop")
      .populate("canonicalProduct");
    let canonical = null;

    if (targetProduct) {
      if (targetProduct.canonicalProduct) {
        canonical = targetProduct.canonicalProduct;
      } else {
        const key = computeProductIdentityKey({
          name: targetProduct.name,
          brand: targetProduct.brand,
          category: targetProduct.category,
          unit: targetProduct.unit,
          packSize: targetProduct.packSize,
        });
        canonical = await CanonicalProduct.findOne({ identityKey: key });
      }
    } else {
      canonical = await CanonicalProduct.findById(productId);
      if (!canonical) {
        return res.status(404).json({ message: "Product not found" });
      }
    }

    const matchConditions = [];
    if (canonical) {
      matchConditions.push({ canonicalProduct: canonical._id });
    }

    const refName = canonical ? canonical.name : targetProduct.name;
    const refUnit = canonical ? canonical.unit : targetProduct.unit;
    const refPackSize = canonical ? canonical.packSize : targetProduct.packSize;
    const refBrand = canonical?.brand || targetProduct?.brand;
    const refCategory = canonical?.category || targetProduct?.category;

    const escapedName = refName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const nameMatchCond = {
      name: new RegExp(`^${escapedName}$`, "i"),
      unit: refUnit,
    };
    if (refBrand) {
      const escapedBrand = refBrand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      nameMatchCond.brand = new RegExp(`^${escapedBrand}$`, "i");
    }
    if (refCategory) {
      nameMatchCond.category = refCategory;
    }
    nameMatchCond.packSize = refPackSize || "";
    matchConditions.push(nameMatchCond);

    const matchingProducts = await ShopProduct.find({ $or: matchConditions })
      .populate({
        path: "shop",
        select: "shopName address contact location locationVerified isApproximate status owner",
        populate: {
          path: "owner",
          select: "isActive accountStatus",
        },
      })
      .populate("canonicalProduct", "name brand category unit packSize image basePrice tier isActive")
      .lean();

    if (!targetProduct && matchingProducts.length > 0) {
      targetProduct = matchingProducts[0];
    }

    const validOffers = [];
    const seenOfferShops = new Set();
    for (const p of matchingProducts) {
      const shop = p?.shop;
      if (!shop || (shop.status && shop.status !== "active")) continue;
      if (!shop.owner || shop.owner.isActive !== true || shop.owner.accountStatus !== "approved") continue;
      if (p.isAvailable !== true || Number(p.quantity) <= 0) continue;
      if (p.canonicalProduct && p.canonicalProduct.isActive === false) continue;
      if (canonical && canonical.isActive === false) continue;

      const shopId = String(shop._id || shop.id);
      if (!shopId || seenOfferShops.has(shopId)) continue;
      seenOfferShops.add(shopId);
      validOffers.push(p);
    }

    let lat = latitude !== undefined && latitude !== null && latitude !== "" ? Number(latitude) : null;
    let lng = longitude !== undefined && longitude !== null && longitude !== "" ? Number(longitude) : null;

    if ((lat === null || lng === null) && (req.cookies?.token || req.headers.authorization)) {
      try {
        const token = req.cookies?.token || req.headers.authorization?.split(" ")[1];
        if (token) {
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          const customer = await CustomerModel.findById(decoded._id).select("location");
          if (
            customer?.location &&
            isValidCoord(customer.location.latitude, -90, 90) &&
            isValidCoord(customer.location.longitude, -180, 180)
          ) {
            lat = customer.location.latitude;
            lng = customer.location.longitude;
          }
        }
      } catch {
        // Ignore optional auth token failure
      }
    }

    const hasCustomerCoords = lat !== null && lng !== null && isValidCoord(lat, -90, 90) && isValidCoord(lng, -180, 180);

    const offers = validOffers.map((p) => {
      const shopObj = p.shop.toObject ? p.shop.toObject() : p.shop;
      let distanceKm = null;

      if (
        hasCustomerCoords &&
        shopObj.location &&
        isValidCoord(shopObj.location.latitude, -90, 90) &&
        isValidCoord(shopObj.location.longitude, -180, 180)
      ) {
        distanceKm = Number(
          calculateHaversineDistanceKm(
            lat,
            lng,
            shopObj.location.latitude,
            shopObj.location.longitude
          ).toFixed(2)
        );
      }

      return {
        _id: p._id,
        id: p._id,
        canonicalProductId: canonical?._id || p.canonicalProduct?._id || null,
        name: p.canonicalProduct?.name || p.name,
        description: p.canonicalProduct?.description || p.description,
        category: p.canonicalProduct?.category || p.category,
        brand: p.canonicalProduct?.brand || p.brand,
        image: p.canonicalProduct?.image || canonical?.image || p.image || "/images/product-placeholder.svg",
        price: p.price,
        unit: p.canonicalProduct?.unit || p.unit,
        packSize: p.canonicalProduct?.packSize || p.packSize || canonical?.packSize || "",
        isAvailable: p.isAvailable && p.quantity > 0,
        available: p.isAvailable && p.quantity > 0,
        distanceKm,
        shop: {
          _id: shopObj._id,
          id: shopObj._id,
          shopName: shopObj.shopName,
          address: shopObj.address,
          contact: shopObj.contact,
          location: shopObj.location,
          distanceKm,
        },
      };
    });

    if (sort === "distance" && hasCustomerCoords) {
      offers.sort((a, b) => {
        if (a.distanceKm == null) return 1;
        if (b.distanceKm == null) return -1;
        return a.distanceKm - b.distanceKm || a.price - b.price;
      });
    } else if (sort === "price_desc") {
      offers.sort((a, b) => b.price - a.price);
    } else {
      offers.sort((a, b) => {
        const priceDiff = a.price - b.price;
        if (priceDiff !== 0) return priceDiff;
        if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
        return 0;
      });
    }

    return res.status(200).json({
      product: {
        _id: targetProduct._id,
        id: targetProduct._id,
        canonicalProductId: canonical?._id || targetProduct.canonicalProduct?._id || null,
        name: canonical?.name || targetProduct.name,
        description: canonical?.description || targetProduct.description,
        category: canonical?.category || targetProduct.category,
        brand: canonical?.brand || targetProduct.brand,
        image: canonical?.image || targetProduct.image || "/images/product-placeholder.svg",
        unit: canonical?.unit || targetProduct.unit,
        packSize: canonical?.packSize || targetProduct.packSize || "",
        price: offers[0] ? offers[0].price : targetProduct.price,
        isAvailable: targetProduct.isAvailable && targetProduct.quantity > 0,
        shop: targetProduct.shop,
      },
      offers,
      totalOffers: offers.length,
    });
  } catch (error) {
    console.error("Fetch product offers failed:", error);
    return res.status(500).json({ message: "Unable to retrieve product offers" });
  }
};

const updateProduct = async (req, res) => {
  const { productId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return res.status(400).json({ message: "Invalid product ID" });
  }
  if (typeof req.body.image === "string" && /^data:image\//i.test(req.body.image.trim())) {
    return res.status(400).json({
      message: "Base64 image payloads are not supported. Upload the image or provide an image URL.",
    });
  }

  try {
    const ownerShop = await getOwnerShop(req.user._id);

    if (!ownerShop) {
      return res.status(404).json({ message: "Shop not found for this owner" });
    }

    const product = await ShopProduct.findOne({ _id: productId, shop: ownerShop._id });

    if (!product) {
      return res.status(404).json({ message: "Product not found for this shop" });
    }

    const allowedUpdates = [
      "name",
      "description",
      "category",
      "brand",
      "image",
      "price",
      "unit",
      "packSize",
      "quantity",
      "lowStockThreshold",
      "isAvailable",
      "barcode",
      "barcodeFormat",
      "qrPayload",
    ];

    const updates = {};

    for (const field of allowedUpdates) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        if (field === "name" || field === "category" || field === "unit") {
          if (typeof req.body[field] !== "string" || req.body[field].trim() === "") {
            return res.status(400).json({ message: `${field} must be a non-empty string` });
          }
          updates[field] = req.body[field].trim();
        } else if (field === "price" || field === "quantity" || field === "lowStockThreshold") {
          const value = Number(req.body[field]);
          if (!Number.isFinite(value) || value < 0) {
            return res.status(400).json({ message: `${field} must be a valid non-negative number` });
          }
          updates[field] = value;
        } else if (field === "isAvailable") {
          if (typeof req.body[field] !== "boolean") {
            return res.status(400).json({ message: "isAvailable must be a boolean" });
          }
          updates[field] = req.body[field];
        } else if (field === "barcode") {
          if (req.body[field]) {
            const normalized = normalizeBarcode(req.body[field]);
            if (!normalized.valid) {
              return res.status(400).json({ message: normalized.message });
            }
            updates.barcode = normalized.barcode;
            updates.barcodeFormat = normalized.format;
          } else {
            updates.barcode = null;
            updates.barcodeFormat = null;
          }
        } else if (field === "barcodeFormat") {
          updates.barcodeFormat = mapBarcodeFormat(req.body[field]);
        } else if (field === "qrPayload") {
          updates.qrPayload = String(req.body[field] || "").slice(0, 4096);
        } else {
          updates[field] = req.body[field];
        }
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: "Provide at least one field to update" });
    }

    if (updates.quantity !== undefined) {
      updates.isAvailable = updates.quantity > 0;
    }

    if (updates.price !== undefined && updates.price < 0) {
      return res.status(400).json({ message: "Price cannot be negative" });
    }

    Object.assign(product, updates);
    await product.save();
    invalidateShopCache(ownerShop._id);

    return res.status(200).json({ message: "Product updated successfully", product });
  } catch (error) {
    console.error("Product update failed:", error);
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({
        message: messages.join(", ") || error.message,
        errors: error.errors,
      });
    }
    return res.status(500).json({ message: error.message || "Unable to update product" });
  }
};

const deleteProduct = async (req, res) => {
  const { productId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return res.status(400).json({ message: "Invalid product ID" });
  }

  try {
    const ownerShop = await getOwnerShop(req.user._id);

    if (!ownerShop) {
      return res.status(404).json({ message: "Shop not found for this owner" });
    }

    const product = await ShopProduct.findOneAndDelete({ _id: productId, shop: ownerShop._id });

    if (!product) {
      return res.status(404).json({ message: "Product not found for this shop" });
    }

    invalidateShopCache(ownerShop._id);

    return res.status(200).json({ message: "Product deleted successfully" });
  } catch (error) {
    console.error("Delete product failed:", error);
    return res.status(500).json({ message: "Unable to delete product" });
  }
};

const updateProductStock = async (req, res) => {
  const { productId } = req.params;
  const quantity = req.body.quantity ?? req.body.stock ?? req.body.availableQuantity;

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return res.status(400).json({ message: "Invalid product ID" });
  }

  if (quantity === undefined || quantity === null || quantity === "") {
    return res.status(400).json({ message: "Quantity is required" });
  }

  const parsedQuantity = Number(quantity);

  if (!Number.isFinite(parsedQuantity) || parsedQuantity < 0) {
    return res.status(400).json({ message: "Quantity must be a valid non-negative number" });
  }

  try {
    const ownerShop = await getOwnerShop(req.user._id);

    if (!ownerShop) {
      return res.status(404).json({ message: "Shop not found for this owner" });
    }

    const product = await ShopProduct.findOne({ _id: productId, shop: ownerShop._id });

    if (!product) {
      return res.status(404).json({ message: "Product not found for this shop" });
    }

    product.quantity = parsedQuantity;
    product.isAvailable = parsedQuantity > 0;
    await product.save();
    invalidateShopCache(ownerShop._id);

    return res.status(200).json({
      message: "Product stock updated successfully",
      product,
    });
  } catch (error) {
    console.error("Update product stock failed:", error);
    return res.status(500).json({ message: "Unable to update product stock" });
  }
};

module.exports = {
  lookupProductBarcode,
  createProduct,
  getShopProducts,
  getOwnerShopProducts,
  getProductById,
  getProductOffers,
  sanitizeCustomerProduct,
  updateProduct,
  deleteProduct,
  updateProductStock,
};
