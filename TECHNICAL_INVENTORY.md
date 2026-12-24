# NearBuy Technical Inventory

Scope: repository contents under `C:\Users\Mohammed Omer\Documents\NEARBUY MAIN`, excluding `node_modules`, `.git`, `dist`, `build`, `.next`, `.env` files, and secret/env files. This inventory distinguishes confirmed findings from `[NOT FOUND]` items. Generated 2026-12-25.

## 1. Folder and file tree

```text
NEARBUY MAIN/
├── README.md                         # Product/architecture/deployment overview
├── Backend/
│   ├── app.js                        # Express middleware and route mounting
│   ├── server.js                     # .env loading, MongoDB connection, HTTP/Socket.IO startup
│   ├── package.json                  # Backend dependencies and scripts
│   ├── package-lock.json             # Locked npm dependency graph
│   ├── README.md                     # Backend setup and API reference
│   ├── Controllers/                  # HTTP request handlers for customer, owner, captain, orders, maps, admin, etc.
│   ├── Middlewares/                  # Customer/owner/captain/admin JWT auth and compression
│   ├── config/                       # Shop-discovery radius configuration
│   ├── data/                         # Curated seed/catalogue data
│   ├── db/                           # Mongoose/MongoDB connection setup
│   ├── models/                       # Mongoose schemas for users, shops, catalogue, inventory, carts, orders, notifications
│   ├── public/                       # Static files, including product placeholder image
│   ├── routes/                       # Express route declarations and mounted auth middleware
│   ├── scripts/                      # Catalogue migration/seeding and verification utilities
│   ├── services/                     # Payments, maps, Socket.IO, notifications, locality, and assessment logic
│   ├── tests/                        # Node test runner integration/lifecycle tests
│   └── utils/                        # PIN-code helpers
└── Frontend/
    ├── index.html                    # Vite HTML entry
    ├── package.json                  # Frontend dependencies and scripts
    ├── package-lock.json             # Locked npm dependency graph
    ├── README.md                     # Frontend setup and integration reference
    ├── vite.config.js                # React/Tailwind/Vite setup and development proxy
    ├── netlify.toml                  # Netlify build/publish/SPA redirect configuration
    ├── vercel.json                   # Vercel SPA rewrite configuration
    ├── public/                       # Static public assets
    └── src/
        ├── App.jsx                   # Top-level provider composition
        ├── main.jsx                  # React application entry
        ├── index.css                 # Tailwind/CSS application styles
        ├── components/
        │   ├── shared/               # Domain/shared components, including product, shop, cart, maps, and status UI
        │   └── ui/                   # Reusable input, button, modal, skeleton, and state components
        ├── config/                   # API/socket URLs and frontend route definitions
        ├── context/                  # Customer/owner/captain, cart, location, notification, and toast state
        ├── features/
        │   ├── auth/                 # Customer login/register/role selection
        │   ├── customer/             # Home, shops, products, cart, checkout, orders, notifications, profile
        │   ├── shopOwner/            # Dashboard, products, orders, sales, profile
        │   └── captain/              # Delivery queue/detail/history/earnings/profile
        ├── hooks/                    # Async and pickup-sharing hooks
        ├── layouts/                 # Phone, stack, tab, owner, captain, and auth shells
        ├── routes/                   # React Router table and route guards
        ├── services/                 # Axios/API client, Socket.IO client, response normalizers
        └── utils/                    # Formatting, geolocation, category, and order metadata helpers
```

## 2. Tech stack and deployment

### Backend

- Runtime/language: Node.js, JavaScript CommonJS.
- Framework/API: Express `^5.2.1`.
- Database/ODM: MongoDB via Mongoose `^9.10.3`.
- Authentication: JWT `^9.0.3`, bcrypt `^6.0.0`, HTTP-only cookies via `cookie-parser`, role middleware, and a MongoDB token blacklist.
- Validation: `express-validator` `^7.3.2` for customer registration/login fields and Mongoose schema validation.
- Real-time: Socket.IO `^4.8.4`.
- HTTP/security/compression: CORS `^2.8.6`, cookie parser, custom compression middleware.
- Maps/location: Backend HTTPS calls to Geoapify; no Google Maps SDK dependency in manifests.
- Startup: `node server.js`, default port `3000`.

