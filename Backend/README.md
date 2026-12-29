# NearBuy Backend

The backend provides the HTTP API and authenticated Socket.IO service for NearBuy. It stores each shop’s own product listings and inventory, evaluates order fulfilment, and coordinates customer, shop-owner, and captain workflows through MongoDB.

This service supports independent local shops; it is not a centralized warehouse or inventory system.

## Stack and runtime

- Node.js and Express 5
- MongoDB with Mongoose
- JWT authentication, bcrypt password hashing, HTTP-only cookies, and a token blacklist
- Socket.IO for order and delivery events
- Geoapify for geocoding and route calculations
- Express Validator and Mongoose schema validation

Use Node.js 20.19+ or 22.12+ with npm. `server.js` loads `Backend/.env` when present, connects to MongoDB, then starts Express and Socket.IO on `PORT` (default `3000`).

## Structure

```text
Backend/
├── Controllers/       # HTTP handlers and lifecycle operations
├── Middlewares/       # Customer, owner, captain and admin auth
├── config/            # Discovery settings
├── data/              # Curated product catalogue source
├── db/                # MongoDB connection
├── models/            # Mongoose schemas
├── public/            # Static assets served by Express
├── routes/            # HTTP methods, paths and middleware
├── scripts/           # Catalogue and development-data operations
├── services/          # Notifications, payments, maps, sockets, etc.
├── tests/
├── app.js             # Middleware and route mounting
└── server.js          # Environment loading, DB and HTTP startup
```

Controllers own request/response behavior. Services contain reusable business and integration logic. `app.js` mounts route modules at their declared prefixes; the API does not apply a shared `/api` prefix.

## Local setup

1. Start a local MongoDB instance or provision a development database.
2. Create `Backend/.env`:

   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/nearbuy
   JWT_SECRET=replace_with_a_long_random_secret
   PORT=3000
   NODE_ENV=development
   FRONTEND_URL=http://localhost:5173
   GEOAPIFY_API_KEY=replace_with_your_geoapify_key
   OPEN_FOOD_FACTS_USER_AGENT=NearBuy/1.0
   IMAGEKIT_PUBLIC_KEY=
   IMAGEKIT_PRIVATE_KEY=
   IMAGEKIT_URL_ENDPOINT=
   ```

3. Install and run:

   ```bash
   cd Backend
   npm install
   npm start
   ```

The API is available at `http://localhost:3000`. To seed synthetic local kirana shop data, use `npm run seed:kirana` only against a development database. The script blocks production mode and rejects URIs that appear to target a production database. Review its scoped reset behavior before using `npm run seed:kirana:reset`.

## Environment configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | JWT signing and verification secret |
| `PORT` | No | HTTP port; defaults to `3000` |
| `NODE_ENV` | No | Runtime mode; production affects cookie security flags and seed safeguards |
| `FRONTEND_URL` | No | Socket.IO CORS origin; defaults to permissive origin handling when unset |
| `GEOAPIFY_API_KEY` | For maps | Backend address geocoding and road-routing requests |
| `SHOP_DISCOVERY_RADIUS_KM` | No | Straight-line discovery radius; defaults to `3` km |
| `ASSESSMENT_MAX_DISTANCE_KM` | No | Maximum route distance during item/fulfilment assessment; defaults to `10` km |
| `OPEN_FOOD_FACTS_USER_AGENT` | No | Open Food Facts API User-Agent; defaults to `NearBuy/1.0` |
| `IMAGEKIT_PUBLIC_KEY` | For direct uploads | ImageKit public upload key |
| `IMAGEKIT_PRIVATE_KEY` | For direct/server imports | Keep ImageKit private key only on the backend |
| `IMAGEKIT_URL_ENDPOINT` | No | Optional ImageKit URL endpoint returned to authorized upload clients |

Seed scripts may additionally use `SEED_TEST_DATA_MONGODB_URI` to select a separate development database. The Kirana and Central Hyderabad demo scripts read their seed-owner password and phone settings from `SEED_DEMO_OWNER_PASSWORD`, `SEED_CENTRAL_DEMO_OWNER_PASSWORD`, and `SEED_CENTRAL_DEMO_OWNER_PHONES` where applicable; keep these values out of source control and use synthetic credentials only. The Kirana reset script also recognizes `SEED_RESET=true`.

Do not commit `.env` files, production connection strings, API keys, JWT secrets, or real account data.

## Catalogue product images

