// Vitest runs outside workerd, where the `cloudflare:workers` module doesn't exist.
// Route modules import server functions that reference it; tests never call them.
export const env = {} as Env;
