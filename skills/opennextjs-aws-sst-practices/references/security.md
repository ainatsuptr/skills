## 3. セキュアな設定

CloudFront 用 WAF は `scope: "CLOUDFRONT"` + `us-east-1` provider（Hard Rules）。命名規則も Hard Rules どおり。用途で **二系統の正本**を使い分ける。

| 用途 | defaultAction | ルール | 写経 |
| --- | --- | --- | --- |
| 公開サイト | `allow` | マネージド 1–3 → RateBased 4（出発点 **1000**/5分/IP） | [assets/waf-webacl.ts](../assets/waf-webacl.ts) |
| 社内境界（推奨） | `block`（fail-closed） | マネージド 1–3 → RateBased 4（出発点 **2000**/5分/IP） → IpSet Allow 5 | [assets/waf-ip-allowlist.ts](../assets/waf-ip-allowlist.ts) |

path 既定は URI `STARTS_WITH` `/api/`。tRPC 等は `/api/trpc` に絞ってよい。いずれもアプリ並列度でしきい値を調整する。

### 3.1 公開サイト正本

実装時は **必ず** [assets/waf-webacl.ts](../assets/waf-webacl.ts) を写経する（コメントだけの空 `rules` は `defaultAction: allow` のみになり WAF 無効と同等）:

| priority | ルール | 意図 |
| --- | --- | --- |
| 1 | `AWSManagedRulesAmazonIpReputationList` | 悪性 IP を軽量に早期遮断 |
| 2 | `AWSManagedRulesCommonRuleSet` | OWASP Top10 相当 |
| 3 | `AWSManagedRulesKnownBadInputsRuleSet` | 既知の攻撃パターン |
| 4 | RateBased（`/api/`） | API 濫用・DoS 抑制。出発点 **1000 / 5 分 / IP** |

マネージドルールでは `overrideAction: { none: {} }` が必須。`priority` は数値が小さいほど先。

```typescript
const siteWaf = new aws.wafv2.WebAcl(
  `${appName} - ${$app.stage}`,
  {
    name: `${appName}-${$app.stage}`,
    description: `${appName} - ${$app.stage}`,
    scope: "CLOUDFRONT",
    defaultAction: { allow: {} },
    // rules: assets/waf-webacl.ts（managed + RateBased）
  },
  { provider: usEast1 },
)
```

### 3.2 社内境界正本（fail-closed）

社内限定・組織 egress のみ公開するとき。**推奨パターン**は [assets/waf-ip-allowlist.ts](../assets/waf-ip-allowlist.ts) の完全合成例。

| priority | ルール | 意図 |
| --- | --- | --- |
| 1–3 | マネージド 3 グループ | 悪性 IP / OWASP / 既知攻撃 |
| 4 | RateBased（例: URI `STARTS_WITH` `/api/`） | API 連打・AGENT ループ抑制。出発点は **2000 / 5 分 / IP**（`evaluationWindowSec: 300`）。アプリ並列度で調整 |
| 5 | `AllowlistIp` `action: allow`（終端） | IpSet 内のみ許可 |

- `defaultAction: { block: {} }` — IpSet 外はどの Allow にも当たらず **default block**
- IpSet: `CLOUDFRONT` / `IPV4`、単一ホストは `/32`、定数配列 + 再デプロイで更新
- 命名: 論理名・description `` `${appName} allowed ips - ${$app.stage}` ``、物理名 `` `${appName}-allowed-ips-${$app.stage}` ``
- WebACL metric は `` `${appName}-waf` ``

**非推奨**: `defaultAction: allow` + priority 1 の `notStatement` で IpSet 外を block。ルール欠落や誤優先時に **全世界公開**になり得る。

### 3.3 OAC / TLS

**OAC** — `protection: "oac-with-edge-signing"` で Lambda Function URL の直接アクセスを 403 に（AWS Config `Lambda.1`）。CloudFront が署名を付与し Function URL が検証する。初回は Lambda@Edge 作成でデプロイが長引く。

CDN `comment` も同じ `{AppName} - {stage}` 形式にし、WAF と対で識別できるようにする。

```typescript
new sst.aws.Nextjs("Site", {
  protection: "oac-with-edge-signing",
  transform: {
    cdn: (args: sst.aws.CdnArgs) => {
      args.webAclArn = siteWaf.arn
      args.comment = `${appName} - ${$app.stage}`
      args.transform = {
        distribution: (distArgs: sst.aws.DistributionArgs) => {
          distArgs.viewerCertificate = $output(distArgs.viewerCertificate).apply(
            (vc: sst.aws.ViewerCertificateArgs) => ({
              ...vc,
              minimumProtocolVersion: "TLSv1.3_2025",
            }),
          )
          // Response Headers Policy の付与は assets/security-headers.ts
        },
      }
    },
  },
})
```

**削除保護** — 本番は `removal: "retain"`（Hard Rules）。`sst remove` しても残るため、完全削除は設定変更または手動。

### 3.4 セキュリティレスポンスヘッダ

**本番では Next.js と CloudFront の両方必須**。写経は [assets/security-headers.ts](../assets/security-headers.ts)。

| 層 | 内容 |
| --- | --- |
| Next.js `headers()` | HSTS / `X-Content-Type-Options` / `Referrer-Policy` / `X-Frame-Options: DENY` / `Permissions-Policy` / CSP |
| CloudFront | `aws.cloudfront.ResponseHeadersPolicy` を `defaultCacheBehavior` と `orderedCacheBehaviors` に付与（静的含む全レスポンス） |

CSP は最小許可から始める。`next/font` 自己ホストなら Google Fonts ドメインは不要。HSTS 等の重複付与は問題にしない。

### 3.5 可観測性

- WebACL / 各ルールで **cloudwatchMetricsEnabled** と **sampledRequestsEnabled** を有効化（必須）
- WAF / CloudFront のフルアクセスログ（S3）は運用コストが大きいため **推奨・任意**。メトリクス + sampled で足りる場合が多い

### 3.6 シークレット

機密は Secrets Manager、非機密は SSM（Hard Rules / 「5」「6」）。

- **禁止**: リポジトリや infra に秘密値をハードコードして `environment:` / `link` に書くこと。ログ・コミットへの平文
- **可**: CI が Secrets Manager / SSM から注入した値を、デプロイ時 `optionalEnv` で Lambda へ渡すこと（`.env.production` 焼き込みと併用可）
