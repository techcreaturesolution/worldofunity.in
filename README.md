# worldofunity.in

World of Unity e-commerce platform: an online store with **Razorpay** and **Cash on Delivery**, **Shiprocket** courier management, and **offline store billing (POS)** that shares stock with the website. Staff get role-based access (Product Manager, Order Manager, Store Manager, Cashier or custom roles).

MongoDB · Express 5 · React 19 · Node · TypeScript · Tailwind.

| Path | What |
|---|---|
| `server/` | REST API (`/api`), Mongoose models, Razorpay + Shiprocket services, PDF invoices, tests |
| `client/` | One React app: storefront (`/`), customer account (`/account`), admin + POS (`/admin`) |

## Features

**Storefront** — nested categories, brands, products with variants (size/colour SKUs), MRP/price, GST % and HSN, search, filters (category, brand, price, in-stock), sorting, product page with image gallery, stock status, pincode delivery check, reviews and ratings, wishlist, cart, coupons, checkout with saved addresses, order tracking with courier AWB, GST invoice PDF, cancel before dispatch, return request within the return window, password reset, policy pages.

**Payments** — Razorpay Checkout (order created server-side, signature verified, payment fetched, webhook for `payment.captured`/`payment.failed`, automatic refunds on cancellation/returns). Cash on Delivery with on/off switch, extra charge, min/max order value and per-product "prepaid only". Stock is held while a Razorpay payment is pending; unpaid orders are cancelled after `PAYMENT_HOLD_MINUTES` and stock is released. A payment that arrives after expiry is refunded automatically.

**Courier (Shiprocket)** — serviceability and rates per order, create Shiprocket order + shipment, assign AWB (pick a courier), schedule pickup, shipping label, tracking refresh, tracking webhook that moves orders to shipped / out for delivery / delivered (COD marked paid on delivery) and RTO to return-requested, cancel shipment when an order is cancelled.

**Offline stores** — any number of stores and warehouses, each with its own stock. One location ships online orders. POS billing: barcode/SKU scan or name search, quantity, flat discount or coupon, customer mobile/GSTIN, split payment (cash/UPI/card) with change, 80 mm printable receipt and A4 GST invoice, returns with refund, day-end summary with expected cash in drawer. Stock transfers (dispatch → receive), stock in/out/count adjustments, low-stock alerts, stock ledger, stock value at cost.

**Admin** — dashboard (online vs store sales, to-ship, returns, low stock, top products), online orders with status flow, cancellations, returns, partial refunds, notes and timeline; customers; coupons (percent / flat / free shipping, min order, caps, date window, usage limits, first-order only, category scope, online and/or POS); review moderation; products (variants, images upload, CSV import/export, SEO, package size, store-only items); categories and brands; reports (sales by day/month and channel, payment method, category, location, HSN-wise GST summary, CSV exports); store settings (GST, home state for CGST+SGST vs IGST, invoice prefix, shipping charges, COD rules, banners, policies); audit log of every staff action.

**Staff and roles** — the owner adds staff users and assigns a role. Built-in roles: Administrator, Product Manager, Order Manager, Store Manager, Cashier; custom roles can pick any of the 13 permissions. Staff can be limited to specific stores (POS and stock actions are checked server-side).

## Run locally

Needs Node 20+ and MongoDB on `127.0.0.1:27017`.

```bash
npm run install:all
cp server/.env.example server/.env
npm run seed          # wipes the dev DB and loads demo data
npm run dev:server    # API on :5000
npm run dev:client    # web on :5173 (proxies /api and /uploads)
```

Demo logins (password `Demo@1234`):

| Who | Login |
|---|---|
| Owner (all access) | admin@worldofunity.in |
| Product Manager | products@worldofunity.in |
| Order Manager | orders@worldofunity.in |
| Store Manager (CG Road Store) | store@worldofunity.in |
| Cashier (CG Road Store) | cashier@worldofunity.in |
| Customer | customer@worldofunity.in |

Coupons in the demo: `WELCOME10`, `FLAT100`, `FREESHIP`.

Without Razorpay/Shiprocket keys the app runs in **demo mode** (never in production): online payment is simulated with a confirm dialog, shipments get `DEMO…` AWBs and the order page has buttons to simulate courier scans.

## Going live

1. Set `NODE_ENV=production`, a long random `JWT_SECRET`, `MONGO_URI`, `PUBLIC_URL`, `CLIENT_ORIGIN`.
2. **Razorpay**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`. Add a webhook to `https://<domain>/api/webhooks/razorpay` for `payment.captured` and `payment.failed`, and set `RAZORPAY_WEBHOOK_SECRET`.
3. **Shiprocket**: create an API user (Settings → API) and set `SHIPROCKET_EMAIL` / `SHIPROCKET_PASSWORD`. In Admin → Stores & warehouses, set the warehouse's *Shiprocket pickup location name* exactly as in Shiprocket. Add a tracking webhook to `https://<domain>/api/webhooks/courier` with a token and set the same value in `SHIPROCKET_WEBHOOK_TOKEN` (sent as `x-api-key`).
4. **Email** (order confirmations, shipping updates, password reset): `SMTP_*`. Without it, emails are logged.
5. Create the owner account: `ADMIN_EMAIL=… ADMIN_PASSWORD=… npm --prefix server run create:admin` (or `create:admin:dist` in the Docker image), then sign in and add stores, categories, products and staff.

### Docker

```bash
JWT_SECRET=$(openssl rand -hex 32) docker compose up --build   # http://localhost:5000
docker compose exec app sh -c 'ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=ChangeMe123 npm run create:admin:dist'
```

Uploaded images are stored in the `uploads` volume.

## Checks

```bash
npm run lint
npm run build
npm test      # API tests need MongoDB; set MONGO_URI_TEST to use a separate DB
```
