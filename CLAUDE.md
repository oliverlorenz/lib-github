# CLAUDE.md

TypeScript library published as `@oliverlorenz/lib-github` to the GitHub npm registry. Thin wrapper/helper layer around `@octokit/rest` for common GitHub automation tasks (branches, commits, notifications, pull requests).

## Commands

```bash
npm test              # build + vitest with coverage (also runs on pre-commit)
npm run test:watch    # vitest watch mode with HTML coverage
npm run build         # tsc compile → dist/
npm run lint:eslint   # ESLint (also runs on pre-push)
npm run lint:prettier # Prettier format check (also runs on pre-push)
npm run lint:types    # tsc --noEmit + tsc-strict plugin
npm run lint:knip     # knip — unused exports, files, dependencies
npm run lint:md       # markdownlint — markdown syntax in all *.md files
npm run lint:readme   # check README.md has required sections (Installation, Usage)
npm run lint:links    # check all links in README.md are reachable (local only, not in CI)
npm run lint:publint  # publint — package.json exports/main/types correctly configured
npm run lint:attw     # are-the-types-wrong — TypeScript types correctly exported (needs dist/)
npm run lint:audit    # audit-ci — fail on high-severity vulnerabilities in runtime dependencies
npm run check:all     # run all git hooks locally
```

Git hooks: pre-commit runs `test`; pre-push runs `lint:eslint && lint:prettier && test`.

**Before every commit:** run `npm run lint:eslint && npm run lint:prettier` and fix all issues first. The pre-push hook will catch failures anyway, but fixing them before commit avoids a broken commit history.

## Release & versioning

Releases are fully automated via `semantic-release`. No manual steps required after merging.

**The PR title is the release signal.** Because all PRs are squash-merged, the PR title becomes the commit message on `main`. `semantic-release` reads these commits to determine the version bump, generate `CHANGELOG.md`, create the GitHub Release, and publish to GitHub Packages.

| PR title prefix | Version bump | In release notes |
| --- | --- | --- |
| `feat: …` | minor (1.**x**.0) | ✅ Features |
| `fix: …` | patch (1.x.**x**) | ✅ Bug Fixes |
| `perf: …` / `revert: …` | patch (1.x.**x**) | ✅ |
| `feat!: …` or `BREAKING CHANGE:` in body | major (**x**.0.0) | ✅ Breaking |
| `refactor: …` / `docs: …` / `chore: …` / `ci: …` / `test: …` / `build: …` | no release | — |

**When writing PR titles:**

- Use imperative, lowercase: `feat: add group search` not `feat: Added group search`
- Scope is optional: `feat(groups): add search` is fine
- Breaking change via `!` suffix: `feat!: change constructor signature`
- For breaking changes, also fill in the "Breaking changes" section of the PR template with migration instructions

**Do not:**

- Create `chore(release): …` commits manually — those are written back by `semantic-release`
- Bump the version in `package.json` manually — `semantic-release` owns the version
- Edit `CHANGELOG.md` manually — it is auto-generated

## Structure

```text
src/
  GitHubService.ts   - GitHubService class wrapping @octokit/rest calls
  Types.ts           - Domain/response types
  index.ts           - Barrel re-exports the public API
  demo.ts            - Manual local script for exercising GitHubService (not published, not linted as part of the library API)
```

This is a flat, single-service module — not the domain-per-folder layout used in some other repos generated from this template. Keep new GitHub API wrappers as methods on `GitHubService` unless the surface grows large enough to warrant splitting into multiple services.

## TypeScript rules

Strict mode is fully enabled. The ESLint config enforces:

- `@typescript-eslint/explicit-function-return-type: error` — every function needs an explicit return type
- `@typescript-eslint/explicit-member-accessibility: error` — every class member needs `public`/`private`/`protected` (constructors excluded)
- `@typescript-eslint/no-non-null-assertion: error` — no `!` operator (disabled in `*.test.ts`)
- `@typescript-eslint/no-explicit-any: error` — no `any`; type Octokit responses explicitly instead
- `@typescript-eslint/naming-convention: error` — classes/interfaces/enums/typeAliases must be PascalCase
- `@typescript-eslint/no-floating-promises: error` — all promises must be awaited or explicitly handled
- `@typescript-eslint/no-unused-vars: error` — underscore prefix `_foo` exempts from the rule
- `check-file/filename-naming-convention: error` — all `.ts` files in `src/` must use KEBAB_CASE
- `@typescript-eslint/consistent-type-imports: error` — type-only imports must use `import type`
- `@typescript-eslint/strict-boolean-expressions: error` — no implicit boolean coercions (`if (str)` → `if (str !== '')`)
- `@typescript-eslint/prefer-nullish-coalescing: error` — use `??` instead of `||` for null/undefined fallbacks
- `@typescript-eslint/no-unnecessary-condition: error` — no always-true or always-false conditions
- `@typescript-eslint/member-ordering: error` — class member order: static fields → static methods → constructor → instance fields → public methods → private methods
- `no-only-tests/no-only-tests: error` — no `test.only` or `describe.only` in test files
- `@typescript-eslint/require-await: error` — `async` functions must contain at least one `await`
- `@typescript-eslint/no-misused-promises: error` — no Promises in `forEach`, `if()` conditions etc.
- `@typescript-eslint/switch-exhaustiveness-check: error` — switch over union types must cover all cases
- No comments describing what code does — prefer self-documenting names

## Testing

- Test files colocated with source: `GitHubService.test.ts` next to `GitHubService.ts`
- Use `vitest-mock-extended` (`mock<T>()`) to mock the `Octokit` client
- Tests must be deterministic and stateless — no reliance on live GitHub API calls
- Follow Arrange-Act-Assert (AAA) pattern; each test covers exactly one behavior
- Use descriptive test names that explain the scenario and expected outcome
- Do not write tests for `*.types.ts`-style type-only files
- ESM only — the package has no CommonJS build; consumers must `import`, not `require`

## README

Every code change that adds, removes, or alters public API behaviour must also update `README.md`. This includes new methods, changed signatures, new types, and changed constructor parameters. The README is the primary documentation for library consumers.

## Workflow

**Every change starts with a GitHub Issue.**
Before any implementation begins, the requirements must be defined and captured in a GitHub Issue. Do not write any code, create branches, or open PRs until an Issue exists and the requirements are clear. Refuse to proceed without one.

**All changes land via Pull Request.**
No direct commits to `main`. Every change goes through a feature branch and a PR.

**At the start of every session:**
Run `git branch` and `git status` to confirm you are on `main` and the working tree is clean before starting new work.

## Requirements

- Node >= 22.0.0
- Publish target: `https://npm.pkg.github.com`
