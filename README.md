# RetailShop / MedShop

React storefront and administration UI with a separate Express/SQL Server API.

## Run locally

1. Install frontend dependencies with `npm install`.
2. Install backend dependencies with `npm install --prefix backend`.
3. Copy `backend/.env.example` to `backend/.env`, set SQL Server connection details, `DB_USER_TABLE`, `JWT_SECRET`, and `CORS_ORIGINS`.
4. Review the SQL resources, choose the correct user table, then run `backend/sql/create-all.sql` in SQLCMD mode against the intended database. These scripts do not create a database or run automatically.
5. If the selected database has no active admin, configure `BOOTSTRAP_ADMIN_*` locally and run `npm --prefix backend run seed:admin` once; remove the bootstrap password afterward.
6. Start both the API and storefront together with `npm run dev` from the project root. Press Ctrl+C to stop both services.

The API listens on `0.0.0.0:5001`; Vite listens on `0.0.0.0:5173` and proxies `/api` and `/uploads` to the backend. `VITE_API_PROXY_TARGET` can override the proxy target, and `VITE_API_BASE_URL` can override the browser API base. Both are in `.env.example`. For VS Code port forwarding, forward ports 5173 and 5001; use the actual forwarded origins in these environment settings and in backend `CORS_ORIGINS` when the browser calls the API directly. To run either service on its own during development, use `npm run dev:web` or `npm run dev:api`.

## Features

- Customer registration, JWT login, profile and balance.
- Product/category/image CRUD and protected inventory updates.
- Admin category images are stored at `backend/uploads/categories/<categoryId>/<CategoryName>.<ext>` and displayed in both the storefront and admin category lists.
- Customer order creation, server-priced items, concurrency-safe stock deduction, and idempotency.
- Cash payments, Razorpay checkout in test or live mode with server-side signature/capture verification and signed webhooks, a UPI-only option, admin cash confirmation, and refunds.
- Customer/shop ledgers, transaction history, filters, and SQL-aggregated dashboard metrics.
- Admin user management with role authorization and soft deactivation.

Frontend admin route visibility is not security; the API enforces roles and record ownership. Razorpay keys and webhook secrets belong only in the backend's environment/secret store; follow [backend/README.md](backend/README.md) to configure and test live payments before launch. Existing stored product amounts are treated as INR without automatic conversion; new orders include the configured ₹4.95 delivery fee below ₹45 and persist it separately. The Postman collection is [backend/postman/MedShop.postman_collection.json](backend/postman/MedShop.postman_collection.json).

The interface supports Marathi and English, with separate locale bundles per store: `src/10_locales/` is the grocery demo and `src/11_locales/` is the medical shop demo. Set `VITE_STORE_ID=10` or `VITE_STORE_ID=11` in `.env` to select the store (restart Vite after changing it). The frontend reads the selected store's JSON files, and `npm run validate:locales` checks locale parity and static translation keys across both stores. In development, an authenticated admin can use the content editor to update existing JSON keys for the selected store. Production builds do not expose the editor or the JSON write endpoint.
