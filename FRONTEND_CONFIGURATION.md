# Accounting portal backend configuration

The portal talks to two different backends:

- `ACCOUNTING_API_URL` is the centralized accounting Laravel API.
- `BAKINGSTORE_API_URL` is the Baking Store operations API used for source data such as refundable customer orders.

The active browser configuration is `public/config.js`. It is intentionally ignored by Git so each machine or deployment can keep its own values without rebuilding the frontend.

## Local setup

Copy `public/config.local.example.js` to `public/config.js`:

```js
window.__APP_CONFIG__ = {
  ACCOUNTING_API_URL: '/api',
  BAKINGSTORE_API_URL: 'http://localhost:8000/api',
  ENVIRONMENT_NAME: 'Local',
};
```

During `npm run dev`, `/api` is proxied to `VITE_API_PROXY_TARGET`. The default in `.env.example` is `http://localhost/accounting/public`.

## Production setup

Copy `public/config.production.example.js` to `public/config.js`, then replace the Accounting API placeholder with the real hosted URL. The same built `dist` files can be deployed to every environment; only `config.js` changes.

For a Kubernetes deployment, mount a ConfigMap at the built site's `/config.js` path. Do not put passwords, bearer tokens, or other secrets in this file because browser configuration is public.

## Build-time fallback

If a runtime value is absent, the portal falls back to:

- `VITE_API_BASE_URL`
- `VITE_BAKINGSTORE_API_BASE_URL`
- `VITE_ENVIRONMENT_NAME`

`VITE_API_PROXY_TARGET` only controls the Vite development proxy and is not used by the production browser bundle.
