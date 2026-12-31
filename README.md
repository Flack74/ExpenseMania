# ExpenseMania

A personal expense tracker for the web, built with React, TypeScript, Vite, Go/Fiber and MongoDB. The responsive interface is designed for phones, tablets and desktops, in light and dark themes.

## What it tracks

- Monthly spending, income, net savings, and overall or category budgets.
- Expense and income records, optional merchants, categories, payment methods, notes and tags. Merchant suggestions use only the signed-in user's recorded expenses.
- Refunds and reimbursements reduce expense totals; transfers between owned accounts are excluded from spending and income. Reports select one currency rather than adding unlike currencies.
- Upcoming recurring bills and paid occurrences. Marking a bill paid does not create a financial entry; users may link an existing expense.
- Monthly/yearly reports and merchant spending breakdowns, CSV expense export and reviewed CSV import with duplicate warnings.
- Registration with editable currency and timezone, sign-in, password reset, profile avatar URL, and account deletion with password confirmation.

Receipt OCR is deliberately disabled by default. Experimental mobile-only parsing uses local Tesseract; tests demonstrated unsafe currency recognition, so it must not be treated as reliable or automatically save transactions. Atomic split purchases and exact minor-unit storage are future work; stored legacy amounts remain unchanged.

## Local development

In expensemania-backend, copy .env.example to .env, set MONGODB_URI to a development MongoDB (not production), then run go run ./cmd/api. In another terminal, enter expensemania-frontend and run npm ci followed by npm run dev.

The frontend development server uses http://localhost:8080/api/v1 unless VITE_API_URL is specified. A production build always uses the same origin; VITE_API_URL is a development-only override. npm run build compiles the frontend; npm test runs component and parser tests, and go test ./... runs the backend suite. MongoDB replica-set transactions are required for atomic account deletion (standalone MongoDB cannot safely perform that operation).

## Deployment on Render

The root Dockerfile builds both the React frontend and the Go API as one web service, with same-origin sessions and immutable cache headers for hashed client assets. Use the repository branch containing this version, Docker runtime, a free plan for a personal trial, and health path /api/v1/health. The existing backend-only Dockerfile remains available for separate deployment. For a real public production service evaluate uptime and resource requirements; free Render web services can sleep and have limited hours.

Set secrets directly in the Render Environment tab; never commit them:

| Setting | Value |
| --- | --- |
| APP_ENV | production |
| MONGODB_URI | Existing ExpenseMania Atlas connection string, or a dedicated new database |
| MONGODB_DB | Existing ExpenseMania database name (default expensemania) |
| JWT_ACCESS_SECRET | Random unique 32+ byte secret |
| JWT_REFRESH_SECRET | Different random unique 32+ byte secret |
| COOKIE_SECURE | true |
| FRONTEND_URL | Exact service HTTPS origin (defaults to Render's RENDER_EXTERNAL_URL) |
| BREVO_API_KEY | Dedicated Brevo transactional email API key |
| MAIL_FROM | Verified sender address for password-reset messages |

Render free services block SMTP ports 25, 465 and 587; HTTPS Brevo delivery is supported. SMTP remains available where permitted (SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM). Configure MongoDB network access using Render's published outbound IP ranges. Use a dedicated least-privilege database user; do not use unrelated projects' credentials. Validate a test account and reset-email delivery before announcing public availability. Account deletion requires a MongoDB replica set and single application replica for the in-process account guard.

## Frontend on Vercel (optional)

The existing expense-mania Vercel project can build the expensemania-frontend directory. The Vercel configuration proxies /api/* to the Render ExpenseMania web service before the SPA fallback. The API remains same-origin from the browser's perspective, so secure host-only cookies can stay SameSite=Lax and no third-party-cookie setting is necessary. Do not reuse an old production VITE_API_URL; production deliberately ignores it. Set FRONTEND_URL to the canonical Vercel HTTPS URL and CORS_ALLOWED_ORIGINS to the exact Render and authorized Vercel preview origins when both frontends should work. Never put the MongoDB URI or JWT secrets into frontend environment variables.

No financial data migration is necessary for existing records; missing transaction classification defaults to original income or expense. Currency/timezone choices apply to reporting, not automatic foreign exchange conversion.
