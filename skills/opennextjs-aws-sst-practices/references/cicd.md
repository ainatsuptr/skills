## 7. CI/CD 構成

このスキルの例は CodeCommit push → EventBridge（`PollForSourceChanges: false`）→ CodePipeline → CodeBuild（`cicd/buildspec.yml`）→ `sst deploy`。ソースが GitHub 等なら Source アクションを差し替える。staging / production は **テンプレートを分ける**（Stages 配列を条件分岐できないため）。production のみ Manual Approval。

### 実装時に読む参照（必須）

| ファイル | 内容 |
| --- | --- |
| [assets/cicd-buildspec.yml](../assets/cicd-buildspec.yml) | install / pre_build / `.env.production` / open-next-build / `CODEBUILD_BUILD_SUCCEEDING` / `sst deploy` |
| [assets/cicd-staging.yaml](../assets/cicd-staging.yaml) | CodeBuild ロール（全 Sid・アクション列挙）+ Pipeline（Source → Build） |
| [assets/cicd-production.yaml](../assets/cicd-production.yaml) | 同上 + Approval。日本語 `CustomData` 付き |

リポジトリ配置:

```text
cicd/
├─ staging.yaml      # ← assets/cicd-staging.yaml を適用
├─ production.yaml   # ← assets/cicd-production.yaml を適用
└─ buildspec.yml     # ← assets/cicd-buildspec.yml を適用
```

### buildspec 要点

- Bun は **`package.json` の `packageManager` と同じ版**を `npm install -g bun@<版>` で入れる（特定版への固定ではない）。**`curl | bash` 禁止**
- 非機密 `parameter-store`、機密 `secrets-manager`
- t3.env 必須キーをすべて `.env.production` に書いてから `open-next-build`
- `post_build` の `sst deploy` は turbo 非経由・リポジトリルート（必須ルール）
- `$CODEBUILD_BUILD_SUCCEEDING` が `1` でないなら deploy しない（CodeBuild は BUILD 失敗後も `post_build` を実行する）

### CodeBuild コンテナ認証と Turborepo Strict Mode

CodeBuild は `AWS_CONTAINER_CREDENTIALS_RELATIVE_URI` で一時認証を注入する。Turborepo Strict Mode は許可していない環境変数を落とすため、`turbo run` 経由の `sst deploy` は `no EC2 IMDS role found` になる。**CI では `bunx sst deploy` を直接実行**する。`open-next-build` までは turbo でよい。Nx `run-commands` も同様のフィルタの有無を確認する。

### なぜ `sst` はルートから実行するか

`sst` の Node 側は `process.chdir($cli.paths.root)` するが、Go バイナリ側は起動時 cwd 基準でパスを解決する。`cd apps/web && sst deploy` だと `path: "apps/web"` が二重連結され、`resource.enc: no such file or directory` になる（`resource.enc` は Runtime.Build 時生成で OpenNext 出力に含まれない）。

### staging と production の差分

| 項目 | staging | production |
| --- | --- | --- |
| `BranchName` Default | `develop` | `main` |
| `SstStage` Default | `staging` | `production` |
| Pipeline Stages | Source → Build | Source → **Approval** → Build |
| Approval `CustomData` | なし | 本番承認の確認事項（ブランチ・コミット・テスト結果）を日本語で明記 |

それ以外のリソース定義・IAM は同一。テンプレートは参照 YAML。

### CodeBuild IAM 方針

ワイルドカード全廃ではなく、**サービス別にアクション列挙**し、アプリ設定だけ ARN スコープする。Sid と役割:

| Sid | スコープ |
| --- | --- |
| `CloudWatchLogs` | 必要 logs アクション列挙（`logs:*` 禁止） |
| `S3BootstrapAndDeploy` | 必要 s3 アクション列挙（`s3:*` 禁止） |
| `SsmAppParameters` | `parameter/${AppName}/*` の Get* |
| `SsmSstParameters` | `parameter/sst/*` の Get/Put/Delete・タグ |
| `SecretsManager` | `secret:${AppName}/*` の `GetSecretValue` |
| `SstDeploy` | Lambda / CloudFront / KVS / DynamoDB / SQS / WAF / IAM / EC2 SG / events / scheduler / ecr / ecs / apigateway 等。`Resource: "*"`。物理名スコープは必須としない（ISR 外の Dynamo/SQS 追加でもテンプレ変更不要） |
| `AcmUsEast1` | `acm:us-east-1:...:certificate/*` |
| `AcmListCertificates` | `acm:ListCertificates` on `*` |
| `Route53` | レコード操作に必要なアクション列挙 |

- **`cloudformation:*` は付けない**（SST v4 = Pulumi）
- `cloudfront:*` と `cloudfront-keyvaluestore:*` は別名前空間。Nextjs では両方必須
- `iam:CreateRole` / `DeleteRole` とセットで `ListInstanceProfilesForRole`・`CreateServiceLinkedRole`。後者漏れはロール削除時のみ露呈
- Artifact バケット: 暗号化・バージョニング・パブリックアクセスブロック
- パイプライン ARN は `!Sub` で物理名（`${AppName}-${SstStage}`）を組み立てる。論理 ID を `${CodePipeline}` のように埋め込むと展開されない
- EventBridge ロールは対象パイプラインの `StartPipelineExecution` のみ
- 先に staging で権限エラーを解消してから production を有効化

本番フロー:

```
push to main → Source → Manual Approval → Build（test → open-next-build → sst deploy）
```

### 適用時の注意

- 例の CodeCommit 名が `AppName` と異なる場合は `CodeCommitRepoName` を分ける
- Approval 通知が必要なら `NotificationArn`
- GitHub 等は `CodeStarSourceConnection` 等へ変更し IAM も見直す
