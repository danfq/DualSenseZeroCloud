import { join, normalize } from "node:path"

/**
 * built site, next to this file
 */
const ROOT = join(import.meta.dir, "dist")

/**
 * port to listen on
 */
const PORT = Number(process.env.PORT ?? 4321)

/**
 * hashed build assets never change, so they can be cached forever
 */
const IMMUTABLE_PREFIX = "/_astro/"

/**
 * sent with every response
 *
 * the page csp lives in a <meta> tag astro generates with script and style hashes,
 * framing can only be blocked from a header
 */
const SECURITY_HEADERS = {
  "Content-Security-Policy": "frame-ancestors 'none'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), hid=(self), gamepad=(self)",
}

/**
 * resolves a request path to a file inside the build, preferring `index.html` for directories
 *
 * @param pathname url pathname
 *
 * @returns {Promise<string | null>} file path, or null if nothing matches
 */
async function resolveFile(pathname: string) {
  let decoded: string

  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }

  // keep every lookup inside the build folder
  const target = normalize(join(ROOT, decoded))
  if (target !== ROOT && !target.startsWith(`${ROOT}/`)) return null

  for (const candidate of [target, join(target, "index.html"), `${target}.html`]) {
    const file = Bun.file(candidate)
    if ((await file.exists()) && !(await file.stat()).isDirectory()) return candidate
  }

  return null
}

/**
 * cache policy for a served path
 *
 * @param pathname url pathname
 * @param path resolved file path
 */
function cacheControl(pathname: string, path: string) {
  if (pathname.startsWith(IMMUTABLE_PREFIX)) return "public, max-age=31536000, immutable"
  if (path.endsWith(".html")) return "no-cache"

  return "public, max-age=3600"
}

const server = Bun.serve({
  port: PORT,
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { ...SECURITY_HEADERS, Allow: "GET, HEAD" } })
    }

    const { pathname } = new URL(request.url)
    const path = await resolveFile(pathname)

    if (!path) {
      const notFound = Bun.file(join(ROOT, "404.html"))

      return (await notFound.exists())
        ? new Response(notFound, { status: 404, headers: { ...SECURITY_HEADERS, "Cache-Control": "no-cache" } })
        : new Response("Not Found", { status: 404, headers: SECURITY_HEADERS })
    }

    return new Response(Bun.file(path), {
      headers: {
        ...SECURITY_HEADERS,
        "Cache-Control": cacheControl(pathname, path),
      },
    })
  },
})

console.log(`serving ${ROOT} on http://localhost:${server.port}`)
