# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for a security problem. Use GitHub's private reporting:
**Security → Report a vulnerability** on this repository. Include what you found, the steps to
reproduce it and the page or file involved. Never include real customer data, passwords or tokens
in a report.

## If a secret is committed by mistake

1. **Rotate it first** (a leaked key, token or password stays readable in git history even after the
   file is fixed).
2. Remove it from the code and keep it in `.env` (git-ignored) or the host's settings.
3. Tell the repository owner, so the history can be cleaned if needed.

## What this repository enforces

- `.env` files and key material are git-ignored (`.gitignore`); `.env.example` holds placeholders only.
- Every push and pull request runs the tests (including the secret and workflow checks), the build,
  `npm audit`, and a gitleaks scan of the whole history.
- Dependabot proposes npm and GitHub Actions updates.
