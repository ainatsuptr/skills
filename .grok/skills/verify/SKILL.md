---
name: verify
description: Use after changing ainatsuptr/skills and before opening a PR, to validate every skill with skills-ref and check catalog integrity.
---

# Verify ainatsuptr/skills

## 1. Validate all skills (matches CI)

```bash
for skill_md in skills/*/SKILL.md; do
  [ -e "$skill_md" ] || continue
  skill_dir=$(dirname "$skill_md")
  skills-ref validate "$skill_dir"
done
```

Pass condition: every `skills/*/SKILL.md` exits 0. If `skills-ref` is not installed locally, note it clearly in the PR and verify the `Validate skills` GitHub Actions workflow passes.

## 2. Catalog structure checks

- Confirm there is NO `SKILL.md` at the repository root.
- Confirm `templates/skill/TEMPLATE.md` has NOT been renamed to `SKILL.md`.
- If a public skill was added or removed, confirm `README.md` and `skills.sh.json` were updated to match.
- Confirm each changed `skills/*/SKILL.md` is under 500 lines and its `name` matches its directory name.

## 3. Security check

- Confirm no secrets, tokens, cookies, or `.env*` contents appear in output, logs, or `git diff`.

## 4. Report

- Exact commands run and their results.
- Catalog checks verified.
- Any step that could not be verified locally and why.
