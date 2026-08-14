## 5. 環境変数ライフサイクル

**`sst.Secret` / `sst secret` / `Resource.*Secret` は使わない**（Hard Rules）。非機密は SSM、機密は Secrets Manager、ローカルは `.env.local`、CI はビルド前に t3.env 必須キーをすべて `apps/web/.env.production` へ書き出し、`@t3-oss/env-nextjs` + Zod で検証する。

```text
Local:  apps/web/.env.local → Next.js / t3.env

CI:     SSM Parameter Store（非機密）
        AWS Secrets Manager（機密）
          → CodeBuild env（parameter-store / secrets-manager）
            → apps/web/.env.production
              → open-next-build
                → sst deploy（リポジトリルート・turbo 非経由）
```

| 種別 | 置き場 | 例 |
| --- | --- | --- |
| 非機密 | SSM `/{app}/shared/{KEY}` または `/{app}/{stage}/{KEY}` | `APP_BASE_URL` |
| 機密 | Secrets Manager `{app}/{stage}/{secret-name}` | `APPLICATION_SECRET` |
| ローカル | `apps/web/.env.local`（gitignore） | 同上キー |
| キー一覧 | `apps/web/.env.example`（値なし・Git 管理） | キーのみ |
| SST 動的値のみ | `sst.aws.Nextjs` の `environment:` / `link` | デプロイ時エンドポイント等 |

禁止: リポジトリや infra へのシークレット・ハードコード、`environment:` / `link` への秘密値の直書き、ログ・コミットへの平文。

**可**: CI が Secrets Manager / SSM から注入した値を、デプロイ時 `optionalEnv` で Lambda の `environment` に渡すこと（`.env.production` 焼き込みと併用可）。

```typescript
export const env = createEnv({
  server: {
    APP_BASE_URL: z.url(),
    SHARED_CONFIG_VALUE: z.string().min(1),
    SERVICE_API_KEY: z.string().min(1),
    APPLICATION_SECRET: z.string().min(1),
  },
  client: {},
  experimental__runtimeEnv: {},
  emptyStringAsUndefined: true,
})
```

空文字上書き防止:

```typescript
function optionalEnv(name: string): Record<string, string> {
  const value = process.env[name]
  return value ? { [name]: value } : {}
}
```

SSM Standard は 4KB / 共有スループット上限に注意。大きな値は Advanced・Secrets Manager・S3 へ。

CI の書き出し手順の全文は [assets/cicd-buildspec.yml](../assets/cicd-buildspec.yml)。`.env.production` 焼き込みはローテーション後に再デプロイが必要。

### `sst.Secret` からの移行

1. SSM（非機密）と Secrets Manager（機密）をステージ別に作成
2. CodeBuild ロールに `parameter/${AppName}/*` と `secret:${AppName}/*` を付与
3. [assets/cicd-buildspec.yml](../assets/cicd-buildspec.yml) 相当の `parameter-store` / `secrets-manager` と `.env.production` 書き出しを追加
4. `Resource.XxxSecret.value` → t3.env
5. `sst.Secret` 定義と `link` から削除
6. `.env.example` / `.env.local` を用意し `sst secret set` を停止
7. 不要な `/sst/*` 向け権限・旧シークレットを整理（他依存確認後）
