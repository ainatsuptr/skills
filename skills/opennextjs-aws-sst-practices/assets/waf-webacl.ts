// 公開サイト正本: CloudFront 用 WAFv2 WebACL（references/security.md / SKILL.md 参照）
// 社内・IP 許可リスト境界は assets/waf-ip-allowlist.ts（fail-closed）を使う。
// AWS 物理名はスペース不可。論理名・description は SKILL どおりスペース付き。
// 論理名・description は `${appName} - ${$app.stage}`。物理名 name は `${appName}-${$app.stage}`。
// provider は us-east-1。
//
// ルール順: managed 1–3 → RateBased 4。defaultAction: allow。
// RateBased 出発点は 1000 / 5 分 / IP（公開向け。アプリ並列度で調整可）。

const usEast1 = new aws.Provider("UsEast1", { region: "us-east-1" })

const siteWaf = new aws.wafv2.WebAcl(
  `${appName} - ${$app.stage}`, // Pulumi 論理名（"SiteWaf" 固定は使わない）
  {
    // AWS 物理名はスペース不可。論理名・description は SKILL どおりスペース付き。
    name: `${appName}-${$app.stage}`,
    description: `${appName} - ${$app.stage}`, // AWS コンソールの説明欄
    scope: "CLOUDFRONT",
    // 公開サイト: マネージド / RateBased に当たらなければ許可
    defaultAction: { allow: {} },
    visibilityConfig: {
      cloudwatchMetricsEnabled: true,
      metricName: `${appName}-waf`,
      sampledRequestsEnabled: true,
    },
    rules: [
      {
        name: "AWS-AWSManagedRulesAmazonIpReputationList",
        priority: 1,
        overrideAction: { none: {} }, // マネージドルールグループ内のアクション設定をそのまま使う
        statement: {
          managedRuleGroupStatement: {
            name: "AWSManagedRulesAmazonIpReputationList", // 既知の悪性 IP をブロック
            vendorName: "AWS",
          },
        },
        visibilityConfig: {
          cloudwatchMetricsEnabled: true,
          metricName: "AWS-AWSManagedRulesAmazonIpReputationList",
          sampledRequestsEnabled: true,
        },
      },
      {
        name: "AWS-AWSManagedRulesCommonRuleSet",
        priority: 2,
        overrideAction: { none: {} },
        statement: {
          managedRuleGroupStatement: {
            name: "AWSManagedRulesCommonRuleSet", // OWASP Top10 相当の汎用防御
            vendorName: "AWS",
          },
        },
        visibilityConfig: {
          cloudwatchMetricsEnabled: true,
          metricName: "AWS-AWSManagedRulesCommonRuleSet",
          sampledRequestsEnabled: true,
        },
      },
      {
        name: "AWS-AWSManagedRulesKnownBadInputsRuleSet",
        priority: 3,
        overrideAction: { none: {} },
        statement: {
          managedRuleGroupStatement: {
            name: "AWSManagedRulesKnownBadInputsRuleSet", // 既知の攻撃パターン
            vendorName: "AWS",
          },
        },
        visibilityConfig: {
          cloudwatchMetricsEnabled: true,
          metricName: "AWS-AWSManagedRulesKnownBadInputsRuleSet",
          sampledRequestsEnabled: true,
        },
      },
      {
        // API パス向け RateBased（公開向け出発点: 1000 / 5 分 / IP）。
        // searchString は /api/trpc 等に絞ってもよい。
        name: "RateLimitApi",
        priority: 4,
        action: { block: {} },
        statement: {
          rateBasedStatement: {
            limit: 1000,
            aggregateKeyType: "IP",
            evaluationWindowSec: 300,
            scopeDownStatement: {
              byteMatchStatement: {
                searchString: "/api/",
                fieldToMatch: { uriPath: {} },
                textTransformations: [{ priority: 0, type: "NONE" }],
                positionalConstraint: "STARTS_WITH",
              },
            },
          },
        },
        visibilityConfig: {
          cloudwatchMetricsEnabled: true,
          metricName: "RateLimitApi",
          sampledRequestsEnabled: true,
        },
      },
    ],
  },
  { provider: usEast1 },
)
