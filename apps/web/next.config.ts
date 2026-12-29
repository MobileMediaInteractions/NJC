import type { NextConfig } from "next";

const configuredAssetUrl = process.env.NEXT_PUBLIC_ASSET_ORIGIN
  ? new URL(process.env.NEXT_PUBLIC_ASSET_ORIGIN)
  : undefined;

const canonicalSiteOrigin =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  "https://www.thejerseycourier.com";
const studioHostname =
  process.env.NEXT_PUBLIC_STUDIO_HOST ?? "studio.thejerseycourier.com";
const apiHostname =
  process.env.NEXT_PUBLIC_API_HOST ?? "api.thejerseycourier.com";
const plusHostname =
  process.env.NEXT_PUBLIC_PLUS_HOST ?? "plus.thejerseycourier.com";
const courierCutHostname =
  process.env.NEXT_PUBLIC_COURIER_CUT_HOST ?? "cut.thejerseycourier.com";
const distributionHostname =
  process.env.NEXT_PUBLIC_DISTRIBUTION_HOST ??
  "distribution.thejerseycourier.com";
const pressHostname =
  process.env.NEXT_PUBLIC_PRESS_HOST ?? "press.thejerseycourier.com";
const linksHostname =
  process.env.NEXT_PUBLIC_LINKS_HOST ?? "links.thejerseycourier.com";
const canonicalSiteHostname = new URL(canonicalSiteOrigin).hostname;
const studioOrigin = `https://${studioHostname}`;
const apiOrigin = `https://${apiHostname}`;
const distributionOrigin = `https://${distributionHostname}`;
const futureRedirectHostnames = [
  "support.thejerseycourier.com",
  "careers.thejerseycourier.com",
  "events.thejerseycourier.com",
  "live.thejerseycourier.com",
  "weather.thejerseycourier.com",
  "newsletters.thejerseycourier.com",
  "ads.thejerseycourier.com",
  "account.thejerseycourier.com",
] as const;
const studioSections = [
  "20-under-20",
  "analytics",
  "chat",
  "commands",
  "community",
  "distribution",
  "exports",
  "finance",
  "games",
  "homepage",
  "legal",
  "links",
  "live",
  "mag-engine",
  "media",
  "njc-plus",
  "notifications",
  "packages",
  "press",
  "press-releases",
  "previews",
  "profile",
  "settings",
  "sign-in",
  "stories",
  "team",
  "tips",
] as const;

function onHost(value: string) {
  return [{ type: "host" as const, value }];
}

/**
 * NJC+, The Courier Cut and the press desk live under the main domain. Their
 * old hostnames keep answering and forward each address to its new place.
 *
 * Earlier releases sent www/plus to plus. with a permanent redirect, which
 * browsers keep. The marker makes the forwarded address different from the
 * remembered one, so a returning visitor can never loop. The redirects stay
 * temporary so that restoring an earlier release cannot create a loop either.
 *
 * APIs and files are left alone: installed apps and open pages still call them.
 */
