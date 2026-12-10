# Reliability

Standards for error handling, observability, performance, and recovery.

## Error Handling
- Fail fast with explicit, actionable error messages at system boundaries.
- Never silently swallow errors.
- Separate expected domain errors from unexpected runtime faults.

## Observability
- Use structured logging with correlation/request IDs where applicable.
- Keep logs readable for both humans and automated agents debugging local runs.

## Local Reproducibility
- Any bug fix should include a regression test that fails before the fix and passes after.
