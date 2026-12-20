import { THEME_SCRIPT } from "@danfq/theme-toggle"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { WEBHID_SCRIPT } from "./webhid.mjs"

/**
 * hashes inline content for a csp source
 *
 * @param {string} content script or style text
 *
 * @returns {`sha256-${string}`} csp hash
 */
export const hash = (content) => `sha256-${createHash("sha256").update(content).digest("base64")}`

/**
 * rebuilds the theme toggle's inline style from the package source, since it isn't exported
 *
 * @returns {string} style text
 */
function themeToggleStyle() {
  const source = readFileSync(fileURLToPath(import.meta.resolve("@danfq/theme-toggle/react")), "utf8")
  const template = /var STYLE_CONTENT = `([^`]*)`/.exec(source)?.[1]

  if (!template) throw new Error("csp: couldn't find the theme toggle style, update src/lib/csp.mjs")

  // fill `${NAME}` placeholders with the matching string constants
  return template.replace(/\$\{(\w+)\}/g, (_, name) => {
    const value = new RegExp(`var ${name} = "([^"]*)"`).exec(source)?.[1]
    if (value === undefined) throw new Error(`csp: couldn't resolve ${name} in the theme toggle style`)

    return value
  })
}

/**
 * reads the <style> blocks of an svg that gets inlined into the page
 *
 * @param {string} path svg path, relative to this file
 *
 * @returns {string[]} style texts
 */
function svgStyles(path) {
  const svg = readFileSync(new URL(path, import.meta.url), "utf8")

  return [...svg.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1])
}

/**
 * hashes for inline content astro doesn't process itself
 */
export const INLINE_HASHES = {
  scripts: [hash(THEME_SCRIPT), hash(WEBHID_SCRIPT)],
  styles: [hash(themeToggleStyle()), ...svgStyles("../assets/dualsense.svg").map(hash)],
}

/**
 * lists every html file in a folder
 *
 * @param {string} dir folder
 *
 * @returns {Promise<string[]>} file paths
 */
async function htmlFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true })

  return entries.filter((entry) => entry.isFile() && entry.name.endsWith(".html")).map((entry) => join(entry.parentPath, entry.name))
}

/**
 * fails the build when a page has inline content its csp doesn't allow, so the browser never blocks it in production
 *
 * @returns {import("astro").AstroIntegration} integration
 */
export function cspGuard() {
  return {
    name: "csp-guard",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const problems = []
        const files = await htmlFiles(fileURLToPath(dir))

        for (const file of files) {
          const html = await readFile(file, "utf8")
          const policy = /<meta http-equiv="content-security-policy" content="([^"]*)"/i.exec(html)?.[1] ?? ""
          const inline = [...html.matchAll(/<(script)(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>|<(style)[^>]*>([\s\S]*?)<\/style>/gi)]

          for (const match of inline) {
            const kind = match[1] ?? match[3]
            const content = match[2] ?? match[4]

            if (content && !policy.includes(`'${hash(content)}'`)) {
              problems.push(`${file.replace(fileURLToPath(dir), "")}: inline ${kind} "${content.trim().slice(0, 50)}…"`)
            }
          }
        }

        if (problems.length) throw new Error(`content blocked by the csp:\n${problems.join("\n")}`)

        logger.info(`every inline script and style is allowed, across ${files.length} pages`)
      },
    },
  }
}
