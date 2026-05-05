# Best Practices

## Keep ablations explicit

- Disable one block at a time.
- Snapshot each change.
- Compare against the previous best run.

## Maintain strong baselines

- Always keep a minimal baseline project.
- Publish only pipelines with clear documented intent.

## Use sanity checker early

- Resolve strong concerns before full training runs.
- Treat warnings as experiment design questions, not hard failures.