### Frontend

- Framework: React `^19.3.0`, React DOM `^19.3.0`.
- Routing: React Router DOM `^7.18.4`.
- Build: Vite `^8.3.4`, `@vitejs/plugin-react ^6.1.2`.
- Styling: Tailwind CSS `^4.3.3`, `@tailwindcss/vite ^4.3.3`.
- HTTP: Axios `^1.20.0`.
- Real-time: `socket.io-client ^4.8.4`.
- Maps: MapLibre GL `^6.23.1`.
- Icons/font: Lucide React `^1.55.0`, Plus Jakarta Sans package.
- Tests/build: `node --test`, `vite build`, `vite preview`.

### Auth and RBAC

- JWT role payloads:
  - Customer: `{ _id, role: "customer" }`.
  - Shop owner: `{ _id, role: "shopOwner" }`.
  - Captain: `{ _id, role: "captain" }`.
  - Admin: `{ id, role: "admin" }`.
- Middleware accepts role-specific cookies or bearer/role headers and checks token blacklist plus live user existence.
- Additional controller-level ownership checks enforce shop, order, and captain ownership.
- Admin middleware is present in `Middlewares/adminMiddleware.js`; the frontend contains no admin interface.

### Deployment

- Backend: no backend deployment manifest found. It is a Node process started by `npm start`; a public Render hostname is configured as the frontend fallback.
- Frontend Netlify: `npm run build`, publish `dist`, SPA fallback to `index.html`.
- Frontend Vercel: rewrites all paths to `/index.html`.
- No public frontend URL or live deployment status is verified in the repository.
- Vite development proxy forwards `/api/*` and `/socket.io` to `http://localhost:3000` unless `BACKEND_URL` is set.

## 3. Core domain flows

### Customer discovery and proximity

- Discovery is constrained to active shops owned by approved, active owners.
- `/shops/nearby` accepts query `latitude`, `longitude`, and `pincode`.
- If coordinates are supplied, eligible shops must fall within `SHOP_DISCOVERY_RADIUS_KM`, default `3 km`, and are ranked by same-PIN first, then Haversine distance.
- If coordinates are missing, a valid PIN-code match is the fallback.
- Public `/shops` returns active shops but does not show the same ranked-distance response.
- Home loads products only from the first five ranked shops, groups matching products by canonical/normalized identity, and caches the home data for two minutes in memory.
- Product offers compare shop listings by canonical product identity or exact name/unit/brand/category/pack-size fallback, filter active/available inventory and approved owners, then sort offers by distance when customer coordinates are available.

### Fulfillment

- Checkout accepts `fulfillmentType: "pickup" | "delivery"` and `paymentMethod`.
- Delivery requires a non-empty `deliveryAddress`; optional delivery coordinates must be valid latitude/longitude.
- Order status transitions:
  - `placed -> accepted -> preparing -> ready`
  - Pickup additionally: `ready -> picked_up -> completed`
  - Delivery: shop status ends at `ready`; the captain lifecycle handles `out_for_delivery` and `completed`.
- Pickup is completed by the shop. Delivery is assigned to a captain and progresses through captain arrival, pickup, start, and complete lifecycle events.
- Supported payment methods are `shop_upi` and `cod`; the implementation records customer-marked/confirmed payment state but has no payment gateway.

### Shop-owner catalog and inventory

- An owner profile identifies or creates one shop and owner-scoped product operations resolve that shop by owner ID.
- Product add/edit/delete, stock, and owner order operations are available.
- Creating a shop product resolves a shared canonical catalogue entry or creates a new canonical entry.
- Duplicate listings in the same shop are rejected; the owner is told to update stock/price.
- Public shop-product responses hide quantity and low-stock threshold fields.
- Stock quantity zero automatically sets `isAvailable = false`; positive quantity sets or retains availability according to update logic.

