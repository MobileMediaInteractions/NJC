import assert from "node:assert/strict";
import test from "node:test";
import nextConfig from "../next.config";
import { studioNavigationHubs, publicHref } from "../src/lib/studio-navigation";

test("production subdomains have explicit host-aware routes", async () => {
  const redirects = await nextConfig.redirects?.();
  const rewrites = await nextConfig.rewrites?.();

  assert.ok(redirects);
  assert.ok(rewrites && !Array.isArray(rewrites));

  assert.ok(rewrites.beforeFiles?.some((route) =>
    route.source === "/" &&
    route.destination === "/studio" &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "studio.thejerseycourier.com"
    )
  ));
  assert.ok(rewrites.beforeFiles?.some((route) =>
    route.source === "/distribution/:path*" &&
    route.destination === "/studio/distribution/:path*" &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "studio.thejerseycourier.com"
    )
  ));
  assert.ok(rewrites.beforeFiles?.some((route) =>
    route.source === "/stories/:path*" &&
    route.destination === "/studio/stories/:path*" &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "studio.thejerseycourier.com"
    )
  ));
  assert.ok(rewrites.beforeFiles?.some((route) =>
    route.source === "/20-under-20" &&
    route.destination === "/studio/20-under-20" &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "studio.thejerseycourier.com"
    )
  ));
  assert.ok(redirects.some((route) =>
    route.source === "/studio/:path*" &&
    route.destination === "https://studio.thejerseycourier.com/:path*" &&
    route.permanent === true &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "www.thejerseycourier.com"
    )
  ));
  assert.ok(redirects.some((route) =>
    route.source === "/analytics" &&
    route.destination === "https://studio.thejerseycourier.com/analytics" &&
    route.permanent === true &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "www.thejerseycourier.com"
    )
  ));
  assert.ok(rewrites.beforeFiles?.some((route) =>
    route.source === "/v1/:path*" &&
    route.destination === "/api/v1/:path*" &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "api.thejerseycourier.com"
    )
  ));
  assert.ok(rewrites.beforeFiles?.some((route) =>
    route.source === "/" &&
    route.destination === "/developers" &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "api.thejerseycourier.com"
    )
  ));
  assert.ok(redirects.some((route) =>
    route.source === "/developers" &&
    route.destination === "https://api.thejerseycourier.com" &&
    route.permanent === true &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "api.thejerseycourier.com"
    )
  ));
  assert.ok(rewrites.beforeFiles?.some((route) =>
    route.source === "/" &&
    route.destination === "/distribution" &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "distribution.thejerseycourier.com"
    )
  ));
  assert.ok(rewrites.beforeFiles?.some((route) =>
    route.source === "/file/:path*" &&
    route.destination === "/distribution/file/:path*" &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "distribution.thejerseycourier.com"
    )
  ));
  assert.ok(redirects.some((route) =>
    route.source === "/distribution/:path*" &&
    route.destination === "https://distribution.thejerseycourier.com/:path*" &&
    route.permanent === true &&
    route.has?.some((condition) =>
      condition.type === "host" &&
      condition.value === "www.thejerseycourier.com"
    )
  ));
  assert.ok(rewrites.beforeFiles?.some((route) =>
    route.source === "/" &&
    route.destination === "/link-in-bio" &&
    route.has?.some((condition) => condition.type === "host" && condition.value === "links.thejerseycourier.com")
  ));
  assert.ok(rewrites.beforeFiles?.some((route) =>
    route.source === "/:slug" &&
    route.destination === "/link-in-bio/:slug" &&
    route.has?.some((condition) => condition.type === "host" && condition.value === "links.thejerseycourier.com")
  ));
  const linkStoryRewriteIndex = rewrites.beforeFiles?.findIndex((route) =>
    route.source === "/:slug" && route.destination === "/link-in-bio/:slug"
  ) ?? -1;
  const linkRootRewriteIndex = rewrites.beforeFiles?.findIndex((route) =>
    route.source === "/" && route.destination === "/link-in-bio"
  ) ?? -1;
  assert.ok(
    linkStoryRewriteIndex >= 0 && linkStoryRewriteIndex < linkRootRewriteIndex,
    "the story rewrite must run before the root rewrite so Next does not rewrite the internal root a second time",
  );
  assert.equal(redirects.some((route) =>
    route.has?.some((condition) => condition.type === "host" && condition.value === "links.thejerseycourier.com")
  ), false, "the live Link in Bio hostname must not use the reserved-host redirect");
});

