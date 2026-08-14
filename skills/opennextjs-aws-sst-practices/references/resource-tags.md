## 4. リソースタグ

共通タグはモジュール定数に一元化し、`app()` と明示作成した全 `aws.Provider` に渡す。追加 Provider（`us-east-1` の WAF 用など）は **`app().providers.aws.defaultTags` を継承しない**。

`Environment` タグは個人ステージ名を入れず、**`production` | `staging` に正規化**する（個人 `sst dev` ステージは `staging` 扱い）。

```typescript
const appName = "my-app"
const defaultTags = { Owner: "team-name", Project: appName }

function environmentTag(stage: string | undefined): "production" | "staging" {
  return stage === "production" ? "production" : "staging"
}

export default $config({
  app(input) {
    const environment = environmentTag(input?.stage)
    return {
      name: appName,
      home: "aws",
      providers: {
        aws: {
          region: "us-west-2", // example primary region. CloudFront WAF stays us-east-1.
          defaultTags: {
            tags: { ...defaultTags, Environment: environment },
          },
        },
      },
    }
  },
  async run() {
    const environment = environmentTag($app.stage)
    const usEast1 = new aws.Provider("UsEast1", {
      region: "us-east-1",
      defaultTags: {
        tags: { ...defaultTags, Environment: environment },
      },
    })
  },
})
```
