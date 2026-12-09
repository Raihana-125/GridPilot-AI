This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.


## GridPilot AI Authentication Integration

The frontend authentication forms use same-origin Next.js API routes. The browser never
receives the backend JWT directly: the login route stores it in an HttpOnly cookie, and
server-side proxy routes attach it as a Bearer token when calling FastAPI.

### Configure the backend URL

1. Copy `.env.example` to `.env.local` inside the `frontend` directory.
2. Set `BACKEND_API_URL` to the FastAPI service root, for example:

   ```env
   BACKEND_API_URL=http://127.0.0.1:8000
   ```

3. Do not add `/api/auth` to the environment value. The proxy appends the endpoint paths.
   A value ending in `/api` is normalized automatically.
4. Restart the Next.js development server after changing `.env.local`.

Never commit `.env.local`, database credentials, or the JWT secret.

### Backend endpoints used

| Frontend action | FastAPI method and path |
| --- | --- |
| Register | `POST /api/auth/register` |
| Login | `POST /api/auth/login` |
| Current user | `GET /api/auth/me` |
| Update profile | `PATCH /api/auth/me` |
| Change password | `POST /api/auth/change-password` |
| Logout | Clears the frontend HttpOnly cookie |

The backend login response is expected to include `access_token` and `user`.
The backend registration response is expected to return the created user object.
After registration, the user signs in separately.

### Run locally

Start the existing FastAPI backend with its valid `.env` and database configuration.
Then, in the frontend directory:

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`. The local frontend proxy will call the FastAPI service
configured by `BACKEND_API_URL`.

### Integration status

The frontend proxy routes are matched to the inspected FastAPI authentication endpoints.
A successful production build does not by itself prove live API or PostgreSQL connectivity.
End-to-end registration, login, and database-write tests require a reachable backend URL
and a working existing PostgreSQL connection.


## Forecasting and Optimization Integration

The Forecasting & Optimization workspace is available at `/optimization`. It uses the authenticated
same-origin API proxy under `/api/projects/{project_id}/algorithm/...`; the browser does not receive
the backend JWT.

The proxy forwards only the algorithm operations implemented by the Backend branch:

| Frontend operation | Backend endpoint |
| --- | --- |
| Generate forecast | `POST /api/projects/{project_id}/forecast` |
| Retrieve saved forecast | `GET /api/projects/{project_id}/forecast/{run_id}` |
| Run optimization | `POST /api/projects/{project_id}/optimize` |
| Run complete pipeline | `POST /api/projects/{project_id}/schedule-runs` |
| List run history | `GET /api/projects/{project_id}/schedule-runs` |
| Read run status | `GET /api/projects/{project_id}/schedule-runs/{run_id}/status` |
| Read allocations | `GET /api/projects/{project_id}/schedule-runs/{run_id}/allocations` |
| Read evaluation | `GET /api/projects/{project_id}/schedule-runs/{run_id}/evaluation` |
| Compare strategies | `GET /api/projects/{project_id}/schedule-runs/{run_id}/comparison` |
| Export optimized schedule | `GET /api/projects/{project_id}/schedule-runs/{run_id}/export/csv` |

Optimization requires a project with an active Site Configuration and saved EV Sessions. Active
Electricity Tariffs are used when available; the backend pipeline supplies its configured default
rates when no active tariff exists. Forecasting uses the Backend's configured historical dataset.
The Random Forest model falls back to its historical hourly baseline when there are not enough
training intervals.

For live API use, set `BACKEND_API_URL` in `frontend/.env.local`, start the FastAPI backend and sign
in through the real authentication flow. Preview-mode authentication bypass is disabled so protected
algorithm and project operations require a valid authenticated session.

A successful frontend lint/build check validates source compilation only. Live database and model
execution must still be tested against the running Backend with a project that has site configuration
and EV session records.
