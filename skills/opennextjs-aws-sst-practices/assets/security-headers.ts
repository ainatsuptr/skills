// セキュリティレスポンスヘッダのコピー用テンプレート（references/security.md / SKILL.md 参照）
// 本番では Next.js headers() と CloudFront Response Headers Policy の両方必須。
// next/font 自己ホスト前提の最小 CSP。外部 CDN フォント等を使う場合は connect-src / font-src を追加する。

// --- Next.js (next.config.ts) ---

const isDev = process.env.NODE_ENV === "development"

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
]
  .join("; ")
  .replace(/\s+/g, " ")
  .trim()

const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
]

// nextConfig.headers = async () => [{ source: "/:path*", headers: securityHeaders }]

// --- CloudFront Response Headers Policy (infra/site.ts 等) ---
// 静的アセット含む全レスポンスに付与。us-east-1 provider 可。
// 命名: 論理名 `${appName} security headers - ${$app.stage}`
//       物理名 `${appName}-security-headers-${$app.stage}`

const securityHeadersPolicy = new aws.cloudfront.ResponseHeadersPolicy(
  `${appName} security headers - ${$app.stage}`,
  {
    name: `${appName}-security-headers-${$app.stage}`,
    comment: `${appName} security headers - ${$app.stage}`,
    securityHeadersConfig: {
      strictTransportSecurity: {
        accessControlMaxAgeSec: 63_072_000,
        includeSubdomains: true,
        preload: true,
        override: true,
      },
      contentTypeOptions: { override: true },
      frameOptions: { frameOption: "DENY", override: true },
      referrerPolicy: {
        referrerPolicy: "strict-origin-when-cross-origin",
        override: true,
      },
      contentSecurityPolicy: {
        contentSecurityPolicy: [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' blob: data:",
          "font-src 'self' data:",
          "media-src 'self' blob:",
          "connect-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
          "frame-ancestors 'none'",
          "upgrade-insecure-requests",
        ].join("; "),
        override: true,
      },
    },
    customHeadersConfig: {
      items: [
        {
          header: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=()",
          override: true,
        },
      ],
    },
  },
  { provider: usEast1 },
)

function withResponseHeadersPolicy<T extends { responseHeadersPolicyId?: unknown }>(
  behavior: T,
): T {
  return {
    ...behavior,
    responseHeadersPolicyId: securityHeadersPolicy.id,
  }
}

// distribution transform 内:
// distArgs.defaultCacheBehavior = $output(...).apply(withResponseHeadersPolicy)
// orderedCacheBehaviors も同様に map
