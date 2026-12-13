// Node module hook: `import ... from 'cloudflare:workers'` (used by cloud/*.mjs)
// loads our small stand-in instead, so the same files run on Cloudflare and on a VPS.
export async function resolve(specifier, context, next) {
  if (specifier === 'cloudflare:workers') return { url: new URL('./cf-workers.mjs', import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
}
