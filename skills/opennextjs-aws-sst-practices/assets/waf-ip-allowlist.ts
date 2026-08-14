// IP 許可リストあり（fail-closed）の完全合成例（references/security.md / SKILL.md 参照）
// IP 許可リストなしは assets/waf-webacl.ts（マネージド + RateBased + defaultAction: allow）。
//
// 使わない:
//   defaultAction: allow + priority 1 で notStatement + IpSet 外を block
//   → 許可ルール欠落・誤優先時に IP 制限が効かず全送信元を許可し得る。
//
// このテンプレート:
//   defaultAction: block
//   → managed (1–3) → RateBased (4) → AllowlistIp allow (5, 終端)
//   IpSet 外はどの Allow にも当たらず default block。
//
// IpSet / WebACL とも scope: CLOUDFRONT → us-east-1 provider 必須。
// AWS 物理名はスペース不可。論理名・description は SKILL どおりスペース付き。
// 論理名を固定文字列にしない。

/** Example limit for a 5-minute window. Tune to the application. */
const EXAMPLE_RATE_LIMIT_PER_IP = 1000

/** Organization IPv4 allowlist (CIDR /32). Update + redeploy to change. */
const ALLOWED_IPV4_CIDRS = [
  "203.0.113.10/32", // TEST-NET-3 プレースホルダ。実 IP に置き換える
  "203.0.113.11/32",
] as const

const usEast1 = new aws.Provider("UsEast1", { region: "us-east-1" })

const allowedIpSet = new aws.wafv2.IpSet(
  `${appName} allowed ips - ${$app.stage}`,
  {
    name: `${appName}-allowed-ips-${$app.stage}`,
    description: `${appName} allowed ips - ${$app.stage}`,
    scope: "CLOUDFRONT",
    ipAddressVersion: "IPV4",
    addresses: [...ALLOWED_IPV4_CIDRS],
  },
  { provider: usEast1 },
)

const siteWaf = new aws.wafv2.WebAcl(
  `${appName} - ${$app.stage}`,
  {
    name: `${appName}-${$app.stage}`,
    description: `${appName} - ${$app.stage}`,
    scope: "CLOUDFRONT",
    // fail-closed: 許可ルールに当たらなければ default block
    defaultAction: { block: {} },
    visibilityConfig: {
      cloudwatchMetricsEnabled: true,
      metricName: `${appName}-waf`,
      sampledRequestsEnabled: true,
    },
    rules: [
      {
        name: "AWS-AWSManagedRulesAmazonIpReputationList",
        priority: 1,
        overrideAction: { none: {} },
        statement: {
          managedRuleGroupStatement: {
            vendorName: "AWS",
            name: "AWSManagedRulesAmazonIpReputationList",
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
            vendorName: "AWS",
            name: "AWSManagedRulesCommonRuleSet",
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
            vendorName: "AWS",
            name: "AWSManagedRulesKnownBadInputsRuleSet",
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
      {
        // 終端 Allow。IpSet 外はここに当たらず default block。
        name: "AllowlistIp",
        priority: 5,
        action: { allow: {} },
        statement: {
          ipSetReferenceStatement: { arn: allowedIpSet.arn },
        },
        visibilityConfig: {
          cloudwatchMetricsEnabled: true,
          metricName: "AllowlistIp",
          sampledRequestsEnabled: true,
        },
      },
    ],
  },
  { provider: usEast1 },
)
