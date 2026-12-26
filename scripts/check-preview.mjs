if (process.env.NODE_ENV !== "preview" || process.env.MEMENTO_SHOW_FIXTURES !== "true" || !process.env.DATABASE_URL) {
  throw new Error("Railway storefront preview requires NODE_ENV=preview, MEMENTO_SHOW_FIXTURES=true and an isolated preview DATABASE_URL.");
}
