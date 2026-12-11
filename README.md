# NearBuy

NearBuy is a full-stack hyperlocal commerce platform that connects customers with nearby local and kirana shops. It provides a single workflow for discovering available products, comparing offers across shops, placing pickup or delivery orders, tracking fulfillment, and managing shop inventory and sales.

## Table of Contents

1. [Problem and Idea](#problem-and-idea)
2. [Solution Approach](#solution-approach)
3. [Key Features](#key-features)
4. [System Architecture](#system-architecture)
5. [Technology Stack](#technology-stack)
6. [Project Structure](#project-structure)
7. [Frontend Structure](#frontend-structure)
8. [Backend Structure](#backend-structure)
9. [Application Workflows](#application-workflows)
10. [API Overview](#api-overview)
11. [Real-time Tracking](#real-time-tracking)
12. [Security and Data Handling](#security-and-data-handling)
13. [Local Setup](#local-setup)
14. [Environment Variables](#environment-variables)
15. [Demo Data](#demo-data)
16. [Available Scripts](#available-scripts)
17. [Testing](#testing)
18. [Deployment](#deployment)
19. [Current Limitations](#current-limitations)

## Problem and Idea

Customers often need essential items quickly but have to check several local shops manually. Shop owners, in turn, need a digital inventory and order channel without losing control of their local operations.

NearBuy solves this by acting as a hyperlocal marketplace with role-specific experiences:

- **Customers** discover nearby active shops and products, compare identical items, manage a cart, and place pickup or delivery orders.
- **Shop owners** maintain inventory, accept and progress orders, configure payment details, and review sales.
- **Captains** manage assigned delivery work, availability, location, and completion steps.
- **Administrators** oversee customers, shop owners, shops, captains, orders, and platform metrics.

The core idea is to keep the catalog shop-specific while presenting a useful cross-shop offer comparison and preserving inventory and payment state as an order moves through the system.

## Solution Approach

The application follows a role-oriented, API-first architecture:

1. **Separate data ownership** - MongoDB/Mongoose models represent customers, owners, shops, products, carts, orders, captains, notifications, and administrative state.
2. **Protected server operations** - Express routes use role middleware for customer, shop-owner, captain, and administrator actions.
3. **Normalized frontend data** - Axios services and normalizers adapt backend response shapes so React screens receive predictable objects.
4. **Cookie-based sessions** - Authentication uses HTTP-only cookies, while the frontend never reads or stores the JWT.
5. **Location-aware discovery** - Customer coordinates are used for nearby shop assessment and delivery feasibility checks.
6. **Atomic business rules** - Backend controllers validate stock, order state, role ownership, and payment transitions.
7. **Offer identity matching** - The backend and frontend group equivalent branded products by normalized name, brand, category, and unit.
8. **Real-time location updates** - Socket.IO rooms share captain and customer pickup location updates only after authorization checks.

## Key Features

### Customer

- Customer registration and login
- Customer profile and location management
- Nearby shop discovery
- Product browsing and shop-specific catalog views
- Cross-shop offers for equivalent products
- Client-side shop and product search
- Cart with quantity updates and cross-shop safeguards
- Pickup and delivery checkout
- Order history and order details
- Cash-on-delivery or shop-UPI payment selection
- Pickup location sharing
- Delivery location tracking
- Notifications and unread badge management

### Shop Owner

- Shop-owner registration and login
- Shop profile and UPI/payment configuration
- Product creation, editing, deletion, and stock updates
- Incoming order review
- Order acceptance and status progression
- Payment confirmation
- Sales summary, statistics, trends, and top products

### Captain

- Captain registration and login
- Profile and password management
- Availability and location updates
- Current delivery and delivery history
- Arrival, pickup, route start, and delivery completion
- Delivery payment collection

### Administrator

- Customer and shop-owner account management
- Shop approval and status management
- Captain account and status management
- Order inspection
- Dashboard metrics
- Order, sales, and payment statistics

## System Architecture

```text
Browser
  |
  | React Router / Axios / Socket.IO
  v
React + Vite Frontend
  |
  | REST API and WebSocket connection
  v
Express.js Application
  |
  +-- Route layer
  +-- Authentication / authorization middleware
  +-- Controller layer
  +-- Service and business-rule layer
  |
  v
MongoDB through Mongoose
```

### Request flow

```text
React screen
  -> API service
  -> Axios client
  -> Express route
  -> Authentication middleware
  -> Controller
  -> Model or service
  -> MongoDB
  -> Normalized response
  -> React context or feature screen
```

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, React Router 7 |
| Frontend build | Vite 8 |
| Styling | Tailwind CSS 4, custom CSS design tokens |
| HTTP client | Axios |
| Icons | Lucide React |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, HTTP-only cookies, bcrypt |
| Validation | Express Validator, Mongoose validation |
| Real-time communication | Socket.IO |
| Maps/routing | Google Maps API integration where configured |
| Testing | Node.js built-in test runner |

## Project Structure

```text
NEARBUY/
├── README.md
├── Backend/
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   ├── Controllers/
│   ├── Middlewares/
│   ├── db/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── scripts/
│   └── tests/
└── Frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── public/
    └── src/
        ├── components/
        ├── config/
        ├── context/
        ├── features/
        ├── hooks/
        ├── layouts/
        ├── routes/
        ├── services/
        └── utils/
```

The additional `NEARBUY/` directory visible in the workspace is separate nested content and is not the primary application root documented here.

## Frontend Structure

The frontend uses feature folders for domain-specific screens and shared contexts for cross-screen state.

- `features/auth/` - customer and shop-owner login/registration screens
- `features/customer/home/` - location and nearby shop discovery
- `features/customer/shops/` - shop details and products
- `features/customer/products/` - product details and cross-shop offers
- `features/customer/cart/` - cart and quantity management
- `features/customer/checkout/` - fulfillment and payment checkout
- `features/customer/orders/` - order history and status details
- `features/customer/notifications/` - notification inbox
- `features/customer/profile/` - customer profile and location
- `features/shopOwner/` - owner dashboard, orders, products, sales, and profile
- `context/` - authentication, location, cart, notifications, and toast state
- `routes/` - public, customer, and shop-owner route guards
- `layouts/` - phone-first, tab, stack, auth, and owner shells
- `services/api.js` - endpoint definitions
- `services/apiClient.js` - Axios configuration and unauthorized-session handling
- `services/normalizers.js` - response-to-view-model conversion
- `services/socket.js` - real-time client events

The primary customer routes are:

- `/login`
- `/register`
- `/customer/home`
- `/customer/shops/:shopId`
- `/customer/products/:productId`
- `/customer/cart`
- `/customer/checkout`
- `/customer/orders`
- `/customer/orders/:orderId`
- `/customer/notifications`
- `/customer/profile`

Shop-owner routes are under `/shop-owner`.

## Backend Structure

### Controllers

Controllers handle request parsing and response behavior. Their responsibilities include authentication, cart operations, order lifecycle, payments, inventory, maps, notifications, captain delivery, assessments, sales, and administration.

### Models

Mongoose models define persistence and validation for:

- `Customer`
- `ShopOwner`
- `Shop`
- `ShopProduct`
- `Cart`
- `Order`
- `Captain`
- `Notification`
- `Admin`
- `blackListToken`

The order model records:

- customer and shop references
- ordered item snapshots
- total amount
- pickup or delivery fulfillment
- order status
- delivery address and coordinates
- payment method and payment status
- pickup-location sharing state
- delivery timestamps

### Services

Services isolate reusable business logic such as:

- customer account operations
- shop assessment and distance filtering
- Google Maps routing
- notifications
- payment operations
- sales calculations
- product identity matching
- Socket.IO authorization and tracking

### Middleware

- `authMiddleware.js` verifies customer, shop-owner, captain, and general-user JWT sessions.
- `adminMiddleware.js` authorizes administrator operations.
- `authSecurity.js` controls CORS origins and trusted mutation origins.
- Blacklisted tokens are rejected after logout.

## Application Workflows

### Shopping and checkout

1. The customer signs in or registers.
2. Browser location is captured or updated.
3. The assessment endpoint evaluates active shops and available inventory.
4. Products are browsed and grouped into cross-shop offers.
5. Items are added to a customer cart.
6. Checkout records fulfillment type and payment method.
7. The backend validates stock and creates an order with item and price snapshots.
8. The shop owner accepts or rejects through status actions.

### Order lifecycle

The implemented order status flow is:

```text
placed -> accepted -> preparing -> ready -> picked_up
                                      -> out_for_delivery -> completed
                                      \-> cancelled
```

Pickup orders can complete through the pickup flow. Delivery orders can include captain assignment and tracking.

### Payment lifecycle

The supported payment methods are shop UPI and cash on delivery:

- `pending`
- `customer_marked_paid`
- `paid`

UPI orders use customer mark-paid and shop-owner confirmation actions. COD orders use the dedicated shop-owner confirmation action.

## API Overview

The frontend uses `/api` as a Vite development proxy. The backend mounts the following route groups:

| Prefix | Responsibility |
| --- | --- |
| `/User` | Customer registration, login, profile, logout, and location |
| `/shop-owner` | Shop-owner authentication, profile, and payment settings |
| `/shop-products` | Product listing, shop catalog, offers, and inventory |
| `/cart` | Customer cart operations |
| `/orders` | Customer order and payment operations |
| `/shop/orders` | Shop-owner order management |
| `/assessment` | Nearby/shop feasibility assessment |
| `/notifications` | In-app notifications |
| `/sales` | Shop-owner sales analytics |
| `/maps` | Captain and shop route lookups |
| `/captain` | Captain account and delivery operations |
| `/admin` | Platform administration |

Other than public product discovery, API operations are protected according to the relevant role. Mutating requests from an untrusted browser origin are rejected by the backend security middleware.

## Real-time Tracking

Socket.IO is initialized on the same HTTP server as Express.

### Delivery tracking

- The customer or authorized captain joins an order-specific room.
- The captain updates its location.
- The room receives `captain_location_initial` or `captain_location_updated`.
- Tracking is restricted to delivery orders in trackable states.

### Pickup location sharing

- The customer joins pickup tracking.
- The customer enables and updates shared location.
- The shop owner receives the shared location from the order room.
- Stopping sharing or disconnecting clears the persistent shared-location state.

Socket events require an authenticated JWT supplied through the auth payload or HTTP-only token cookie.

## Security and Data Handling

- Passwords are hashed with bcrypt.
- JWT authentication is used for REST and Socket.IO sessions.
- The frontend stores no JWT or password in localStorage.
- Auth cookies are HTTP-only and restricted to the configured origin.
- Production cookies use `sameSite=none` and `secure=true`; local development uses `sameSite=strict`.
- Logout tokens are added to a blacklist.
- Routes validate caller role and resource ownership.
- Mongoose schemas enforce required fields, enums, and stock constraints.
- CORS and trusted-origin checks restrict browser API access.

Always use unique secrets, environment-specific databases, and HTTPS in deployed environments.

## Local Setup

### Prerequisites

- Node.js 18 or newer
- npm
- MongoDB Atlas or a local MongoDB instance
- Google Maps API key for route-dependent features

### 1. Configure the backend

Create `Backend/.env`:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/nearbuy
JWT_SECRET=replace_with_a_long_random_secret
FRONTEND_URL=http://localhost:5173
PORT=3000
GOOGLE_MAP_API=your_google_maps_api_key
ASSESSMENT_MAX_DISTANCE_KM=10
```

Install, seed, and run:

```bash
cd Backend
npm install
npm run seed:test-data
npm start
```

The API runs at `http://localhost:3000`.

### 2. Configure the frontend

Create `Frontend/.env`:

```env
BACKEND_URL=http://localhost:3000
VITE_API_BASE_URL=/api
VITE_SOCKET_URL=
VITE_BACKEND_URL=http://localhost:3000
```

Install and run:

```bash
cd Frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

The Vite proxy forwards `/api/*` to the backend and `/socket.io` for Socket.IO. This keeps browser requests same-origin during local development and allows the authentication cookie to work.

## Environment Variables

### Backend

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | JWT signing secret |
| `FRONTEND_URL` | Recommended | Comma-separated allowed frontend origins |
| `PORT` | No | API port; defaults to `3000` |
| `NODE_ENV` | No | Enables production cookie and security behavior |
| `GOOGLE_MAP_API` | For routing | Google Maps API key |
| `ASSESSMENT_MAX_DISTANCE_KM` | No | Maximum delivery distance for shop assessment |
| `SEED_TEST_DATA_MONGODB_URI` | For guarded seeding | Optional separate database for the test-data seed script |

### Frontend

| Variable | Required | Purpose |
| --- | --- | --- |
| `BACKEND_URL` | Local development | Vite proxy target |
| `VITE_API_BASE_URL` | No | API origin or `/api`; defaults to `/api` |
| `VITE_SOCKET_URL` | No | Optional explicit Socket.IO origin |
| `VITE_BACKEND_URL` | No | Used by some route and navigation configuration |

## Demo Data

Run `npm run seed:test-data` in `Backend` to create:

- Asha's Fresh Mart
- Ravi's Corner Store
- Meera's Daily Needs
- Shared product catalogue entries with varied shop prices and inventory

The seed script creates approved demo shop-owner accounts. The configured demo password in the script is:

```text
NearBuyDemo!2026
```

Demo owner emails:

- `asha.owner@nearbuy.test`
- `ravi.owner@nearbuy.test`
- `meera.owner@nearbuy.test`

Do not use this seed script against production without reviewing its guarded database checks.

## Available Scripts

### Backend

```bash
npm start                 # Start the API server
npm run seed:test-data    # Seed demo shops and inventory
npm test                  # Run Node.js tests
```

### Frontend

```bash
npm run dev               # Start Vite development server
npm run build             # Create a production build
npm run preview           # Preview the production build
npm test                  # Run Node.js tests
```

## Testing

Backend tests cover product identity matching and cross-shop offer results.

Frontend tests cover normalization and grouping of product identities.

Run targeted suites from each application directory:

```bash
cd Backend && npm test
cd ../Frontend && npm test
```

For a production-ready release, extend tests to cover authentication, cart quantities, order state transitions, payment state, role authorization, and Socket.IO ownership rules.

## Deployment

### Frontend

Build the frontend and deploy it to a static host such as Vercel:

```bash
cd Frontend
npm install
npm run build
```

Set:

```env
VITE_API_BASE_URL=https://api.example.com
VITE_SOCKET_URL=https://api.example.com
VITE_BACKEND_URL=https://api.example.com
```

Configure `vercel.json` and rewrite rules only if needed by the target host.

### Backend

Deploy `Backend` as a Node.js service with:

- `MONGODB_URI` pointing to the deployed database
- `JWT_SECRET` set to a strong secret
- `FRONTEND_URL` set to the exact deployed frontend origin
- `NODE_ENV=production`
- `GOOGLE_MAP_API` set if route features are enabled
- HTTPS for secure cookies and Socket.IO

The backend must remain reachable at the same origin or URL used by `VITE_API_BASE_URL` and `VITE_SOCKET_URL`.

## Current Limitations

- Customer profile editing is not fully exposed as a backend-supported workflow.
- Saved customer location stores coordinates, not address text.
- Search is currently browser-side for loaded shop and product lists.
- The active frontend customer scope does not include a full captain or administrator interface, although those APIs exist in the backend.
- Ratings, discounts, delivery estimates, and expiry data are not represented by the current models.
- Address data must be entered again at checkout unless retained by frontend convenience storage.
- Google Maps capabilities depend on an API key and enabled provider billing.
- Production deployment requires careful cookie, CORS, and proxy configuration for cross-domain hosting.
