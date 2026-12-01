const runtimeConfig = typeof window !== 'undefined' && window.__APP_CONFIG__
  ? window.__APP_CONFIG__
  : {};

function configuredValue(runtimeKey, environmentValue, fallback) {
  const runtimeValue = runtimeConfig[runtimeKey];
  if (typeof runtimeValue === 'string' && runtimeValue.trim()) return runtimeValue.trim();

  if (typeof environmentValue === 'string' && environmentValue.trim()) return environmentValue.trim();

  return fallback;
}

function apiBaseUrl(runtimeKey, environmentValue, fallback) {
  return configuredValue(runtimeKey, environmentValue, fallback).replace(/\/+$/, '');
}

export const appConfig = Object.freeze({
  accountingApiUrl: apiBaseUrl('ACCOUNTING_API_URL', import.meta.env.VITE_API_BASE_URL, '/api'),
  bakingStoreApiUrl: apiBaseUrl(
    'BAKINGSTORE_API_URL',
    import.meta.env.VITE_BAKINGSTORE_API_BASE_URL,
    'http://localhost:8000/api',
  ),
  environmentName: configuredValue('ENVIRONMENT_NAME', import.meta.env.VITE_ENVIRONMENT_NAME, 'Local'),
  developmentApiToken: import.meta.env.VITE_API_TOKEN || '',
});
