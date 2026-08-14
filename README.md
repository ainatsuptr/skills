# Agent Skills

Personal collection of Agent Skills for AI coding agents. Skills are packaged instructions, references, and optional scripts that extend agent capabilities.

Skills follow the [Agent Skills](https://agentskills.io/) format.

[![skills.sh](https://skills.sh/b/ainatsuptr/skills)](https://skills.sh/ainatsuptr/skills)

## Installation

Install every skill in this repository:

```bash
npx skills add ainatsuptr/skills
```

Install one skill:

```bash
npx skills add ainatsuptr/skills --skill opennextjs-aws-sst-practices
```

The CLI discovers `SKILL.md` files under `skills/` and links them into the agent directories it supports (Cursor, Claude Code, Codex, and other [agentskills.io](https://agentskills.io/) clients).

### Manual install

Copy a skill directory into an agent skills path:

```bash
cp -r skills/<skill-name> ~/.cursor/skills/
cp -r skills/<skill-name> ~/.agents/skills/
```

## Available skills

### opennextjs-aws-sst-practices

Personal conventions for deploying Next.js to AWS Lambda and CloudFront with SST v4 and OpenNext v4. Covers performance, WAF with or without an IP allowlist, OAC, TLS, response headers, SSM / Secrets Manager, CodePipeline / CodeBuild, and deferred `Resource` evaluation. Does not use `sst.Secret`. This is a personal skill, not affiliated with the OpenNext, SST, or AWS projects.

**Use when:**

- Creating or editing `sst.config.ts`, `open-next.config.ts`, or `cicd/*.yaml`
- Designing a Next.js deploy on SST, OpenNext, or AWS

```bash
npx skills add ainatsuptr/skills --skill opennextjs-aws-sst-practices
```

## Skill layout

```text
skills/<skill-name>/
├── SKILL.md          # required: frontmatter + instructions
├── scripts/          # optional: executable helpers
├── references/       # optional: docs loaded on demand
└── assets/           # optional: templates and static files
```

Start from [`templates/skill`](templates/skill) when adding a skill. Copy it to `skills/<skill-name>/`, then rename `TEMPLATE.md` to `SKILL.md`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the checklist.

## License

[MIT](LICENSE)

## 日本語

個人開発の Agent Skills コレクションです。公開 GitHub リポジトリそのものが配布物で、専用の publish コマンドはありません。

```bash
npx skills add ainatsuptr/skills
npx skills add ainatsuptr/skills --skill opennextjs-aws-sst-practices
```

CLI を使わない場合は `skills/<skill-name>` を `~/.cursor/skills/` または `~/.agents/skills/` にコピーしてください。

収録スキル:

- `opennextjs-aws-sst-practices` — SST v4 + OpenNext v4 で Next.js を AWS Lambda / CloudFront にデプロイする個人向け構成ガイド。OpenNext / SST / AWS 非公式。`sst.Secret` は使いません。