`data/productImageMapping.json` is the local, category-grouped override map for canonical product images. Entries are scoped by canonical `productId`; the resolver permits a name/brand/category/pack-size fallback only when it identifies one exact entry. A mapped image must be an existing asset under `public/images/products/` and use its `/images/products/...` URL. Existing valid canonical images are preserved; unmapped, missing, ambiguous, or unavailable assets continue to use the existing placeholder.

The read-only no-barcode assessment is saved in `data/productImageResolutionDryRun.json`. Barcode API results and proposed image associations are recorded in `data/productBarcodeImageDryRun.json`; this is a review report, not an image mapping. It covers only the current tagged `kiranaProducts.js` contents and separately identifies canonical records that could not be matched uniquely. `status: "manual_review_required"` and `image: null` are intentional until an appropriate image association is reviewed. Do not run catalogue seeders or apply MongoDB image updates as part of reviewing these reports; image-field updates require explicit approval.

## API reference

The tables below reflect the route declarations in `routes/`. Unless noted otherwise, protected routes require the corresponding valid role token. Resource ownership is checked by the relevant controller in addition to authentication.

### Customer accounts — `/User`

| Method and path | Access |
| --- | --- |
| `POST /User/register` | Public |
| `POST /User/login` | Public |
| `GET /User/profile` | Customer |
| `POST /User/logout` | Customer |
| `GET /User/location` | Customer |
| `PATCH /User/location` | Customer |

### Shop-owner accounts — `/shop-owner`

| Method and path | Access |
| --- | --- |
| `POST /shop-owner/register` | Public |
| `POST /shop-owner/login` | Public |
| `POST /shop-owner/logout` | Shop owner |
| `GET /shop-owner/me` | Shop owner |
| `GET /shop-owner/payment` | Shop owner |
| `PATCH /shop-owner/payment` | Shop owner |
| `GET /shop-owner/imagekit-auth` | Shop owner |

### Shops and products

| Method and path | Access |
| --- | --- |
| `GET /shops/nearby` | Public |
| `GET /shops` | Public |
| `GET /shops/:shopId` | Public |
| `GET /shop/:shopId` | Public alias for a shop lookup |
| `GET /shop/:shopId/payment` | Customer |
| `GET /shop-products/suggestions` | Public |
| `GET /canonical-products/suggestions` | Public |
| `GET /canonical-products/:id` | Public |
| `GET /shop-products/shop/:shopId` | Public |
| `GET /shop-products/:productId` | Public |
| `GET /shop-products/:productId/offers` | Public |
| `POST /shop-products` | Shop owner |
| `GET /shop-products/barcode/:code` | Shop owner |
| `GET /shop-products/owner/shop/:shopId` | Shop owner |
| `PUT /shop-products/:productId` | Shop owner |
| `DELETE /shop-products/:productId` | Shop owner |
| `PATCH /shop-products/:productId/stock` | Shop owner |

### Cart — `/cart`

All cart routes require customer authentication.

| Method and path |
| --- |
| `GET /cart` |
| `POST /cart` |
| `PUT /cart/:productId` |
| `DELETE /cart/clear` |
| `DELETE /cart/:productId` |

### Orders and shop order management

| Method and path | Access |
| --- | --- |
| `POST /orders` | Customer |
| `GET /orders` | Customer |
| `GET /orders/:orderId` | Customer |
| `PUT /orders/:orderId/cancel` | Customer |
| `PATCH /orders/:orderId/payment/mark-paid` | Customer |
| `GET /shop/orders` | Shop owner |
| `GET /shop/orders/:orderId` | Shop owner |
| `PUT /shop/orders/:orderId/accept` | Shop owner |
| `PUT /shop/orders/:orderId/status` | Shop owner |
| `PATCH /shop/orders/:orderId/payment/confirm` | Shop owner |
| `PATCH /shop/orders/:orderId/payment/confirm-cod` | Shop owner |

### Captain and delivery

All routes below are under `/captain`. Registration and login are public; all other routes require captain authentication.

