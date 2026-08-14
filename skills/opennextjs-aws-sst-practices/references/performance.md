## 2. パフォーマンス設定

**Lambda ストリーミング** — TTFB 短縮と大レスポンス時のメモリ効率。

```typescript
const config = {
  default: { override: { wrapper: "aws-lambda-streaming" } },
} satisfies OpenNextConfig
```

**Next.js ビルド出力** — モノレポの `outputFileTracingRoot` は「1」参照。

```typescript
const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: join(import.meta.dirname, "../../"),
  serverExternalPackages: ["better-sqlite3"],
  experimental: {
    turbopackFileSystemCacheForBuild: true,
  },
}
```

**アプリ層キャッシュ** — 例: 認証セッションの Cookie キャッシュで DynamoDB 読み取りを削減。変化の少ないマスタも同様に検討する。

```typescript
session: {
  cookieCache: { enabled: true, maxAge: 5 * 60 },
}
```
