import { createClient } from '@aws-amplifygen3/backend-client-js'

// Singleton client — safe to share across the app.
// In the browser, `local run` and every deployment inject
// AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY via vite.config.js.
let _client

export function backend() {
  if (!_client) {
    const url = import.meta.env.AMPLIFY_BACKEND_URL
    const key = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
    if (!url || !key) {
      throw new Error(
        'Backend not configured. Run `aws amplifygen3 local run` or check vite.config.js.'
      )
    }
    _client = createClient(url, key)
  }
  return _client
}
