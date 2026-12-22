declare module "virtual:empreintes" {
  /** Path under `public/` → start of its SHA-256. Empty in development. */
  const empreintes: Record<string, string>;
  export default empreintes;
}
