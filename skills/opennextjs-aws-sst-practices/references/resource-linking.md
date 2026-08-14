## 8. Resource リンクとビルド時評価

`Resource.Xxx`（[リンク](https://sst.dev/docs/linking/)）は**ランタイム専用**。`next build` 等のビルドプロセスからの評価は想定外。`SST_RESOURCE_*` は `sst dev` / `sst deploy` 配下のプロセスでのみ有効。

`buildCommand: "exit 0"` だと `next build` は SST リンク無効のまま走る。モジュールトップレベルで `Resource` を読むと "Collecting page data" で失敗する:

```
Error: It does not look like SST links are active.
```

`buildCommand: "exit 0"` 無しでも、静的生成ページから到達可能なトップレベル評価で同様に起き得る（[sst#5227](https://github.com/anomalyco/sst/issues/5227)）。本質はコードの誤用。

**対処**: 呼び出し時まで遅延評価する（SST 自身も lazy 化で同種を解消: [sst#6820](https://github.com/anomalyco/sst/issues/6820)）。

```typescript
// NG
export const tableName = Resource.MainTable.name

// OK
export function getTableName(): string {
  return Resource.MainTable.name
}

// OK（副作用は初回メモ化）
let client: ApiGatewayManagementApiClient | undefined
export function getApiGwClient(): ApiGatewayManagementApiClient {
  if (!client) {
    client = new ApiGatewayManagementApiClient({
      endpoint: Resource.Realtime.managementEndpoint,
    })
  }
  return client
}
```

**罠**: Lambda ハンドラ専用ユーティリティにトップレベル `Resource` があり、それを Next.js（Server Action 等）から import するケース。共有モジュールは到達可能な全ビルドコンテキストを確認する。

**診断**: `Failed to collect page data` の直後に `SST links are active` エラー → import チェーンを遡る。

**非推奨の別解**: `buildCommand: "exit 0"` を外す、または `sst shell -- <build>`。前者は二重ビルドと CI 認証問題を再燃させ、後者は既デプロイ前提で初回 CI に使えない。第一選択は遅延評価。
