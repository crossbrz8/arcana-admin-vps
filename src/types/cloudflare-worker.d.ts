// Compile-time fallback for native Next; real generated binding types can extend this.
declare module "cloudflare:workers" {
  export const env: Record<string,unknown>;
}
