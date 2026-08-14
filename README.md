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
npx skills add ainatsuptr/skills --skill <skill-name>
```

The CLI discovers `SKILL.md` files under `skills/` and links them into the agent directories it supports (Cursor, Claude Code, Codex, and other [agentskills.io](https://agentskills.io/) clients).

### Manual install

Copy a skill directory into an agent skills path:

```bash
cp -r skills/<skill-name> ~/.cursor/skills/
cp -r skills/<skill-name> ~/.agents/skills/
```

## Available skills

No public skills yet. New skills will be listed here as they are added under `skills/<skill-name>/`.

## Skill layout

```text
skills/<skill-name>/
├── SKILL.md          # required: frontmatter + instructions
├── scripts/          # optional: executable helpers
├── references/       # optional: docs loaded on demand
└── assets/           # optional: templates and static files
```

Start from [`templates/skill`](templates/skill) when adding a skill. See [CONTRIBUTING.md](CONTRIBUTING.md) for the checklist.

## License

[MIT](LICENSE)

## 日本語

個人開発の Agent Skills コレクションです。公開 GitHub リポジトリそのものが配布物で、専用の publish コマンドはありません。

```bash
npx skills add ainatsuptr/skills
npx skills add ainatsuptr/skills --skill <skill-name>
```

CLI を使わない場合は `skills/<skill-name>` を `~/.cursor/skills/` または `~/.agents/skills/` にコピーしてください。

スキル本体はまだありません。追加時は `skills/<skill-name>/SKILL.md` を置き、この README の一覧と `skills.sh.json` を更新します。