## 4. Product/inventory schema and persistence

### Database setup

- MongoDB is selected by `MONGODB_URI`.
- Mongoose pool settings: max 25, min 2; server selection timeout 8 seconds; socket timeout 45 seconds.
- No SQL migrations or separate migration framework is used. Catalogue migrations are Node scripts.

### Models and key fields

- `ShopProduct`: `shop`, `canonicalProduct`, `name`, `description`, `category`, `brand`, `image`, `price`, `unit`, `packSize`, `quantity`, `lowStockThreshold`, `isAvailable`, timestamps.
- `CanonicalProduct`/`CatalogProduct`: `name`, `productId`, `normalizedName`, `identityKey`, `category`, `brand`, `unit`, `packSize`, `description`, `image`, `isActive`, `aliases`, `tier`, `basePrice`, timestamps.
- `Shop`: `owner`, `shopName`, `address`, `pincode`, `location.latitude/longitude`, location provenance/verification fields, `contact`, `googleMapsUrl`, payment UPI/QR fields, `status`.
- `Order`: `customer`, `shop`, `captain`, `items[]`, `totalAmount`, `fulfillmentType`, `orderStatus`, `deliveryAddress/location`, `payment`, `delivery` timestamps.
- `Cart`: `customer`, `shop`, `items[]` snapshot fields.
- `Customer`: account fields, `location`, `address`, verification/activity fields.
- `ShopOwner`: account fields, verification/activity/account status.
- `Captain`: account fields, vehicle, location, verification/activity/availability/account status, service areas.
- `Notification`: recipient and role, notification type, title/message, related entity, read state.
- `Admin`: name, email, password, admin role, active state, last login.
- `BlacklistToken`: JWT token plus a 24-hour TTL record.

### Validation

- Shop product create requires `name`, `category`, `price`, `unit`, `quantity`; price/quantity/threshold and stock values must be non-negative.
- Units are normalized to `kg`, `g`, `ltr`, `ml`, `packet`, or `piece`; standard packed forms are preserved in `packSize` where applicable.
- Canonical product identity is normalized from name, brand/category fallback, unit, and pack size.
- Shop PIN code must match six-digit Indian PIN format beginning 1-9.
- Order item quantity min `1`; order price/subtotal/total min `0`.
- Fulfillment is restricted to `pickup`/`delivery`; order status and payment status use enums.
- Delivery address is required for delivery orders.
- Customer/owner/captain names and emails have schema validation; password minimum is six characters in customer route validators.
- Additional exact controller validation is [NOT FOUND] for fields not declared by schemas or route code.

## 5. API routes and controllers

All backend paths below are mounted without a common `/api` prefix. Protected routes require valid role auth plus controller ownership checks.

### Items/catalogue

| Method/path | Auth | Request/response behavior |
|---|---|---|
| `GET /shop-products/suggestions?q=&category=&limit=` | Public | Query length <2: `{ suggestions: [] }`; success: `{ suggestions: [...] }`; fuzzy/alias/canonical ranking; 500 includes `{ suggestions: [], message }`. |
| `GET /canonical-products/suggestions?q=&category=&limit=` | Public | Same `getProductSuggestions` handler. |
| `GET /canonical-products/:id` | Public | Success `{ product }`; 404/500 JSON. |
| `POST /shop-products` | Shop owner | Body: `name`, `category`, `price`, `unit`, `quantity`; optional `canonicalProductId`, `brand`, `description`, `image`, `packSize`, `lowStockThreshold`. Success `201 { message, product }`; duplicate `409`; validation `400`; shop missing `404`. |
| `GET /shop-products/owner/shop/:shopId` | Shop owner | Owner ownership check; optional `category`, `search`, `availability`, `countOnly`, `page`, `limit`; success `{ products, totalCount }` or `{ count, totalCount }`. |
| `GET /shop-products/shop/:shopId` | Public | Optional filters/pagination; public products exclude inventory fields and unavailable/canonical-inactive listings. |
| `GET /shop-products/:productId` | Public | Success `{ product }`; invalid ID `400`, missing `404`. |
| `GET /shop-products/:productId/offers?latitude=&longitude=&sort=` | Public | Success `{ product, offers, totalOffers }`; optional customer auth/location fallback. Exact `sort` values accepted by controller: [NOT FOUND]. |
| `PUT /shop-products/:productId` | Shop owner | Owner-scoped body may update `name`, `description`, `category`, `brand`, `image`, `price`, `unit`, `packSize`, `quantity`, `lowStockThreshold`, `isAvailable`. Success `{ message, product }`. |
| `DELETE /shop-products/:productId` | Shop owner | Success `{ message }`. |
| `PATCH /shop-products/:productId/stock` | Shop owner | Body `quantity`, or compatibility aliases `stock` / `availableQuantity`; success `{ message, product }`. |

