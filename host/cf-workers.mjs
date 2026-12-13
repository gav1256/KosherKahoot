// Stand-in for Cloudflare's `cloudflare:workers` module when running under Node.
export class DurableObject {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
}
