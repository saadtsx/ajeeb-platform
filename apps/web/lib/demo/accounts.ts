/** Demo/staging accounts seeded via `npm run seed:demo-users`. */
export function isDemoEmail(email: string | null | undefined): boolean {
  return Boolean(email?.toLowerCase().endsWith("@ajeeb.test"));
}