### Shops

| Method/path | Auth | Request/response behavior |
|---|---|---|
| `GET /shops/nearby?latitude=&longitude=&pincode=` | Public | `{ success, count, shops, nearbyAvailable, discoveryRadiusKm }`; ranks nearby active/approved shops. |
| `GET /shops` | Public | `{ success, count, shops }`; active shops with owner data removed. |
| `GET /shops/:shopId` | Public | `{ shop }`; invalid ID `400`, missing `404`. |
| `GET /shop/:shopId` | Public | Public alias to shop lookup, with special route handling for `orders`. |
| `GET /shop/:shopId/payment` | Customer | Returns customer-visible shop payment details. Exact payload: [NOT FOUND]. |
| `PUT /orders/:orderId/cancel` | Customer | Cancels eligible order; success JSON and stock rollback when applicable. |

### Cart and orders

| Method/path | Auth | Request/response behavior |
|---|---|---|
| `GET /cart` | Customer | Returns normalized cart/server response. |
| `POST /cart` | Customer | Body `{ productId, quantity }`; validates availability/stock and enforces one shop per cart. |
| `PUT /cart/:productId` | Customer | Body `{ quantity }`; 1–available stock; exact response [NOT FOUND]. |
| `DELETE /cart/:productId` | Customer | Removes item. |
| `DELETE /cart/clear` | Customer | Clears cart. |
| `POST /orders` | Customer | Body `{ fulfillmentType, deliveryAddress?, deliveryLocation?, paymentMethod }`. Recomputes totals from stock and snapshots items in an order transaction. |
| `GET /orders` | Customer | Returns customer order list. Exact envelope: [NOT FOUND]. |
| `GET /orders/:orderId` | Customer | Returns owned order detail. |
| `PATCH /orders/:orderId/payment/mark-paid` | Customer | Marks UPI payment/customer paid state. |
| `GET /shop/orders` | Shop owner | Optional `status`, `fulfillmentType`, `page`, `limit`; exact envelope [NOT FOUND]. |
| `GET /shop/orders/:orderId` | Shop owner | Returns owned shop order detail. |
| `PUT /shop/orders/:orderId/accept` | Shop owner | Changes `placed -> accepted`. |
| `PUT /shop/orders/:orderId/status` | Shop owner | Body `{ status }`; only declared transitions above are allowed. |
| `PATCH /shop/orders/:orderId/payment/confirm` | Shop owner | Confirms shop UPI payment. |
| `PATCH /shop/orders/:orderId/payment/confirm-cod` | Shop owner | Confirms COD. |

### Captains

All paths are prefixed `/captain`.

