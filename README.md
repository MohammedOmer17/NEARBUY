# NearBuy

NearBuy is a hyperlocal commerce application where customers discover nearby independent shops, compare shop-specific product offers, and place pickup or delivery orders. Each shop owner manages their own inventory and fulfils orders from that shop; NearBuy does not operate a centralized warehouse.

- Repository: [MohammedOmer17/NEARBUY](https://github.com/MohammedOmer17/NEARBUY)
- Backend API fallback configured in the client: `https://nearbuy-1-2zao.onrender.com` (the repository does not establish a public customer-app URL or verify deployment availability)
- [Backend developer guide](Backend/README.md)
- [Frontend developer guide](Frontend/README.md)

## Product model

Local shops remain the source of truth for their inventory, availability, prices, and fulfilment. Customers discover shops and shop-owned listings near their location, compare matching products across participating shops, then check out with one shop at a time. Orders are fulfilled as pickup or delivery; delivery work can be accepted and progressed by a captain.

The backend also exposes platform administration APIs. The current frontend includes customer, shop-owner, and captain experiences; it does not include an admin interface.

## Capabilities

| Role | Implemented capabilities |
| --- | --- |
| Customer | Account access, location selection, shop and product discovery, cross-shop offers, single-shop cart, pickup/delivery checkout, order history, notifications, and delivery tracking |
| Shop owner | Shop profile and payment details, shop-specific product and stock management, order processing, and sales summaries/statistics/trends/top products |
| Captain | Account and profile management, availability and service areas, delivery dispatch, route steps, location updates, delivery history, and COD collection |
| Admin | Backend APIs for account/shop/captain management, order inspection, dashboard metrics, and order/sales/payment statistics; no admin frontend is currently present |

Supported checkout methods are shop UPI and cash on delivery. The application records payment status and supports customer marking a UPI payment as made followed by shop confirmation; there is no payment-gateway integration.

## Architecture

```mermaid
flowchart LR
  Browser["React application<br/>React Router, contexts, Axios, Socket.IO client"]
  API["Express API<br/>routes, role middleware, controllers, services"]
  DB[("MongoDB<br/>Mongoose models")]
  Geo["Geoapify<br/>geocoding and road routing"]
  Realtime["Socket.IO<br/>authenticated user and order rooms"]

  Browser -->|"HTTP API requests"| API
  API --> DB
  API -->|"map and address requests"| Geo
  Browser <-->|"authenticated real-time events"| Realtime
  Realtime --- API
```

The frontend calls backend routes directly in production. In local development, Vite proxies `/api/*` to the backend and removes the `/api` prefix; Socket.IO connects to the backend separately. Backend API paths themselves do not have a common `/api` prefix. See the [backend route reference](Backend/README.md#api-reference).

## Technology

| Area | Technologies |
| --- | --- |
| Client | React 19, React Router 7, Vite 8, Tailwind CSS 4 |
| Client integrations | Axios, Socket.IO client, MapLibre GL JS, Lucide React |
| Server | Node.js, Express 5, Socket.IO |
| Persistence and authentication | MongoDB, Mongoose, JWT, HTTP-only cookies, bcrypt |
| Location services | Geoapify geocoding/routing; MapLibre for map rendering |
| Tests | Node.js test runner |

## Repository layout

```text
.
├── README.md
├── Backend/
│   ├── Controllers/       # HTTP request handlers
│   ├── Middlewares/       # Authentication and role checks
│   ├── config/            # Shop discovery configuration
│   ├── db/                # MongoDB connection
│   ├── models/            # Mongoose schemas
│   ├── routes/            # API route declarations
│   ├── scripts/           # Catalogue and development data scripts
│   ├── services/          # Reusable business and integration logic
│   ├── tests/
│   ├── app.js
│   └── server.js
└── Frontend/
    ├── public/
    ├── src/
    │   ├── components/
    │   ├── config/
    │   ├── context/
    │   ├── features/      # Customer, shop-owner, captain and auth screens
    │   ├── hooks/
    │   ├── layouts/
    │   ├── routes/
    │   ├── services/
    │   └── utils/
    ├── netlify.toml
    └── vercel.json
```

## Local development

Use Node.js 20.19+ or 22.12+, npm, and a development MongoDB instance. Backend startup requires a MongoDB URI; authenticated API operations require a JWT signing secret. Geoapify is needed for geocoding and road-routing features.

1. Create `Backend/.env` with local values:

   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/nearbuy
   JWT_SECRET=replace_with_a_long_random_secret
   PORT=3000
   NODE_ENV=development
   FRONTEND_URL=http://localhost:5173
   GEOAPIFY_API_KEY=replace_with_your_geoapify_key
   ```

2. Install and start the API:

   ```bash
   cd Backend
   npm install
   npm start
   ```

   The API listens on `http://localhost:3000` by default.

3. In a separate terminal, install and start the client:

   ```bash
   cd Frontend
   npm install
   npm run dev
   ```

   Open `http://localhost:5173`. Vite targets `http://localhost:3000` unless `BACKEND_URL` is set in the frontend process environment.

4. To populate synthetic local shop data, run `npm run seed:kirana` from `Backend`. The script requires a development MongoDB URI and refuses to run when `NODE_ENV=production`. Review the seeding guide and target database before running any seed or reset command.

Optional client settings are documented in the [frontend guide](Frontend/README.md#environment-configuration). Backend variables, routes, seed scripts, and tests are covered in the [backend guide](Backend/README.md).

## Tests and builds

```bash
# Backend tests
cd Backend
npm test

# Frontend tests and production build
cd ../Frontend
npm test
npm run build
```

The backend `test` script runs its listed Node.js test files sequentially. The frontend test script uses `node --test`.

## Deployment

The frontend repository includes static-host configuration for Netlify (`Frontend/netlify.toml`) and Vercel (`Frontend/vercel.json`); the Vercel rewrite supports client-side routes. Build the client with `npm run build` in `Frontend` and deploy the generated `dist/` directory.

The backend is a Node.js process started with `npm start` in `Backend`. Configure its database, JWT secret, production mode, and allowed Socket.IO frontend origin in the deployment environment. Set the client’s `VITE_API_BASE_URL` and `VITE_SOCKET_URL` to the deployed backend origin when the built-in fallback is not the intended API. Use HTTPS and configure credentials/origins consistently for cookie-backed requests and sockets.

The repository does not contain a backend deployment manifest or a verified public frontend URL. The client’s built-in API fallback is a configured Render hostname, not a guarantee that a live deployment is currently available.

## Scope and future work

Implemented shop sales reporting should not be confused with a full financial suite. Profit calculations, expense tracking, tax/GST processing, forecasting, payment-gateway settlement, and an admin frontend are not established as implemented in the current repository and remain future work.

For detailed setup and implementation references, continue with the [backend README](Backend/README.md) or [frontend README](Frontend/README.md).
