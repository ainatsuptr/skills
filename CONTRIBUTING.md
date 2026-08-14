# Contributing

This repository is a catalog of Agent Skills. Each skill is a directory under `skills/` with a required `SKILL.md`.

## Add a skill

1. Copy [`templates/skill`](templates/skill) to `skills/<skill-name>/`.
2. Rename `TEMPLATE.md` to `SKILL.md`. The directory name must match the `name` field in `SKILL.md`.
3. Fill in `SKILL.md` frontmatter and instructions.
4. Add optional `scripts/`, `references/`, and `assets/` only when the agent needs them.
5. List the skill in [README.md](README.md) under Available skills.
6. Add the skill slug to a group in [skills.sh.json](skills.sh.json) once you have a category. Leave `groupings` empty until then; ungrouped skills still appear on skills.sh.

Do not put templates or examples under `skills/`. The CLI walks that tree and would install them. Keep the starter file named `TEMPLATE.md` so `npx skills add --list` does not treat it as a skill.

## `SKILL.md` rules

Follow the [Agent Skills specification](https://agentskills.io/specification):

- `name`: 1-64 characters, lowercase letters, numbers, and hyphens. No leading, trailing, or consecutive hyphens.
- `description`: 1-1024 characters. State what the skill does and when to use it. Write in third person.
- Keep the markdown body under 500 lines. Move detail into `references/`.
- Link supporting files one level deep from `SKILL.md`.
- Use relative paths (`scripts/example.py`, `references/REFERENCE.md`).

Recommended optional frontmatter:

```yaml
license: MIT
metadata:
  author: ainatsuptr
  version: "1.0.0"
```

## Validate locally

When `skills-ref` is available:

```bash
skills-ref validate ./skills/<skill-name>
```

CI runs the same check on every `skills/*/SKILL.md` via [`.github/workflows/validate-skills.yml`](.github/workflows/validate-skills.yml).

## Git

Use git-flow:

- Create features from `develop`: `feature/<skill-name>`
- Merge features into `develop` only
- Publish through `release/*` into `main` and back into `develop`
- Do not commit directly to `main`