| Method/path | Auth | Known body/response |
|---|---|---|
| `POST /register` | Public | Body `{ name, email, phone, password, vehicle }`; vehicle is `{ type, model, number }` model fields. |
| `POST /login` | Public | Body `{ email, password }`; returns captain/session response and role cookie. |
| `POST /logout` | Captain | Revokes token. |
| `GET /profile` | Captain | Returns profile. |
| `PUT /profile` | Captain | Body `{ name, phone, vehicle }` plus optional `serviceAreas`; exact validations as controller. |
| `PUT /change-password` | Captain | Body `{ currentPassword, newPassword }`. |
| `PATCH /availability` | Captain | Body `{ availabilityStatus }`; enum `offline`, `available`, `busy`. |
| `GET /location` | Captain | Location response. |
| `PATCH /location` | Captain | Body `{ latitude, longitude }`. |
| `GET /service-areas` | Captain | Service-area list. |
| `PUT /service-areas` | Captain | Body `{ serviceAreas }`. |
| `GET /deliveries/available` | Captain | Available delivery queue. |
| `POST` or `PATCH /deliveries/:orderId/accept` | Captain | Assigns delivery to captain if eligible. |
| `GET /deliveries/current` | Captain | Current assigned delivery. |
| `PATCH /deliveries/:orderId/arrived` | Captain | Requires captain/order lifecycle state. |
| `PATCH /deliveries/:orderId/pickup` | Captain | Marks picked up and emits lifecycle updates. |
| `PATCH /deliveries/:orderId/start` | Captain | Sets out-for-delivery state. |
| `PATCH /deliveries/:orderId/payment/collect` | Captain | Collects COD/payment; exact controller response [NOT FOUND]. |
| `PATCH /deliveries/:orderId/complete` | Captain | Completes delivery transactionally and verifies stock/payment state. |
| `GET /deliveries/history` | Captain | Returns delivered delivery history. |

Additional route modules exist for customer accounts, admin, sales, notifications, maps, cart, and assessments, but they are outside the requested primary inventory sections; exact route declarations are in `Backend/routes/`.

## 6. Frontend scan and add-item UI

- Add-item UI is `Frontend/src/features/shopOwner/OwnerProductsPage.jsx`.
- It is a modal with separate add and edit modes.
- Form state: `name`, `category`, `price`, `unit`, `packSize`, `quantity`, `description`, `brand`, `image`, `canonicalProductId`.
- Product-name autocomplete is debounced 250 ms and calls `GET /shop-products/suggestions` after at least two characters.
- Selecting a suggestion auto-fills name, category, brand, unit, pack size, description, image, and canonical ID.
- If no suggestion exists, the UI offers `Create New Product`, which clears `canonicalProductId` and permits manual entry.
- Price and quantity use frontend `Number()` checks and reject negative/non-numeric values. The backend separately validates required fields and non-negative values.
- Image handling:
  - File upload uses `<input type="file" accept="image/*">` and `FileReader.readAsDataURL`.
  - Uploaded data URL is stored directly in the product payload.
  - URL entry accepts `type="url"` and sends the string as `image`.
  - Once linked to a canonical product, image, name, brand, category, unit, and pack size inputs are disabled and sourced from the catalogue.
  - No dedicated image upload service/storage API is found.
- Camera: a Camera icon is used as the file-upload affordance. No `navigator.mediaDevices`, `getUserMedia`, `BarcodeDetector`, ZXing, Quagga, or HTML5 QR scanner dependency/code is found.
- Manual entry fallback is present for catalogue misses and no-autocomplete/API errors.
- Save calls create or update, then reloads owner products.

## 7. Barcode and external API integrations

- Barcode/external product lookup: [NOT FOUND].
- There is no Open Food Facts HTTP lookup in the runtime source.
- `normalizers.js` recognizes `barcode` or `gtin` fields and uses them in a frontend product identity key, but canonical and shop product Mongoose schemas have no barcode/GTIN field confirmed.
- The catalogue seed script identifies existing image URLs from `images.openfoodfacts.org` or Wikimedia, but this is only an image-domain sanitization check, not barcode lookup.
- Shared autocomplete is database-backed: MongoDB regex/text search, token fallback, and in-memory Levenshtein scoring over the canonical catalogue.
- Autocomplete caching/rate limiting: [NOT FOUND]. The frontend only debounces requests; backend catalogue retrieval has no explicit Redis/cache/rate-limit code.
- Shop product retrieval has a 60-second in-memory shop cache; cache entries are invalidated on product mutation.
- Geoapify: backend geocoding/routing integration with a 15-second timeout. It forwards config/provider errors and maps HTTP 429 to status 429 or provider failures to 502.
- Geoapify caching/rate limiting: [NOT FOUND].

