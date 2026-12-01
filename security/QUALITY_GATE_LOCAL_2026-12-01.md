# Local quality gate that replaces SonarCloud · 1/12/2026

Status: added next to the Sonar job, **not yet substituted**. The Sonar job is removed only after the new jobs have run on GitHub Actions and the owner confirms.
CLINICALLY_PENDING. No clinical content, safeguard or dose changed.

## 1. Is the permanent free Sonar plan enough?

- Size: yes. Main code analysed by `sonar-project.properties` is about 40,000 non-blank, non-comment lines (rough count by file type; Sonar's own count may differ), under the 50,000 private-line limit, and tests are not counted. Margin is about 20 %.
- Branches: **no**. The Free plan analyses the main branch and pull requests that target it. This project integrates through branches that do not target `main` (PR 163 targets `claude/pr157-integracion-gemini-20261130`), so those pull requests would not be analysed. This limitation was already recorded in `security/README.md` on 17/11/2026 and was the reason to keep a gate independent of the plan.
- Pricing source: https://www.sonarsource.com/plans-and-pricing/ (Free: private projects up to 50k LOC, no expiry). The branch limitation of the Free plan is taken from the project's own earlier record; it was not re-verified on Sonar's site in this session (not verified).
- The scoped token (`SONAR_TOKEN`) belonged to the Team trial, and scoped organisation tokens need Team. The failing job reports `SONAR_TOKEN` missing and then HTTP 403 from SonarCloud. Restoring it needs the owner; this session cannot read or create repository secrets.
- Repository visibility: the GitHub API reports the repository as **public** (`private: false`) and it has no licence file. Nothing was changed. Sonar's free tier for public projects is described by third parties as requiring an OSI licence (not verified on the official site).

## 2. What replaces it

Two jobs in `.github/workflows/security-and-quality.yml`. Semgrep and Trivy already ran there and stay as they are (their baseline and fail-closed rules are unchanged).

| Control | Tool and version | Rule |
|---|---|---|
| Python bugs, security, complexity | Ruff 0.14.10 (`security/ruff.toml`: E9, F, B, S, C901 max 15, PLE, RUF100) | any finding not in the baseline fails; any error-class finding fails |
| TypeScript and JavaScript | ESLint from `app/` (existing `eslint.config.js`) | any error fails; any new warning fails |
| Duplicated code | jscpd 4.0.5 (`security/jscpd.json`) | above 3 % or any clone not in the baseline fails |
| Coverage of changed lines | diff-cover 9.7.2 on the real combined measurements (Linux, Windows, portable) and Vitest lcov | below 80 % fails; no executable new line passes, as in Sonar |
| Security patterns, dependencies, secrets, IaC | Semgrep and Trivy (existing) | unchanged |

- Thresholds are in `security/quality-thresholds.json` and a test fails if they become weaker than the replaced gate (80 % new-code coverage, 3 % duplication, 0 errors).
- `security/quality-baseline.json` classifies findings that already existed (120 Ruff, 12 ESLint warnings, 3 clones). It accepts nothing: a finding that is not listed fails, and an exception needs an owner, justification and review date.
- Changed source files that no coverage report mentions (a new module no test imports) count as fully uncovered. A first probe showed that `diff-cover` alone passes them with zero new lines; the gate now reads the change's diff and the files named by the measured reports.
- Fail closed: an empty or malformed report, an analysis of zero files, or an event with no comparison base is an error or "NOT EXECUTED", never a pass. Nothing is `continue-on-error`.
- Tools are installed from hash-locked files (`security/requirements-quality.txt`, `security/quality-tools/package-lock.json`).
- Only metadata is published (rule, file, line, severity, hashes), for 7 days.

## 3. Sonar checks that are NOT covered

- Thousands of Sonar code-smell rules and maintainability, reliability and security ratings (A to E) on new code.
- Cognitive complexity (Sonar S3776); McCabe complexity is the closest free measure and counts differently.
- Security hotspot review workflow and taint-flow analysis between functions and files (Semgrep local rules cover patterns, not full data flow).
- Type-aware rules for TypeScript and Python (typescript-eslint runs without type information; there is no mypy or pyright gate).
- Rules for CSS, HTML and YAML files, and Sonar's GitHub Actions workflow rules.
- The Sonar dashboard, history and pull-request decoration.
- Duplication is measured by jscpd with different tokenisation, so the percentages are not comparable one to one.

## 4. Validation and substitution

1. Run both jobs on GitHub Actions on the branch that adds them (this change), against the integration base.
2. If both pass, and a deliberately failing probe fails them (to show the gate is not decorative), the owner confirms and the `sonarqube` job and its coverage-combination duplicate are removed in a separate change.
3. Until then the Sonar job keeps failing for lack of credentials, visibly; it is not hidden or converted into a warning.
