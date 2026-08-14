## 1. モノレポ構成（Turborepo / Nx）

**ディレクトリ構成** — `sst.config.ts` はリポジトリルートに置き、`package.json` の `workspaces` には含めない。SST リソース（`sst.aws.Nextjs`、`aws.wafv2.WebAcl` 等）は最初から `infra/` にドメイン分割し、`run()` から動的 import する。

```text
my-app/
├── apps/
│   └── web/                 # Next.js（App Router）+ open-next.config.ts + env.ts
├── packages/
│   ├── ui/
│   ├── eslint-config/
│   └── typescript-config/
├── infra/                   # SST(Pulumi) 管理（ドメイン分割）
│   ├── dynamo.ts
│   ├── websocket.ts
│   ├── site.ts
│   └── waf.ts
├── cicd/                    # 素の CloudFormation（SST 管理外）
│   ├── staging.yaml
│   ├── production.yaml
│   └── buildspec.yml
├── docs/
├── sst.config.ts            # ルート直下。workspaces に含めない
├── turbo.json
└── package.json
```

```typescript
// sst.config.ts
async run() {
  await import("./infra/dynamo")
  await import("./infra/websocket")
  await import("./infra/site") // site 側で waf を import する構成でもよい
}
```

`infra/` = SST/Pulumi、`cicd/` = 素の CFn + buildspec。混在禁止。buildspec は **`cicd/buildspec.yml`**（Hard Rules）。

**共通原則** — タスクランナーがビルド順序とキャッシュを管理する。OpenNext / SST の `buildCommand` は無効化して二重ビルドを防ぐ（Hard Rules）。

```typescript
// open-next.config.ts
const config = {
  default: { override: { wrapper: "aws-lambda-streaming" } },
  buildCommand: "exit 0",
  buildOutputPath: ".",
  appPath: ".",
  packageJsonPath: "../../", // ネスト段数に応じて調整
} satisfies OpenNextConfig
```

```typescript
new sst.aws.Nextjs("Site", {
  buildCommand: "exit 0",
})
```

### Turborepo の場合

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "inputs": ["$TURBO_DEFAULT$", ".env*"],
      "outputs": [".next/**", "!.next/cache/**"]
    },
    "open-next-build": {
      "dependsOn": ["build"],
      "inputs": ["$TURBO_DEFAULT$", ".env*"],
      "outputs": [".open-next/**"]
    },
    "deploy": {
      "dependsOn": ["open-next-build"],
      "cache": false
    },
    "sst:dev": {
      "cache": false,
      "persistent": true
    }
  }
}
```

```json
{
  "scripts": {
    "build": "next build",
    "open-next-build": "open-next build",
    "deploy": "sst deploy",
    "sst:dev": "sst dev \"bun run dev\""
  }
}
```

```bash
turbo run deploy --filter=web -- --stage production
```

ローカルの `deploy` タスク定義自体は変更不要。**CI では turbo 経由で `sst deploy` しない**（Hard Rules / 「7」）。

### Nx の場合

`next.config.js` に `output: "standalone"` と `experimental.outputFileTracingRoot` を追加する（[Nx + OpenNext](https://opennext.js.org/aws/config/nx)）。

```javascript
const { composePlugins, withNx } = require("@nx/next")
const { join } = require("node:path")

const nextConfig = {
  output: "standalone",
  experimental: {
    outputFileTracingRoot: join(__dirname, "../../"),
  },
}

module.exports = composePlugins(withNx)(nextConfig)
```

```json
{
  "targets": {
    "open-next-build": {
      "executor": "nx:run-commands",
      "dependsOn": ["build"],
      "cache": true,
      "outputs": ["{projectRoot}/.open-next"],
      "options": {
        "cwd": "apps/web",
        "command": "open-next build"
      }
    },
    "deploy": {
      "executor": "nx:run-commands",
      "dependsOn": ["open-next-build"],
      "options": {
        "command": "sst deploy --stage {args.stage}",
        "forwardAllArgs": true
      },
      "defaultConfiguration": "dev",
      "configurations": {
        "production": { "args": ["--stage=production"] },
        "dev": { "args": ["--stage=development"] }
      }
    }
  }
}
```

`open-next-build` の `cwd` は `apps/web` でよいが、**`deploy`（`sst` 系）の cwd はリポジトリルートのまま**（Hard Rules）。`apps/web` を cwd にすると `resource.enc: no such file or directory` になる。理由は「7」。

```bash
nx deploy web --configuration=production
```

**注意点:**

- `sst init` は使わない。`sst.config.ts` を手動作成し `sst install` で型（`.sst/platform/config.d.ts`）だけ解決する
- eslint `ignorePatterns` に `.open-next/**/*`, `.sst/**/*`, `sst.config.ts`
- `packageJsonPath` はネスト段数に合わせて調整

### Turborepo と Nx の対比

| 観点 | Turborepo | Nx |
| --- | --- | --- |
| タスク定義 | `turbo.json`（リポジトリ共通） | 各アプリ `project.json` |
| 依存 | `dependsOn: ["build"]` / `^build` | 同様（`^build` あり） |
| キャッシュ出力 | `outputs` | `outputs`（`{projectRoot}/...`） |
| 実行 | `turbo run <task> --filter=<app>` | `nx <target> <app>` |
| ステージ | 引数 / スクリプト | `configurations` がネイティブ |