## 8. Config and environment keys required

Variable names only:

### Backend

- `MONGODB_URI`
- `JWT_SECRET`
- `PORT`
- `NODE_ENV`
- `FRONTEND_URL`
- `GEOAPIFY_API_KEY`
- `SHOP_DISCOVERY_RADIUS_KM`
- `ASSESSMENT_MAX_DISTANCE_KM`
- `SEED_TEST_DATA_MONGODB_URI`
- `SEED_DEMO_OWNER_PASSWORD`
- `SEED_CENTRAL_DEMO_OWNER_PASSWORD`
- `SEED_CENTRAL_DEMO_OWNER_PHONES`
- `SEED_RESET`

### Frontend/Vite

- `BACKEND_URL`
- `VITE_API_BASE_URL`
- `VITE_SOCKET_URL`

No `.env.example` file is confirmed. The repository README documents local setup, but actual `.env` values were not inspected per scope.

## 9. Gaps and risks

### Barcode to save flow

- Barcode scan UI: [NOT FOUND].
- Barcode library/dependency: [NOT FOUND].
- Camera API integration: [NOT FOUND].
- Barcode decode and lookup request: [NOT FOUND].
- Open Food Facts lookup implementation: [NOT FOUND].
- Barcode/GTIN persistence field in Mongoose models: [NOT FOUND].
- Existing catalogue autocomplete can supply name/category/brand/unit/pack-size/image, but it is text-based, not barcode-based.
- Existing flow can wire: `name text + 250ms autocomplete -> select/create -> price/quantity edit -> POST/PUT save`.
- Missing link in this flow: `barcode scan -> external or catalogue lookup -> form auto-fill`.

### Validation and data risks

- Frontend file uploads convert image files to base64, potentially creating very large JSON payloads; no file-size/type validation and no file upload endpoint or storage layer is found.
- Selecting a canonical product disables catalogue fields even before save, so manual correction is not possible for that linked listing in add/edit UI.
- Editing a linked product has name disabled, and backend update still allows owner to submit name/unit/category changes; canonical metadata is not re-synchronized in `updateProduct`.
- Add payload sends `canonicalProductId: undefined` via object property; Axios typically serializes it as omitted/empty; server exact behavior is normal JS/Object serialization, not repository-specific.
- Public product cache TTL is 60 seconds and can preserve stale availability briefly after mutations if cache invalidation does not cover every mutation path. The controller invalidates shop cache for create/update/delete/stock operations.
- The cart is single-shop and controller/cart UX should confirm replacement; frontend context implements shop replacement confirmation, but server exact same behavior is confirmed in cart controller logic.
- Stock reservation/transaction behavior is present for order creation and completion, but edge-case consistency outside the confirmed order transaction paths should be tested.

### External integrations

- Geoapify has timeout/error handling but no cache or provider rate limiting.
- Socket notifications: repository README explicitly identifies that the frontend listens for a `notification` event while the backend does not currently emit it; unread counts rely on polling/events.
- UI pickup-sharing emits exist, but matching backend Socket.IO pickup-sharing handlers are [NOT FOUND].

### Broken links/build blockers

- No admin frontend route/components are present; only backend admin APIs exist.
- No verified public frontend deployment URL is found.
- No backend deployment manifest is found.
- No `.env.example` or `.env.template` is found.
- No Frontend `BACKEND_URL` value or secret was inspected.
- Readme/build instructions require Node 20.19+ or 22.12+; exact installed runtime is [NOT FOUND].
- A configured Render backend fallback exists, but repository data does not verify that it is live.
- Hardcoded seed/demo credential fallbacks in source are outside scope for values; use synthetic credentials and seed safeguards as described in README.
