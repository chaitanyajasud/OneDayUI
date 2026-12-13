# RetailShop API

Express API for the existing React storefront. The backend runs independently on port 5001 by default and binds to `0.0.0.0` for VS Code port forwarding.

## Local setup

1. Install backend dependencies from the workspace root with `npm install --prefix backend`.
2. Copy `backend/.env.example` to `backend/.env` and set SQL Server connection details, `CORS_ORIGINS`, and Razorpay test credentials (`RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`). Use test credentials for local development.
3. Select the target database in SQL Server Management Studio and run `backend/sql/create-all.sql` in SQLCMD mode, or run it with `sqlcmd` from the `backend/sql` directory.
4. Start the API with `npm --prefix backend run dev`.
5. Set the frontend's `VITE_API_BASE_URL` to `http://localhost:5001/api` for local development. For forwarded ports, use the forwarded API origin and keep the path `/api`.

The API does not apply schema scripts automatically. The scripts create missing tables and indexes, add the order idempotency fields where needed, and avoid replacing existing tables. `create-all.sql` auto-selects the sole existing `dbo.User` or `dbo.One_User`; if both exist, edit its `:setvar UserTable "auto"` line to `User` or `One_User`. Keep the runtime `DB_USER_TABLE` value aligned with that choice. Review the scripts against the target database before running them.

## Health endpoints

- `GET /api/health`: API process status; does not require SQL Server.
- `GET /api/health/database`: runs `SELECT 1` against the configured SQL Server and returns `503` when the database is unavailable.

Responses use `{ "success": true, "message": "...", "data": {} }` on success and `{ "success": false, "message": "...", "errors": [] }` on failure. Internal errors do not return stack traces or connection details.

## Authentication and users

- `POST /api/User/login` accepts `LoginName`, `Password`, and optional `Role`; `User` is accepted as the legacy name for `Customer`.
- `POST /api/users/register` creates a customer account. If `LoginName` is omitted, the part of the email before `@` is used.
- `GET /api/User/profile` returns the authenticated user's profile.
- `GET /api/users?page=1&pageSize=25&search=` lists users for admins.
- `POST /api/users` creates an admin-managed user.
- `GET /api/users/:id` is limited to the user or an admin.
- `PUT /api/users/:id` updates a user for admins.
- `DELETE /api/users/:id` deactivates the account; it does not delete history.

Login example:

```json
{
	"LoginName": "customer.one",
	"Password": "replace-with-user-password",
	"Role": "User"
}
```

Passwords are stored as bcrypt hashes. The supplied model's role values are `Admin=0`, `CSR=1`, and `Customer=2`; customer self-registration always assigns `Customer`. Status `1` is treated as active and `0` as deactivated. The existing schema does not define further status meanings.

## Environment

`HOST`, `PORT`, and comma-separated `CORS_ORIGINS` configure network access. SQL settings use `DB_SERVER`, `DB_NAME`, `DB_DRIVER`, `DB_TRUSTED_CONNECTION`, `DB_USER`, `DB_PASSWORD`, `DB_ENCRYPT`, and `DB_TRUST_SERVER_CERTIFICATE`. Windows integrated authentication uses the `msnodesqlv8` adapter and `Trusted_Connection=Yes`; the default driver is ODBC Driver 17 for SQL Server. Never commit `backend/.env` or database credentials.

The API foundation and Phase 2 authentication/user-management routes are implemented. Catalog, inventory, order/payment workflows, ledgers, reporting, and their frontend workflows remain subsequent phases.

## Catalog and inventory

- `GET /api/products?search=&categoryId=&minPrice=&maxPrice=&page=1&pageSize=50` lists products with category, quantity, and images; `GET /api/products/:id` reads one product.
- Admins create products with `POST /api/products` or legacy `POST /api/products/Create`, update with `PUT /api/products/:id`, and delete with `DELETE /api/products/:id`. Product creation and initial stock are one transaction. Products referenced by order history cannot be deleted.
- `GET /api/categories` and `GET /api/categories/:id` read categories. Admin-only `POST`, `PUT`, and `DELETE /api/categories/:id` manage them. Legacy `/api/products/Category` routes remain supported. Referenced categories cannot be deleted.
- Admin-only `GET /api/inventory`, `GET /api/inventory/:productId`, and `PUT /api/inventory/:productId` support inventory reads and updates. Update body accepts either `{ "quantity": 20 }` or `{ "delta": -2 }`; database updates prevent negative stock.
- `GET /api/product-images/product/:productId` lists product images. Admins upload `POST /api/product-images` using multipart `ProductId`, `Image`, `IsPrimary`, and `DisplayOrder`; `PUT /api/product-images/:id` updates metadata or replaces the file; `DELETE` removes an image and promotes the next one. JPEG, PNG, and WebP signatures are checked; maximum size is 10 MB.

## Orders and payments

