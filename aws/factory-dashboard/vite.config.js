import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    // Inline backend URL and publishable key into the browser bundle.
    // These are set by `aws amplifygen3 local run` and by every deployment.
    // They are safe in browser code (publishable key grants only anon access;
    // RLS policies control what each signed-in user can read).
    'import.meta.env.AMPLIFY_BACKEND_URL':
      JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY':
      JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
  },
})
