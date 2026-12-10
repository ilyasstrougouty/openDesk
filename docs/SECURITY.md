# Security

Security invariants and threat boundaries for `opendesk`.

## Non-Negotiable Rules
- **Secrets:** Never commit API keys, tokens, credentials, or `.env` files to the repository.
- **Boundary validation:** Validate and sanitize all untrusted inputs at the edge (`runtime/` / `repo/`).
- **Least privilege:** Request only the permissions and scopes strictly required.
- **Dependencies:** Prefer minimal, well-maintained dependencies; audit before adding new ones.

## Review Triggers
Changes touching authentication, authorization, persistence, file-system access, or network boundaries require explicit security review and dedicated tests.
