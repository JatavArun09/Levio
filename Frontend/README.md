# Levio web app

Use Node.js 24 and npm. Start the [ASP.NET Core API](../Backend/README.md)
with the HTTPS launch profile after applying the database migrations.
Vite proxies requests under /api to https://localhost:7017.

From the Frontend directory run the following commands.

```sh
npm ci
npm run dev
```

Open http://localhost:5173 and sign in with a local test account.
Production hosting needs an HTTPS origin, an /api reverse proxy and a
fallback to index.html for client-side routes.

## Configure leave

1. In Leave Types, HR can add a type, set day counting, half days, duration
   and notice, or deactivate a type without losing its history.
2. In Balances, assign days for the employee and leave year. Use the annual
   default or enter a specific allocation. Policy edits preserve existing grants.
3. In Approval Rules, select manager or HR review for a duration range.
   Set the department manager in Organization and arrange temporary cover in
   Delegates. HR handles requests that require HR review.
4. Submit a request from the dashboard. Check the dates, charge and balance
   before confirming. Drafts reserve no days. The API enforces policy at submission.

## Verification

Run `npm test` for request handling and calendar tests, `npm run lint` for
ESLint and `npm run build` for TypeScript and the production bundle.
Test employee, manager and HR accounts separately against the migrated API.
