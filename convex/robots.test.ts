import { afterEach, describe, expect, test, vi } from "vitest"
import robots from "../app/robots"

afterEach(() => vi.unstubAllEnvs())

describe("robots rules", () => {
  test("disallows everything outside production", () => {
    vi.stubEnv("NODE_ENV", "development")
    expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" })
  })

  test("allows public pages and AI search crawlers while blocking private routes and Bytespider in production", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://example.test")
    const result = robots()
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules]

    const wildcardRule = rules.find((rule) => rule.userAgent === "*")
    expect(wildcardRule).toMatchObject({ userAgent: "*", allow: "/" })
    expect(wildcardRule).toMatchObject({
      disallow: expect.arrayContaining([
        "/dashboard",
        "/admin",
        "/api",
        "/ulasan",
        "/penghuni",
        "/rapor",
        "/kos",
        "/*/daftar",
        "/*/bayar",
      ]),
    })

    for (const bot of ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "GPTBot", "ClaudeBot", "Google-Extended"]) {
      expect(rules.find((rule) => rule.userAgent === bot)).toMatchObject({
        userAgent: bot,
        allow: "/",
      })
    }

    expect(rules.find((rule) => rule.userAgent === "Bytespider")).toEqual({
      userAgent: "Bytespider",
      disallow: "/",
    })
    expect(result.sitemap).toBe("https://example.test/sitemap.xml")
  })
})