| Method and path | Access |
| --- | --- |
| `POST /captain/register` | Public |
| `POST /captain/login` | Public |
| `POST /captain/logout` | Captain |
| `GET /captain/profile` | Captain |
| `PUT /captain/profile` | Captain |
| `PUT /captain/change-password` | Captain |
| `PATCH /captain/availability` | Captain |
| `GET /captain/location` | Captain |
| `PATCH /captain/location` | Captain |
| `GET /captain/service-areas` | Captain |
| `PUT /captain/service-areas` | Captain |
| `GET /captain/deliveries/available` | Captain |
| `POST` or `PATCH /captain/deliveries/:orderId/accept` | Captain |
| `GET /captain/deliveries/current` | Captain |
| `PATCH /captain/deliveries/:orderId/arrived` | Captain |
| `PATCH /captain/deliveries/:orderId/pickup` | Captain |
| `PATCH /captain/deliveries/:orderId/start` | Captain |
| `PATCH /captain/deliveries/:orderId/payment/collect` | Captain |
| `PATCH /captain/deliveries/:orderId/complete` | Captain |
| `GET /captain/deliveries/history` | Captain |

### Maps and address search — `/maps`

| Method and path | Access |
| --- | --- |
| `GET /maps/reverse-geocode` | Public |
| `GET /maps/geocode` | Public |
| `GET /maps/address-search` | Public |
| `GET /maps/delivery-route/:orderId` | Authenticated customer, shop owner, or captain; must belong to the order |
| `GET /maps/captain-to-shop/:shopId` | Captain |
| `GET /maps/captain-to-customer/:orderId` | Captain; must be assigned to the order |
| `GET /maps/shop-to-customer/:orderId` | Shop owner; must own the order’s shop |

### Assessment — `/assessment`

| Method and path | Access |
| --- | --- |
| `POST /assessment/shops` | Customer |

The request contains item product IDs and quantities plus `fulfillmentType` (`pickup` or `delivery`). For delivery, assessment requires the customer’s saved coordinates and checks route distance and shop stock.

### Notifications — `/notifications`

All routes require an authenticated customer, shop owner, or captain.

| Method and path |
| --- |
| `GET /notifications/` |
| `GET /notifications/unread-count` |
| `PATCH /notifications/:notificationId/read` |
| `PATCH /notifications/read-all` |
| `DELETE /notifications/:notificationId` |
| `DELETE /notifications/` |

### Administration — `/admin`

`POST /admin/register` and `POST /admin/login` are declared without `adminAuth`. All other routes in this group require an active admin token.

| Method and path | Access |
| --- | --- |
| `POST /admin/register`, `POST /admin/login` | Public |
| `POST /admin/logout`, `GET /admin/me` | Admin |
| `GET /admin/customers`, `GET /admin/customers/:customerId` | Admin |
| `PATCH /admin/customers/:customerId/activate`, `PATCH /admin/customers/:customerId/deactivate` | Admin |
| `GET /admin/shop-owners`, `GET /admin/shop-owners/:ownerId` | Admin |
| `PATCH /admin/shop-owners/:ownerId/approve`, `PATCH /admin/shop-owners/:ownerId/reject`, `PATCH /admin/shop-owners/:ownerId/suspend` | Admin |
| `GET /admin/shops`, `GET /admin/shops/:shopId` | Admin |
| `PATCH /admin/shops/:shopId/activate`, `PATCH /admin/shops/:shopId/deactivate`, `PATCH /admin/shops/:shopId/suspend` | Admin |
| `GET /admin/captains`, `GET /admin/captains/:captainId` | Admin |
| `PATCH /admin/captains/:captainId/approve`, `PATCH /admin/captains/:captainId/reject`, `PATCH /admin/captains/:captainId/suspend` | Admin |
| `GET /admin/orders`, `GET /admin/orders/:orderId` | Admin |
| `GET /admin/dashboard`, `GET /admin/stats/orders`, `GET /admin/stats/sales`, `GET /admin/stats/payments` | Admin |

### Sales — `/sales`

All routes require shop-owner authentication and resolve the owner’s shop.

| Method and path |
| --- |
| `GET /sales/summary` |
| `GET /sales/statistics` |
| `GET /sales/trends` |
| `GET /sales/top-products` |

## Authentication and authorization

Customer, shop-owner, and captain endpoints use role-specific middleware; administration uses a separate `adminAuth` middleware. Authentication accepts the corresponding role cookie or supported authorization/token headers. JWTs are checked against the blacklist, and controllers enforce resource ownership for shop and order operations. Passwords are bcrypt-hashed.

The client currently stores returned JWTs in `localStorage` and sends them in request headers; the backend also sets/accepts role cookies. Configure HTTPS and credentialed origins for deployed clients. Do not treat frontend route protection as an authorization boundary.

Admin registration and login routes are public at the route layer. Review the admin controller’s account-creation policy before exposing this API to an untrusted network.

## Data model

