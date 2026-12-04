# Bachata Spider

Free library of bachata moves, discovered automatically from public videos and replayable slowly. Use the terms in `GLOSSARY.md` (Clip, Move, Combo, Source Video...) and respect the decisions in `docs/adr/` (clips are pointers into YouTube embeds; static site, git as the database).

## Commands

- Dev: `npm run dev` · Build: `npm run build` (tsc + vite)
- Check: `npm run check` (format + lint + types). There are no tests yet.
- `scripts/discover.ts` and `scripts/prune.ts` are run by the GitHub workflows and write `data/*.json`; do not hand-edit that data without a reason.

Don't run `npm run check` yourself before committing: the commit gate (`.claude/hooks/gate-commands.txt`) already runs it and blocks the commit if it fails, and the edit hook checks each file as you go. Run it by hand only to reproduce a failure the gate or hook reported. In the report, say the gate passed (or paste what failed). Lint has 3 existing `set-state-in-effect` warnings; do not add new ones.

## Claude hooks (`.claude/`)

- After every edit: `vp check --fix` (format + lint) on that file and only the tests related to it. Silent when green; fix whatever it reports.
- Before `git commit` / `gh pr create`: the gate in `.claude/hooks/gate-commands.txt` must pass.
- Blocked: generated output (`dist/`, `coverage/`, lockfile), `.env*`, and hard-coded credentials.
- Bug-fix task? `touch .claude/fix-mode` stops edits to test files (fix the code, not the test); `rm` it afterwards.
- `verifier` subagent (`.claude/agents/verifier.md`): ask it to check finished work in a fresh context.
