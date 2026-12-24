# NearBuy Frontend

The frontend is a React single-page application for customers, shop owners, and delivery captains. Each participating shop manages its own products and stock; customers browse local shops and place a pickup or delivery order with one shop at a time.

There is no admin frontend in this repository. Platform administration is exposed through backend APIs only.

## Stack

- React 19 and React Router 7
- Vite 8 and Tailwind CSS 4
- Axios for HTTP requests
- Socket.IO client for order/delivery events
- MapLibre GL JS for map rendering
- Lucide React and Plus Jakarta Sans

## Structure

```text
src/
├── components/     # Shared UI and domain components
├── config/         # Route paths and environment-derived URLs
├── context/        # Customer, owner, captain, cart, location, notifications, toast
├── features/
│   ├── auth/
│   ├── customer/   # Discovery, shop, product, cart, checkout, orders, profile
│   ├── shopOwner/  # Dashboard, orders, products, sales, profile
│   └── captain/    # Delivery queue, delivery details, history, earnings, profile
├── hooks/          # Async and pickup-sharing hooks
├── layouts/        # Role-specific navigation shells and page layouts
├── routes/         # Route definitions and guest/protected guards
├── services/       # API client, API functions, normalizers, Socket.IO client
└── utils/          # Formatting, geolocation, order metadata and categories
```

## Local development

Use Node.js 20.19+ or 22.12+ and npm. Start the backend and configure its database first; see the [backend setup guide](../Backend/README.md#local-setup).

```bash
cd Frontend
npm install
npm run dev
```

Vite serves the client at `http://localhost:5173`. It proxies `/api/*` to `http://localhost:3000` by default and strips `/api` before forwarding, matching the backend’s unprefixed routes. Set `BACKEND_URL` in the Vite process environment when the API is elsewhere. The client’s Socket.IO connection is configured separately.

No `.env.example` is present. The variables used by the client are listed below.

## Environment configuration

| Variable | Purpose |
| --- | --- |
| `BACKEND_URL` | Vite development proxy target; defaults to `http://localhost:3000` |
| `VITE_API_BASE_URL` | Client API origin/path; defaults to `/api` in development and the configured Render backend origin in production |
| `VITE_SOCKET_URL` | Optional Socket.IO origin; in local development the client defaults to `http://localhost:3000`, and in production to the configured backend origin |

Vite exposes only `VITE_` variables to browser code. Do not put private API credentials or server secrets in frontend environment variables. The map renderer is MapLibre; geocoding and route requests are made through the backend, which requires `GEOAPIFY_API_KEY`.

## Routing and access

`src/routes/AppRouter.jsx` defines routes and lazy-loads feature screens. Guest and protected route components gate customer, owner, and captain areas based on their respective auth contexts. These client guards improve navigation but do not replace backend authorization.

| Area | Representative routes |
| --- | --- |
| Customer | `/login`, `/register`, `/customer/home`, `/customer/shops/:shopId`, `/customer/products/:productId`, `/customer/cart`, `/customer/checkout`, `/customer/orders`, `/customer/orders/:orderId`, `/customer/notifications`, `/customer/profile` |
| Shop owner | `/owner/login`, `/owner/register`, `/owner/dashboard`, `/owner/orders`, `/owner/products`, `/owner/sales`, `/owner/profile` |
| Captain | `/captain/login`, `/captain/register`, `/captain/home`, `/captain/deliveries/:orderId`, `/captain/history`, `/captain/earnings`, `/captain/profile` |

The owner screens use `/owner/...` paths even though the corresponding API prefix is `/shop-owner`.

## API and state

`src/services/api.js` groups calls by domain. `apiClient.js` configures Axios with credentials, role-aware auth headers, timeout handling, and unauthorized-session events. `normalizers.js` adapts API response shapes for the views.

React Context provides session and shared client state:

- `AuthContext`, `OwnerAuthContext`, and `CaptainAuthContext` maintain the three frontend sessions.
- `CartContext` loads the customer’s server-side single-shop cart and confirms before replacing its shop.
- `LocationContext` combines browser geolocation, saved customer location, local convenience storage, and backend geocoding.
- `NotificationContext` refreshes unread counts in response to socket events and on an interval.
- `ToastContext` and an application error boundary handle user-facing feedback.

The current client stores returned JWTs in `localStorage` and sends them in request headers; backend cookies are also enabled. A client-side session or route guard is not an authorization boundary.

## Real-time updates

`src/services/socket.js` maintains shared role-specific Socket.IO connections. The client listens for order and delivery updates including `order_status_updated`, `new_order`, `new_delivery_available`, `delivery_claimed`, and `captain_location_updated`.

Delivery tracking joins an order room and receives captain location updates. The backend validates that the connected customer, shop owner, or assigned captain is authorized for the delivery before joining. The notification context also listens for a `notification` event, but the backend does not currently emit it; unread counts refresh by polling and supported order events. The UI includes pickup-sharing emits, but matching pickup-sharing handlers are not implemented in the backend; see the [backend Socket.IO notes](../Backend/README.md#socketio).

## Location and maps

The client uses the browser Geolocation API and displays routes/maps with MapLibre GL JS. It calls backend `/maps` endpoints for address search, reverse geocoding, and delivery-route data. The backend uses Geoapify for geocoding and road routes; shop discovery and assessment also use server-side location and stock rules. A Geoapify key is required for provider-backed address and route operations.

## Build, tests, and deployment

```bash
npm test
npm run build
npm run preview
```

The scripts run Node’s test runner, create the production bundle in `dist/`, and serve that bundle locally for preview, respectively.

`netlify.toml` configures a build using `npm run build`, publishes `dist/`, and falls back to `index.html` for SPA routes. `vercel.json` configures an SPA rewrite. Set `VITE_API_BASE_URL` and `VITE_SOCKET_URL` to the deployed backend origin when the default is not the intended service. The repository does not specify or verify a public frontend deployment URL.

For backend endpoint methods, authorization, environment variables, and deployment requirements, see the [backend README](../Backend/README.md).

## Current scope

Shop-owner reporting pages consume implemented sales summary, statistics, trends, and top-product endpoints. Profit calculations, expense tracking, GST/tax handling, financial forecasting, and payment-gateway processing are not represented as implemented frontend features.
