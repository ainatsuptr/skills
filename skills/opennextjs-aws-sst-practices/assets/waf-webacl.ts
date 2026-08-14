// IP 許可リストなし: CloudFront 用 WAFv2 WebACL（references/security.md / SKILL.md 参照）
// IP 許可リストありは assets/waf-ip-allowlist.ts（fail-closed）を使う。
// AWS 物理名はスペース不可。論理名・description は SKILL どおりスペース付き。
// 論理名・description は `${appName} - ${$app.stage}`。物理名 name は `${appName}-${$app.stage}`。
// 論理名を固定文字列にしない。provider は us-east-1。
//
// ルール順: managed 1–3 → RateBased 4。defaultAction: allow。
// RateBased のしきい値はアプリに合わせて調整する。

/** Example limit for a 5-minute window. Tune to the application. */
const EXAMPLE_RATE_LIMIT_PER_IP = 1000

const usEast1 = new aws.Provider("UsEast1", { region: "us-east-1" })

const siteWaf = new aws.wafv2.WebAcl(
  `${appName} - ${$app.stage}`,
  {
    // AWS 物理名はスペース不可。論理名・description は SKILL どおりスペース付き。
    name: `${appName}-${$app.stage}`,
    description: `${appName} - ${$app.stage}`, // AWS コンソールの説明欄
    scope: "CLOUDFRONT",
    // IP 許可リストなし: マネージド / RateBased に当たらなければ許可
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
        // API パス向け RateBased。しきい値はアプリに合わせて調整する。
        name: "RateLimitApi",
        priority: 4,
        action: { block: {} },
        statement: {
          rateBasedStatement: {
            limit: EXAMPLE_RATE_LIMIT_PER_IP,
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
