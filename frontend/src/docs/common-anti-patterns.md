# Common Anti-Patterns

## 1. Over-parameterized stacks too early

Large recurrent blocks + long sequence lengths can waste compute and overfit.

## 2. Publishing anonymous or undocumented pipelines

Public artifacts without context are difficult to reuse or trust.

## 3. Mixing task assumptions

Using CRF for sentence-level classification or FCN for token tagging leads to weak modeling assumptions.

## 4. Untracked architecture edits

If you skip snapshots, it becomes hard to explain performance changes.