const moved = "moved=1";
const accountPaths = ["sign-in", "sign-up", "login", "auth", "profile"].join("|");
const leaveAlone = "(?!(?:api|_next|_vercel|assets)(?:/|$))";
const forward = (hostname: string, source: string, path: string) => ({
  source,
  has: onHost(hostname),
  destination: `${canonicalSiteOrigin}${path}${path.includes("?") ? "&" : "?"}${moved}`,
  permanent: false,
});
const consolidatedHostRedirects = [
  ...[plusHostname, courierCutHostname].flatMap((hostname) => [
    forward(hostname, `/:area(${accountPaths})/:rest*`, "/:area/:rest*"),
    forward(hostname, "/plus/:path*", "/plus/:path*"),
    forward(hostname, "/courier-cut", "/courier-cut"),
  ]),
  forward(plusHostname, "/", "/plus"),
  forward(plusHostname, `/:first(${leaveAlone}[^/.]+)/:rest*`, "/plus/:first/:rest*"),
  forward(courierCutHostname, "/", "/courier-cut"),
  forward(courierCutHostname, `/:slug(${leaveAlone}[^/.]+)`, "/plus/:slug"),
  forward(pressHostname, "/", "/press/request"),
  forward(pressHostname, "/press", "/press"),
  forward(pressHostname, "/press-portal", "/press/request"),
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.vercel.run"],
  transpilePackages: ["@harborline/backend", "@harborline/contracts", "@harborline/media-player", "@njcourier/domain-registry"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      ...(configuredAssetUrl
        ? [
            {
              protocol: configuredAssetUrl.protocol.replace(":", "") as
                | "http"
                | "https",
              hostname: configuredAssetUrl.hostname,
              port: configuredAssetUrl.port,
              pathname: "/assets/**",
            },
          ]
        : []),
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
  experimental: {
    typedEnv: true,
  },
  outputFileTracingIncludes: {
    "/social/**/*": ["./src/assets/fonts/**/*"],
    "/api/v1/games/**/*": ["./src/assets/fonts/**/*"],
    "/api/v1/studio/exports": ["./drizzle/**/*"],
    "/api/v1/press-kit": ["./public/assets/**/*"],
    "/api/v1/press-portal/requests/[id]/submit": ["./public/assets/**/*"],
    "/api/v1/studio/press-kit/requests/[id]": ["./public/assets/**/*"],
  },
  async headers() {
    return [
      {
        source: "/njc-push-sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Content-Security-Policy", value: "default-src 'self'" },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          {
            key: "Content-Type",
            value: "application/manifest+json; charset=utf-8",
          },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/studio/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
      {
        source: "/:path*",
        has: onHost(studioHostname),
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
      {
        source: "/:path*",
        has: onHost(apiHostname),
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/courier-cut",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/:path*",
        has: onHost(linksHostname),
        headers: [
          { key: "X-Robots-Tag", value: "noindex, follow, noarchive" },
          { key: "Referrer-Policy", value: "origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/api/:path*",
        has: onHost(pressHostname),
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/distribution/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive, nosnippet",
          },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/:path*",
        has: onHost(distributionHostname),
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive, nosnippet",
          },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      ...futureRedirectHostnames.map((hostname) => ({
        source: "/:path*",
        has: onHost(hostname),
        destination: `${canonicalSiteOrigin}/:path*`,
        permanent: true,
      })),
      {
        source: "/analytics",
        has: onHost(canonicalSiteHostname),
        destination: `${studioOrigin}/analytics`,
        permanent: true,
      },
      {
        source: "/studio",
        has: onHost(canonicalSiteHostname),
        destination: studioOrigin,
        permanent: true,
      },
      {
        source: "/studio/:path*",
        has: onHost(canonicalSiteHostname),
        destination: `${studioOrigin}/:path*`,
        permanent: true,
      },
      {
        source: "/studio",
        has: onHost(studioHostname),
        destination: studioOrigin,
        permanent: true,
      },
      {
        source: "/studio/:path*",
        has: onHost(studioHostname),
        destination: `${studioOrigin}/:path*`,
        permanent: true,
      },
      ...consolidatedHostRedirects,
      {
        source: "/developers",
        has: onHost(canonicalSiteHostname),
        destination: apiOrigin,
        permanent: true,
      },
      {
        source: "/press-portal",
        has: onHost(canonicalSiteHostname),
        destination: `${canonicalSiteOrigin}/press/request`,
        permanent: false,
      },
      {
        source: "/distribution",
        has: onHost(canonicalSiteHostname),
        destination: distributionOrigin,
        permanent: true,
      },
      {
        source: "/distribution/:path*",
        has: onHost(canonicalSiteHostname),
        destination: `${distributionOrigin}/:path*`,
        permanent: true,
      },
      {
        source: "/distribution",
        has: onHost(distributionHostname),
        destination: distributionOrigin,
        permanent: true,
      },
      {
        source: "/distribution/:path*",
        has: onHost(distributionHostname),
        destination: `${distributionOrigin}/:path*`,
        permanent: true,
      },
      {
        source: "/docs",
        has: onHost(apiHostname),
        destination: apiOrigin,
        permanent: true,
      },
      // Authentication callbacks may still return to the internal portal path.
      // Settle those requests on the clean API hostname root as well.
      {
        source: "/developers",
        has: onHost(apiHostname),
        destination: apiOrigin,
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          has: onHost(studioHostname),
          destination: "/studio",
        },
        ...studioSections.flatMap((section) => [
          {
            source: `/${section}`,
            has: onHost(studioHostname),
            destination: `/studio/${section}`,
          },
          {
            source: `/${section}/:path*`,
            has: onHost(studioHostname),
            destination: `/studio/${section}/:path*`,
          },
        ]),
        {
          source: "/",
          has: onHost(apiHostname),
          destination: "/developers",
        },
        {
          source: "/",
          has: onHost(distributionHostname),
          destination: "/distribution",
        },
        {
          source: "/:slug",
          has: onHost(linksHostname),
          destination: "/link-in-bio/:slug",
        },
        {
          source: "/",
          has: onHost(linksHostname),
          destination: "/link-in-bio",
        },
        ...["package", "file", "item"].flatMap((section) => [
          {
            source: `/${section}/:path*`,
            has: onHost(distributionHostname),
            destination: `/distribution/${section}/:path*`,
          },
        ]),
        {
          source: "/v1/:path*",
          has: onHost(apiHostname),
          destination: "/api/v1/:path*",
        },
        {
          source: "/developer/:path*",
          has: onHost(apiHostname),
          destination: "/api/developer/:path*",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