| Model | Relationship and responsibility |
| --- | --- |
| `Customer` | Account, contact details, and saved location |
| `ShopOwner` | Owner account; linked to a `Shop` |
| `Shop` | Owner’s local storefront, location, status, and UPI/QR details |
| `ShopProduct` | Shop-owned price, availability, stock, and listing; may reference a canonical product |
| `CanonicalProduct` / `CatalogProduct` | Shared product identity/catalogue records used to relate comparable shop listings |
| `Cart` | One cart per customer, associated with one shop and containing product snapshots |
| `Order` | Customer and shop, optional assigned captain, item/price snapshots, fulfilment, status, payment, and delivery timestamps |
| `Captain` | Delivery account, status, location, vehicle, and service areas |
| `Notification` | Role-scoped notification referencing a customer, shop owner, or captain |
| `Admin` | Administrative account |
| `blackListToken` | Revoked JWT records checked by authentication middleware |

Product stock belongs to each `ShopProduct`; a canonical catalogue record is not a centralized inventory record. Order item names and prices are snapshotted at order creation.

## Order and payment lifecycle

Shop owners move an order through `placed → accepted → preparing → ready`. Customer cancellation is allowed only while `placed`.

```text
Pickup:   placed → accepted → preparing → ready → picked_up → completed
Delivery: placed → accepted → preparing → ready → [captain assigned]
                                                → picked_up → out_for_delivery → completed
Cancellation: placed → cancelled
```

The captain handles delivery arrival, pickup, dispatch, delivery completion, and (for delivery COD) payment collection. Completion validates that payment is recorded as paid.

Payment methods are `shop_upi` and `cod`. UPI progresses from `pending` to `customer_marked_paid` and then to `paid` after shop confirmation. COD can be confirmed by the shop or collected by the assigned captain on a delivery. These are application-recorded confirmations; no payment processor is integrated.

## Socket.IO

Socket.IO runs on the HTTP server and authenticates a JWT during connection. Authenticated users join user-specific rooms; customer, shop-owner, and captain roles also join role rooms. Order tracking validates the user’s relationship to the delivery order before joining its room.

Implemented events include:

- Client emits `join_order_tracking` with `{ orderId }`; server replies with `captain_location_initial`.
- An assigned captain emits `captain_location_update` with `{ orderId, latitude, longitude }`; validated changes are persisted and broadcast as `captain_location_updated`.
- Order transitions emit `order_status_updated`; shop order creation and captain dispatch use `new_order`, `new_delivery_available`, and `delivery_claimed`.

The frontend also contains pickup-location-sharing emits, but the backend socket service does not declare matching pickup-sharing handlers. Do not rely on that client flow as a server-supported feature.

Notifications are persisted and retrieved over HTTP. Although the frontend listens for a `notification` event, the backend does not currently emit that event; unread counts are refreshed by polling and other supported client events.

## Error handling

Handlers generally return JSON with an HTTP status and a `message`; some APIs include `success` and `data` fields. Validation and state-transition errors use 4xx responses, while unexpected failures commonly return 500. There is no single application-wide error-response envelope, so clients should handle both response shapes. External geocoding/routing configuration and provider failures return request errors or service-unavailable responses.

## Scripts and tests

| Command | Purpose |
| --- | --- |
| `npm start` | Start `server.js` |
| `npm test` | Run the Node.js test files listed in `package.json` sequentially |
| `npm run seed:kirana` | Upsert synthetic Murad Nagar development data |
| `npm run seed:kirana:reset` | Remove scoped seed records and reseed |
| `npm run seed:catalog` | Import catalogue JSON |
| `npm run migrate:catalog` | Link eligible legacy listings to canonical products |
| `npm run seed:central-hyderabad-demo` | Seed the Central Hyderabad demo dataset |

Additional scripts in `scripts/` are not necessarily exposed as npm commands. See their source and any nearby documentation before use. Never run seed/reset operations against production.

## Deployment

Deploy this directory as a Node.js service with a persistent MongoDB connection. Set `PORT`, `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`, `FRONTEND_URL`, and `GEOAPIFY_API_KEY` as appropriate. `FRONTEND_URL` configures Socket.IO CORS; the Express CORS middleware currently reflects request origins with credentials, so validate the API’s network exposure and origin policy for the deployment.

Serve the frontend over HTTPS and configure its API and socket URLs to this service. Verify cookie attributes, credentials, Socket.IO upgrades, database network access, and Geoapify quotas in the deployment environment. No backend deployment manifest or health-check route is defined in this repository.
