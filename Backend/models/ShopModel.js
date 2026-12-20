const mongoose = require("mongoose");

const requiredTrimmedString = (label) => ({
  type: String,
  required: [true, `${label} is required`],
  trim: true,
  validate: {
    validator: (value) => value.trim().length > 0,
    message: `${label} cannot be empty`,
  },
});

const shopSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ShopOwner",
      required: [true, "Shop owner is required"],
    },
    shopName: requiredTrimmedString("Shop name"),
    address: requiredTrimmedString("Address"),
    pincode: {
      type: String,
      trim: true,
      default: null,
      match: [/^[1-9]\d{5}$/, "PIN code must be a valid six-digit Indian PIN code"],
    },
    location: {
      latitude: {
        type: Number,
        default: null,
      },
      longitude: {
        type: Number,
        default: null,
      },
    },
    locationSource: {
      type: String,
      trim: true,
      default: null,
    },
    locationVerified: {
      type: Boolean,
      default: false,
    },
    locationType: {
      type: String,
      trim: true,
      default: null,
    },
    isApproximate: {
      type: Boolean,
      default: false,
    },
    contact: {
      type: String,
      trim: true,
      default: null,
    },
    googleMapsUrl: {
      type: String,
      trim: true,
      default: null,
    },
    paymentDetails: {
      upiId: {
        type: String,
        trim: true,
        default: null,
      },
      qrCode: {
        type: String,
        trim: true,
        default: null,
      },
    },
    status: {
      type: String,
      enum: ["active", "inactive", "suspended"],
      default: "active",
    },
  },
  { timestamps: true },
);

shopSchema.index({ owner: 1 });
shopSchema.index({ status: 1 });

const ShopModel = mongoose.model("Shop", shopSchema);

module.exports = ShopModel;