- `POST /api/orders` requires a bearer token and `Idempotency-Key`. Body: `{ "items": [{ "productId": 12, "quantity": 2 }] }`. Customer IDs, prices, totals, and stock are calculated/verified by the server, and order/items/stock update in one transaction.
- `GET /api/orders` returns all orders to admins and only the authenticated customer's orders to customers. `GET /api/orders/:id` enforces the same ownership rule.
- Admins may create credit sales by sending `creditSale: true`; customers cannot. A credit sale writes a customer debit ledger entry.
- `POST /api/orders/:id/payments` requires its own `Idempotency-Key` and accepts `{ "amount": 12.50, "paymentMethod": "Cash" }`, `Online`, or `UPI`. Cash payments stay Pending until an admin confirms receipt. Online opens Razorpay's enabled payment methods; UPI opens a UPI-only Razorpay checkout. The API returns its public key/order details; provider secrets remain server-side.
- `POST /api/payments/:paymentId/razorpay/verify` requires authentication and the Razorpay checkout response. The server verifies the order/payment signature, fetches the payment directly from Razorpay, checks captured status, amount, and INR currency, then records the successful payment and ledger entry.
- `POST /api/payments/razorpay/webhook` accepts Razorpay's `payment.captured` event, verifies `X-Razorpay-Signature` over the exact raw request body, rechecks payment details with Razorpay, and safely processes duplicate notifications.
- Admin-only `PATCH /api/payments/:paymentId/confirm` confirms cash received. `POST /api/payments/:paymentId/refund` refunds a successful payment and writes ledger reversals.
- `POST /api/payments/callback` retains the generic signed callback flow for compatible integrations. It requires an HMAC-SHA256 signature over the exact raw JSON body in `X-Payment-Signature: sha256=<hex>`, using local `PAYMENT_CALLBACK_SECRET`. Body: `{ "paymentId": "<guid>", "status": "Successful", "amount": 12.50, "referenceNumber": "provider-reference" }`.

The SQL schema adds `ShippingAmount` to orders and nullable `GatewayOrderId` to payments; rerun `backend/sql/create-all.sql` in SQLCMD mode after updating the code so existing databases receive those columns. Existing orders receive zero shipping. New orders add ₹4.95 delivery below ₹45, calculated on the server and included in the payable total. Order and payment idempotency keys are unique in SQL Server and bound to SHA-256 request fingerprints. Reusing a key with a different payload returns `409`.

### Razorpay deployment

- `RAZORPAY_MODE` is `test` or `live` and must match the key prefix (`rzp_test_` or `rzp_live_`). Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` only in the backend deployment's secret store/environment; never put secrets in Vite variables, source control, or browser code.
- For production, configure Razorpay's webhook URL as `https://<your-api-host>/api/payments/razorpay/webhook`, subscribe to `payment.captured`, and place that endpoint's webhook secret in `RAZORPAY_WEBHOOK_SECRET`. Use HTTPS, enable automatic payment capture in the Razorpay account, and enable UPI for the account in the Razorpay dashboard. Razorpay may require account activation/approval for UPI.
- Run test mode end-to-end before switching the deployed API to `RAZORPAY_MODE=live` with live credentials and a live webhook secret. Keep live and test credentials/webhook secrets separate. Live payments incur Razorpay fees; confirm settlement, refund, tax, and operational procedures with the merchant account before launch.
- Webhook delivery complements checkout verification; it is not a substitute for provider-side capture. Unmatched webhook events are acknowledged without changing local payments.

## Ledgers and reports

- `GET /api/customers/balance` reads the authenticated customer's balance; `GET /api/customers/:id/balance` is limited to that customer or an admin.
- `GET /api/transactions/customer` returns the authenticated customer's history; `GET /api/transactions/customer/:id` allows self/admin access; `GET /api/transactions` is admin-only.
- Transaction filters: `startDate`, `endDate`, `customerId` (admin), `paymentMethod`, `paymentStatus`, `transactionType`, `page`, and `pageSize`.
- Admin-only `POST /api/customers/:id/adjustments` records a debit/credit adjustment. `POST /api/transactions/shop-ledger` records expense/adjustment entries.
- `GET /api/dashboard/summary?startDate=&endDate=` returns SQL-aggregated sales, net cash/online collections, credit given/collected, outstanding credit, and refunds.

Enum values: payment methods Cash `1`, Online `2`; payment statuses Pending `1`, Successful `2`, Failed `3`, Refunded `4`; customer ledger CreditSale `1`, PaymentReceived `2`, Refund `3`, Adjustment `4`; shop ledger CashInflow `1`, OnlineInflow `2`, Refund `3`, Expense `4`, Adjustment `5`; direction Inflow `1`, Outflow `2`.

## Initial admin

For a new user table with no existing administrator, set `BOOTSTRAP_ADMIN_*` in the local backend environment and run `npm --prefix backend run seed:admin` once. The script hashes the password and refuses if an active admin already exists. Remove the bootstrap password from the environment after success. This is not a runtime seed.

## Postman

Import `backend/postman/MedShop.postman_collection.json`. Set `baseUrl` to the API origin plus `/api`, run login, and set `token` to the returned JWT. The collection covers health, auth, catalog, stock, orders, payments, balances, transactions, and dashboard. Generate the callback HMAC from the exact raw request body; do not put production secrets in the collection.

The API and frontend workflows are implemented against the supplied entity definitions and transaction DDL. SQL scripts are not executed automatically; review them against a non-production SQL Server database before deployment. An actual SQL Server connection is required to exercise database-backed integration flows.