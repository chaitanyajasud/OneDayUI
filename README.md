# RetailShop

A responsive React storefront and store administration application built with Vite, React Router, and Lucide icons.

## Run locally

- `npm install`
- `npm run dev`
- `npm run build` for a production bundle

## Routes

- Storefront: `/`, `/shop`, `/categories`, `/cart`, `/checkout`, `/orders`, `/account`
- Admin: `/admin/dashboard`, `/admin/categories`, `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit`, `/admin/categories/new`, `/admin/products/:id/images`, `/admin/users`, `/admin/users/:id`, `/admin/users/new`, `/admin/settings`

The storefront catalog and admin product/user lists use the configured API. The dashboard metrics and order history remain sample content because no matching API endpoints were specified. `src/services/apiClient.js` provides the shared fetch client entry point.

The interface supports Marathi and English. Marathi is the initial language; the language selector is in the admin profile menu. The selection is saved in browser storage. Translation resources are `src/locales/mr.json` and `src/locales/en.json`.

## API configuration

Copy `.env.example` to `.env.local` in the project root and set the API origin/base URL:

```dotenv
VITE_API_BASE_URL=https://localhost:7001/api
```

Restart the Vite server after changing environment variables. The API base and DTO/endpoint mapping are isolated in `src/services/`; screens call `productService.js`, `productImageService.js`, and `userService.js`. JSON requests use bearer JWTs saved after login; image uploads use multipart form data. Configure CORS on the ASP.NET Core API to allow the Vite origin.

The API specification does not include category listing, order history, or dashboard metrics. Category selectors are inferred from products (or accept a category ID when none exist), and order/dashboard demo content is not sent to the API. User registration sends `FirstName`, `LastName`, `Email`, `PhoneNumber`, and `Password`; adjust the DTO mapping in `src/services/userService.js` if the ASP.NET DTO uses different property names.

Admin route visibility in React is not authorization. The ASP.NET Core API must enforce roles on all admin endpoints. Replace the sample data and demo checkout with authenticated API calls before production use.
