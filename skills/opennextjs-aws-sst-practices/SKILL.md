---
name: opennextjs-aws-sst-practices
description: >-
  SST v4 + OpenNext v4 で Next.js を AWS Lambda/CloudFront へデプロイする個人向け構成ガイド。
  パフォーマンス、WAF（IP 許可リストの有無）、OAC・TLS・レスポンスヘッダ、
  SSM / Secrets Manager、CodePipeline/CodeBuild、Resource 遅延評価を扱う。sst.Secret は使わない。
  sst.config.ts / open-next.config.ts / cicd/*.yaml の作成・編集、または
  SST・OpenNext・AWS への Next.js デプロイ設計時に使用する。
  詳細叙述は references/、コピー用テンプレートは assets/ を読む。
license: MIT
metadata:
  author: ainatsuptr
  version: "1.0.0"
---

# SST + OpenNext + AWS 構成ガイド

Next.js を SST v4 (`sst.aws.Nextjs`) + OpenNext v4 で AWS Lambda / CloudFront にデプロイする際の個人向け構成ガイド。OpenNext、SST、AWS の公式ドキュメントやコミュニティとは無関係です。

| 置き場 | 役割 |
| --- | --- |
| 本ファイル (`SKILL.md`) | 常時読む判断・プロトコル・要約 |
| [`references/`](references/) | SKILL の段階的開示（叙述・表・理由の全文） |
| [`assets/`](assets/) | コピー用テンプレート（`.ts` / `.yaml` / `.yml`） |

## 適用プロトコル

1. **必須ルール** を満たす
2. 該当章の要約（本ファイル）で方針を決める
3. 詳細が必要 → `references/<topic>.md` を読む（段階的開示）
4. 実装 → `assets/<template>` を開いてコピーする
5. [`references/checklist.md`](references/checklist.md) で締め

## 必須ルール

| 制約 | 要点 |
| --- | --- |
| 秘密情報 | `sst.Secret` / `sst secret` / `Resource.*Secret` 禁止。機密は Secrets Manager、非機密は SSM |
| モノレポビルド | `open-next.config.ts` と `sst.aws.Nextjs` の両方で `buildCommand: "exit 0"` |
| `sst` の cwd | `sst deploy` / `sst dev` / `sst remove` は常にリポジトリルートから |
| CI の deploy | `sst deploy` は **turbo 非経由**。`post_build` で `$CODEBUILD_BUILD_SUCCEEDING == 1` 確認後 |
| BuildSpec パス | CodeBuild の `BuildSpec` は `cicd/buildspec.yml` |
| Bun | CI のインストール版は **`package.json` の `packageManager` と同一**にする（`npm install -g bun@<packageManager の版>`）。特定版への固定ではない。**`curl \| bash` 禁止** |
| WAF / CDN 識別 | 論理名・description / CDN `comment` は `` `${appName} - ${$app.stage}` ``。物理名 `name` は `` `${appName}-${$app.stage}` ``（スペース不可。論理名を固定文字列にしない） |
| WAF リージョン | CloudFront 用 `WebAcl`（`scope: "CLOUDFRONT"`）は `us-east-1` provider |
| WAF defaultAction | **IP 許可リストありは `block`（fail-closed）**。IP 許可リストなしはマネージド + RateBased + `allow` |
| WAF RateBased | API 経路があるなら IP 許可リストの有無にかかわらず必須（静的のみ省略可）。URI スコープ例 `/api/`。しきい値はアプリに合わせて調整 |
| レスポンスヘッダ | **本番は Next.js `headers()` と CF Response Headers Policy の両方必須** |
| 保護 | `protection: "oac-with-edge-signing"`。本番 `removal: "retain"` |
| IAM（SST v4） | CodeBuild に **`cloudformation:*` を付けない**。`sst.aws.Nextjs` なら **`cloudfront-keyvaluestore:*` 必須** |
| Resource | `Resource.Xxx` をモジュールトップレベルで評価しない。関数で遅延評価 |
| Environment タグ | `production` \| `staging` に正規化（個人ステージは `staging`） |

## 適用場面

- `sst.config.ts` で `sst.aws.Nextjs(...)`（`home: "aws"`）
- `open-next.config.ts` が存在する
- CI/CD で `sst deploy` する、またはこれから構成する
- 環境変数 / シークレットを参照する（「5」「6」を適用）
- モノレポなら「1」も適用

## 1. モノレポ構成

- `sst.config.ts` はリポジトリルート（workspaces に含めない）
- `infra/` = SST/Pulumi、`cicd/` = 素の CFn。混在禁止
- 双方 `buildCommand: "exit 0"`。`sst` の cwd はルート

全文（Turborepo / Nx / 対比）: [references/monorepo.md](references/monorepo.md)

## 2. パフォーマンス

- OpenNext `wrapper: "aws-lambda-streaming"`
- `output: "standalone"`、モノレポなら `outputFileTracingRoot`
- 変化の少ないデータはアプリ層キャッシュを検討

全文: [references/performance.md](references/performance.md)

## 3. セキュアな設定

| 用途 | defaultAction | ルール | テンプレート |
| --- | --- | --- | --- |
| IP 許可リストなし | `allow` | managed 1–3 → RateBased 4（しきい値はアプリに合わせて調整） | [assets/waf-webacl.ts](assets/waf-webacl.ts) |
| IP 許可リストあり | `block` | managed 1–3 → RateBased 4 → IpSet Allow 5 | [assets/waf-ip-allowlist.ts](assets/waf-ip-allowlist.ts) |

- path 既定 `/api/`。旧 `notStatement` + default allow は **使わない**
- OAC: `protection: "oac-with-edge-signing"`。TLS: `TLSv1.3_2025`
- 本番ヘッダ: Next + CF 両方 → [assets/security-headers.ts](assets/security-headers.ts)
- metrics + sampled 必須。フルアクセスログ（S3）は任意
- シークレット直書き禁止。CI 注入 + `optionalEnv` は可

全文: [references/security.md](references/security.md)

## 4. リソースタグ

- `defaultTags` を `app()` と追加 Provider（WAF 用 `us-east-1` 等）の両方に渡す（継承しない）
- `Environment` は `production` \| `staging` に正規化

全文: [references/resource-tags.md](references/resource-tags.md)

## 5. 環境変数ライフサイクル

```text
Local: .env.local → t3.env
CI: SSM（非機密）+ Secrets Manager（機密）→ .env.production → open-next-build → sst deploy
```

- `@t3-oss/env-nextjs` + Zod。`optionalEnv` で空文字上書き防止
- 禁止: infra への秘密ハードコード。可: CI 注入値の `optionalEnv` 配線

全文: [references/env-lifecycle.md](references/env-lifecycle.md)

## 6. シークレット管理

- 命名: `{app}/{stage}/{secret-name}`
- IAM: `secret:${AppName}/*` の `GetSecretValue`、SSM は `parameter/${AppName}/*`

全文: [references/secrets-manager.md](references/secrets-manager.md)

## 7. CI/CD

- このスキルの例は CodeCommit → EventBridge → CodePipeline → CodeBuild（`cicd/buildspec.yml`）→ `sst deploy`。ソースが違う場合は Source アクションを差し替える
- staging / production はテンプレート分離。production のみ Manual Approval
- Bun は `packageManager` と同一版、`curl | bash` 禁止。`CODEBUILD_BUILD_SUCCEEDING` 確認後に deploy

テンプレート: [assets/cicd-buildspec.yml](assets/cicd-buildspec.yml) / [assets/cicd-staging.yaml](assets/cicd-staging.yaml) / [assets/cicd-production.yaml](assets/cicd-production.yaml)

全文: [references/cicd.md](references/cicd.md)

## 8. Resource リンク

- `Resource.Xxx` はランタイム専用。モジュールトップレベル評価禁止 → 関数で遅延評価
- `buildCommand: "exit 0"` 下でトップレベル評価すると "SST links are active" で失敗する

全文: [references/resource-linking.md](references/resource-linking.md)

## チェックリスト（要約）

必須の確認だけここに置く。全文は [references/checklist.md](references/checklist.md)。

- [ ] WAF（IP 許可リストなし: managed+RateBased+allow / あり: fail-closed+RateBased+IpSet allow）
- [ ] 本番: Next + CF セキュリティヘッダ、OAC、TLS 1.3
- [ ] 機密=SM / 非機密=SSM。Bun は `packageManager` と同一版。turbo 非経由でルートから `sst deploy`
- [ ] `Resource` 遅延評価。Environment タグ正規化

## References（段階的開示）

| パス | いつ読むか |
| --- | --- |
| [references/monorepo.md](references/monorepo.md) | モノレポ / Turborepo / Nx |
| [references/performance.md](references/performance.md) | ストリーミング・ビルド出力 |
| [references/security.md](references/security.md) | WAF・OAC・TLS・ヘッダ・可観測性 |
| [references/resource-tags.md](references/resource-tags.md) | タグ・Environment 正規化 |
| [references/env-lifecycle.md](references/env-lifecycle.md) | SSM/SM/.env/t3.env |
| [references/secrets-manager.md](references/secrets-manager.md) | シークレット命名・IAM |
| [references/cicd.md](references/cicd.md) | CI/CD 叙述・IAM 方針 |
| [references/resource-linking.md](references/resource-linking.md) | Resource 遅延評価 |
| [references/checklist.md](references/checklist.md) | 完全チェックリスト |

## Assets（コピー用テンプレート）

| パス | いつ使うか |
| --- | --- |
| [assets/waf-webacl.ts](assets/waf-webacl.ts) | IP 許可リストなしの WAF |
| [assets/waf-ip-allowlist.ts](assets/waf-ip-allowlist.ts) | IP 許可リストあり（fail-closed）の WAF |
| [assets/security-headers.ts](assets/security-headers.ts) | Next + CF ヘッダ |
| [assets/cicd-buildspec.yml](assets/cicd-buildspec.yml) | CodeBuild buildspec |
| [assets/cicd-staging.yaml](assets/cicd-staging.yaml) | staging パイプライン / IAM |
| [assets/cicd-production.yaml](assets/cicd-production.yaml) | production（Approval 含む） |
