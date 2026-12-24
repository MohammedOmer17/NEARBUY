const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Shop = require('../models/ShopModel');
const ShopOwner = require('../models/ShopOwnerModel');
const CustomerModel = require('../models/CustomerModel');
const { getShopDiscoveryRadiusKm } = require('../config/shopDiscovery');
const {
    extractIndianPincode,
    getShopPincode,
    normalizeIndianPincode,
} = require('../utils/pincode');

const allowedStatuses = ['active', 'inactive', 'suspended'];
const editableFields = ['shopName', 'address', 'latitude', 'longitude', 'contact', 'pincode'];

const getAuthenticatedOwnerId = (req, res) => {
    const ownerId = req.user?._id;
    if (!ownerId) {
        res.status(401).json({ message: 'Authentication required' });
        return null;
    }
    return ownerId;
};

const getMyShop = async (req, res) => {
    const ownerId = getAuthenticatedOwnerId(req, res);
    if (!ownerId) return;

    try {
        const shop = await Shop.findOne({ owner: ownerId });
        if (!shop) {
            return res.status(404).json({ message: 'Shop not found for this owner' });
        }
        return res.status(200).json({ shop });
    } catch (error) {
        console.error('Failed to retrieve owner shop:', error);
        return res.status(500).json({ message: 'Unable to retrieve shop' });
    }
};

const updateMyShop = async (req, res) => {
    const ownerId = getAuthenticatedOwnerId(req, res);
    if (!ownerId) return;

    const updates = {};
    for (const field of ['shopName', 'address', 'contact']) {
        if (Object.hasOwn(req.body, field)) {
            if (typeof req.body[field] !== 'string' || !req.body[field].trim()) {
                return res.status(400).json({ message: `${field} must be a non-empty string` });
            }
            updates[field] = req.body[field].trim();
        }
    }

    if (Object.hasOwn(req.body, 'pincode')) {
        const pincode = normalizeIndianPincode(req.body.pincode);
        if (!pincode) {
            return res.status(400).json({ message: 'pincode must be a valid six-digit Indian PIN code' });
        }
        updates.pincode = pincode;
    } else if (typeof updates.address === 'string') {
        updates.pincode = extractIndianPincode(updates.address);
    }

    for (const field of ['latitude', 'longitude']) {
        if (Object.hasOwn(req.body, field)) {
            if (req.body[field] === null || req.body[field] === undefined ||
                req.body[field] === '' || !Number.isFinite(Number(req.body[field]))) {
                return res.status(400).json({ message: `${field} must be a valid number` });
            }
            updates[`location.${field}`] = Number(req.body[field]);
        }
    }

    if (Object.keys(updates).length === 0) {
        return res.status(400).json({
            message: `Provide at least one field to update: ${editableFields.join(', ')}`,
        });
    }

    try {
        const shop = await Shop.findOneAndUpdate(
            { owner: ownerId },
            { $set: updates },
            { new: true, runValidators: true },
        );

        if (!shop) {
            return res.status(404).json({ message: 'Shop not found for this owner' });
        }
        return res.status(200).json({ message: 'Shop updated successfully', shop });
    } catch (error) {
        console.error('Failed to update owner shop:', error);
        return res.status(500).json({ message: 'Unable to update shop' });
    }
};

const getShopById = async (req, res) => {
    const { shopId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(shopId)) {
        return res.status(400).json({ message: 'Invalid shop ID' });
    }

    try {
        const shop = await Shop.findById(shopId);
        if (!shop) {
            return res.status(404).json({ message: 'Shop not found' });
        }
        return res.status(200).json({ shop });
    } catch (error) {
        console.error('Failed to retrieve shop:', error);
        return res.status(500).json({ message: 'Unable to retrieve shop' });
    }
};

