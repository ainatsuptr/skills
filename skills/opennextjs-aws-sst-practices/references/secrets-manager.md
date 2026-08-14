## 6. シークレット管理（Secrets Manager）

命名: `{app}/{stage}/{secret-name}`。CodeBuild の `secrets-manager` では左側を t3.env キーに合わせる。参照名では `${SST_STAGE}` は展開されないため、ステージ実パスを書くか CFn 生成時に解決する。

```yaml
env:
  secrets-manager:
    SERVICE_API_KEY: "my-app/staging/service-api-key"
    APPLICATION_SECRET: "my-app/staging/application-secret"
```

IAM は ARN プレフィックスで絞る（完全なポリシーは [assets/cicd-staging.yaml](../assets/cicd-staging.yaml)）:

- Secrets: `secret:${AppName}/*` の `GetSecretValue`
- SSM アプリ: `parameter/${AppName}/*` の Get*
- SSM SST state: `parameter/sst/*`（Get/Put/Delete・タグ。業務シークレット置き場にしない）
