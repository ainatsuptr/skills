# AGENTS.md

Guidance for coding agents working in this repository.

## Repository overview

Catalog of Agent Skills for Grok Build (Cursor), Claude Code, Codex, and other [agentskills.io](https://agentskills.io/) clients. The installable units live under `skills/`. `templates/skill` is a copy source and must not be moved under `skills/`. The starter file is `TEMPLATE.md` (not `SKILL.md`) so the skills CLI does not list it.

Install command for consumers:

```bash
npx skills add ainatsuptr/skills
```

## Create a skill

1. Copy `templates/skill` to `skills/<skill-name>/`.
2. Rename `TEMPLATE.md` to `SKILL.md`. Set `name` in `SKILL.md` to the directory name (kebab-case).
3. Write a third-person `description` that includes both what and when.
4. Keep `SKILL.md` under 500 lines. Put long material in `references/` and point to it from `SKILL.md`.
5. Prefer scripts in `scripts/` over inline code for fragile or repetitive steps.
6. Update README.md Available skills and `skills.sh.json` groupings when adding a public skill.

### Directory layout

```text
skills/{skill-name}/
  SKILL.md
  scripts/          # optional
  references/       # optional
  assets/           # optional
```

### Frontmatter

```markdown
---
name: {skill-name}
description: What the skill does and when to use it. Include trigger phrases.
license: MIT
metadata:
  author: ainatsuptr
  version: "1.0.0"
---
```

`name` constraints: lowercase `a-z`, `0-9`, hyphens; 1-64 chars; no leading, trailing, or consecutive hyphens; must match the parent directory.

## Do not

- Place `SKILL.md` at the repository root (this is a multi-skill catalog).
- Nest skills as `skills/<category>/<name>/` unless discovery requires it. Group on skills.sh with `skills.sh.json` instead.
- Copy third-party skills into this repository.
- Commit `.env` files, keys, or credentials.

## Validation

CI validates each `skills/*/SKILL.md` with `skills-ref`. Empty `skills/` (gitkeep only) is a successful no-op.

```bash
skills-ref validate ./skills/<skill-name>
```

Follow `.grok/skills/verify/SKILL.md` before opening or updating a PR, and report the exact commands run and their results.

## Workflow & quality

- Keep each PR small and focused on one goal. Do not push directly to `main`.
- Do not leave dead files, unused scripts, or excuse comments.
- If the same validation error occurs twice, stop and document the log and hypothesis rather than stacking patches.

## Security (Vault rules)

- Never read, print, or commit `.env*`, `*.pem`, `*.key`, `*.crt`, cookie files, `~/.ssh/*`, `~/.aws/*`, or `~/.gcp/*`.
- Never run `git push --force`, `git reset --hard`, or unapproved deploy/release/publish commands.

## Model & usage

- Cloud agents use `grok-4.7` with fast mode off (`{"fast": "false"}`). Do not use fast models.
- Only run multi-model parallel reviews (arena / panel) when explicitly requested by the owner.