const updateShopStatus = async (req, res) => {
    const ownerId = getAuthenticatedOwnerId(req, res);
    if (!ownerId) return;

    const { status } = req.body;
    if (typeof status !== 'string' || !allowedStatuses.includes(status)) {
        return res.status(400).json({
            message: `Status must be one of: ${allowedStatuses.join(', ')}`,
        });
    }

    try {
        const shop = await Shop.findOneAndUpdate(
            { owner: ownerId },
            { $set: { status } },
            { new: true, runValidators: true },
        );

        if (!shop) {
            return res.status(404).json({ message: 'Shop not found for this owner' });
        }
        return res.status(200).json({ message: 'Shop status updated successfully', shop });
    } catch (error) {
        console.error('Failed to update shop status:', error);
        return res.status(500).json({ message: 'Unable to update shop status' });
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
    num !== null && num !== undefined && typeof num === 'number' && Number.isFinite(num) && num >= min && num <= max;

const rankNearbyShops = (shops, { latitude, longitude, pincode, radiusKm }) => {
    const hasCustomerCoords =
        isValidCoord(latitude, -90, 90) && isValidCoord(longitude, -180, 180);
    const customerPincode = normalizeIndianPincode(pincode);

    if (!hasCustomerCoords && !customerPincode) return [];

    return shops
        .filter((shop) =>
            shop?.status === 'active' &&
            shop.owner?.accountStatus === 'approved' &&
            shop.owner?.isActive === true
        )
        .map((shop) => {
            const { owner, ...customerShop } = shop;
            const shopPincode = getShopPincode(shop);
            const samePincode = Boolean(customerPincode && shopPincode === customerPincode);
            const hasShopCoords =
                shop?.location &&
                isValidCoord(shop.location.latitude, -90, 90) &&
                isValidCoord(shop.location.longitude, -180, 180);
            const sortDistanceKm = hasCustomerCoords && hasShopCoords
                ? calculateHaversineDistanceKm(
                    latitude,
                    longitude,
                    shop.location.latitude,
                    shop.location.longitude
                )
                : null;

            return {
                ...customerShop,
                pincode: shopPincode,
                samePincode,
                sortDistanceKm,
                isApproximate: shop.isApproximate === true || shop.locationVerified !== true,
            };
        })
        .filter((shop) => {
            if (!shop.pincode) return false;
            if (!hasCustomerCoords) return shop.samePincode;
            return shop.sortDistanceKm !== null && shop.sortDistanceKm <= radiusKm;
        })
        .sort((a, b) => {
            if (a.samePincode !== b.samePincode) return a.samePincode ? -1 : 1;
            if (a.sortDistanceKm === null && b.sortDistanceKm === null) {
                return a.name?.localeCompare(b.name) || a.shopName?.localeCompare(b.shopName) || 0;
            }
            return a.sortDistanceKm - b.sortDistanceKm;
        })
        .map(({ sortDistanceKm, ...shop }) => ({
            ...shop,
            distanceKm: sortDistanceKm === null ? null : Number(sortDistanceKm.toFixed(2)),
        }));
};

const getPublicShops = async (req, res) => {
    try {
        const shops = await Shop.find({ status: 'active' })
            .select('owner shopName address pincode location locationSource locationVerified locationType isApproximate contact status')
            .populate({
                path: 'owner',
                match: { accountStatus: 'approved', isActive: true },
                select: 'accountStatus isActive',
                model: ShopOwner,
            })
            .lean();

        const eligible = shops.filter((shop) => shop.owner);
        return res.status(200).json({
            success: true,
            count: eligible.length,
            shops: eligible.map(({ owner, ...shop }) => shop),
        });
    } catch (error) {
        console.error('Failed to retrieve public shops:', error);
        return res.status(500).json({ success: false, message: 'Unable to retrieve shops' });
    }
};

const getNearbyShops = async (req, res) => {
    try {
        const { latitude, longitude } = req.query;
        let lat = latitude !== undefined && latitude !== null && latitude !== '' ? Number(latitude) : null;
        let lng = longitude !== undefined && longitude !== null && longitude !== '' ? Number(longitude) : null;
        let pincode = normalizeIndianPincode(req.query.pincode);

        if (req.query.pincode && !pincode) {
            return res.status(400).json({ success: false, message: 'pincode must be a valid six-digit Indian PIN code' });
        }

        const hasLatitude = latitude !== undefined && latitude !== null && latitude !== '';
        const hasLongitude = longitude !== undefined && longitude !== null && longitude !== '';
        if (hasLatitude !== hasLongitude) {
            return res.status(400).json({ success: false, message: 'latitude and longitude must be provided together' });
        }
        if (hasLatitude && (!isValidCoord(lat, -90, 90) || !isValidCoord(lng, -180, 180))) {
            return res.status(400).json({ success: false, message: 'latitude and longitude must be valid coordinates' });
        }

        // Use the authenticated customer's saved location only when the request omitted it.
        if (!hasLatitude && !pincode && (req.cookies?.token || req.headers.authorization)) {
            try {
                const token = req.cookies?.token || req.headers.authorization?.split(' ')[1];
                if (token) {
                    const decoded = jwt.verify(token, process.env.JWT_SECRET);
                    const customer = await CustomerModel.findById(decoded._id).select('location');
                    if (
                        customer?.location &&
                        isValidCoord(customer.location.latitude, -90, 90) &&
                        isValidCoord(customer.location.longitude, -180, 180)
                    ) {
                        lat = customer.location.latitude;
                        lng = customer.location.longitude;
                    }
                    pincode = normalizeIndianPincode(customer?.location?.pincode);
                }
            } catch {
                // Optional authentication does not block public PIN-code discovery.
            }
        }

        const radiusKm = getShopDiscoveryRadiusKm();
        const filter = { status: 'active' };
        const shops = await Shop.find(filter)
            .select('owner shopName address pincode location locationSource locationVerified locationType isApproximate contact googleMapsUrl status paymentDetails')
            .populate({
                path: 'owner',
                match: { accountStatus: 'approved', isActive: true },
                select: 'accountStatus isActive',
                model: ShopOwner,
            })
            .lean();

        const rankedShops = rankNearbyShops(shops, {
            latitude: lat,
            longitude: lng,
            pincode,
            radiusKm,
        });
        const hasCustomerCoords =
            isValidCoord(lat, -90, 90) && isValidCoord(lng, -180, 180);
        const nearbyAvailable = hasCustomerCoords;
        res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=30');

        return res.status(200).json({
            success: true,
            count: rankedShops.length,
            shops: rankedShops,
            nearbyAvailable,
            discoveryRadiusKm: radiusKm,
        });
    } catch (error) {
        console.error('Failed to retrieve nearby shops:', error);
        return res.status(500).json({ success: false, message: 'Unable to retrieve nearby shops' });
    }
};

module.exports = {
    getMyShop,
    updateMyShop,
    getShopById,
    updateShopStatus,
    getPublicShops,
    getNearbyShops,
    calculateHaversineDistanceKm,
    rankNearbyShops,
};