test("every clean Studio navigation section has a host rewrite", async () => {
  const rewrites = await nextConfig.rewrites?.();
  assert.ok(rewrites && !Array.isArray(rewrites));

  const rewrittenSections = new Set(
    rewrites.beforeFiles
      ?.filter((route) =>
        route.has?.some((condition) =>
          condition.type === "host" &&
          condition.value === "studio.thejerseycourier.com"
        )
      )
      .flatMap((route) => {
        const match = route.destination.match(/^\/studio\/([^/:]+)/);
        return match?.[1] ? [match[1]] : [];
      }),
  );
  const navigationSections = new Set(
    studioNavigationHubs
      .flatMap((hub) => hub.items)
      .flatMap((item) => {
        const match = item.href.match(/^\/studio\/([^/]+)/);
        return match?.[1] ? [match[1]] : [];
      }),
  );

  for (const section of navigationSections) {
    assert.equal(
      rewrittenSections.has(section),
      true,
      `Missing clean Studio-host rewrite for /${section}`,
    );
  }
});

/** Follows the configured redirects the way the server applies them. */
async function follow(address: string) {
  // @ts-expect-error The bundled router ships without types.
  const { pathToRegexp, compile } = await import("next/dist/compiled/path-to-regexp");
  const redirects = (await nextConfig.redirects?.())!;
  const seen: string[] = [];
  let url = new URL(address);
  for (let step = 0; step < 6; step += 1) {
    const rule = redirects.find((entry) => (entry.has ?? []).every((condition) => condition.type === "host" && new RegExp(`^${condition.value}$`).test(url.hostname)) && pathToRegexp(entry.source, [], { strict: true, sensitive: false, delimiter: "/" }).test(url.pathname));
    if (!rule) return { url, hops: seen.length };
    const keys: { name: string | number }[] = [];
    const match = pathToRegexp(rule.source, keys as never, { strict: true, sensitive: false, delimiter: "/" }).exec(url.pathname)!;
    const target = new URL(rule.destination.replace(/:[a-z]+\*?/g, "x"));
    const values = Object.fromEntries(keys.map((key, index) => [key.name, rule.source.includes(`:${key.name}*`) ? (match[index + 1] ?? "").split("/").filter(Boolean) : match[index + 1]]));
    const path = rule.destination.slice(target.origin.length).split("?")[0] || "/";
    const next = new URL(compile(path, { validate: false })(values as never) || "/", target.origin);
    next.search = rule.destination.split("?")[1] ?? "";
    assert.ok(!seen.includes(next.href), `loop at ${next.href}`);
    seen.push(next.href);
    url = next;
  }
  throw new Error(`Too many redirects from ${address}`);
}

test("retired hostnames reach their new address in one step", async () => {
  const site = "https://www.thejerseycourier.com";
  for (const [from, to] of [
    ["https://plus.thejerseycourier.com/", "/plus"],
    ["https://plus.thejerseycourier.com/my-list", "/plus/my-list"],
    ["https://plus.thejerseycourier.com/join/success", "/plus/join/success"],
    ["https://plus.thejerseycourier.com/plus/watch", "/plus/watch"],
    ["https://plus.thejerseycourier.com/sign-in", "/sign-in"],
    ["https://plus.thejerseycourier.com/login/quick", "/login/quick"],
    ["https://cut.thejerseycourier.com/", "/courier-cut"],
    ["https://cut.thejerseycourier.com/a-film", "/plus/a-film"],
    ["https://press.thejerseycourier.com/", "/press/request"],
    ["https://www.thejerseycourier.com/press-portal", "/press/request"],
  ] as const) {
    const { url, hops } = await follow(from);
    assert.equal(url.origin + url.pathname, site + to, from);
    assert.equal(hops, 1, from);
  }
});

test("main-domain sections stay put and service calls are never forwarded", async () => {
  for (const address of [
    "https://www.thejerseycourier.com/plus", "https://www.thejerseycourier.com/plus/watch", "https://www.thejerseycourier.com/courier-cut", "https://www.thejerseycourier.com/press/request",
    "https://plus.thejerseycourier.com/api/v1/plus/progress", "https://cut.thejerseycourier.com/api/v1/plus/media", "https://plus.thejerseycourier.com/_next/static/a.js", "https://press.thejerseycourier.com/api/v1/press-portal/assets", "https://plus.thejerseycourier.com/robots.txt",
  ]) assert.equal((await follow(address)).hops, 0, address);
});

test("a remembered redirect from an earlier release cannot loop", async () => {
  // Browsers may hold www/plus -> plus. forever, so the way back must differ.
  const { url } = await follow("https://plus.thejerseycourier.com/");
  assert.equal(url.search, "?moved=1");
  const redirects = (await nextConfig.redirects?.())!;
  for (const rule of redirects.filter((entry) => entry.destination.includes("moved=1"))) assert.equal("permanent" in rule && rule.permanent, false);
});

test("links from the Studio address to public pages carry the full address", () => {
  assert.equal(publicHref("/games", false), "/games");
  assert.match(publicHref("/games", true), /^https?:\/\/[^/]+\/games$/);
});
