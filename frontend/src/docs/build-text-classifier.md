# Building Text Classifiers

Text classification is the default task mode for this platform.

## Recommended baseline

1. Transformer encoder (`roberta-base` or `bert-base-uncased`)
2. Pooling (`mean` for stable sentence representation)
3. FCN output head (`classification`)

## Why this works

- Transformer layers provide contextual token features.
- Mean pooling reduces token sequence noise and is robust across datasets.
- FCN provides a straightforward supervised objective.

## Iteration strategy

- Start with the baseline above.
- Add BiLSTM only when you need stronger local sequence bias.
- Use sanity checker warnings to keep parameter growth controlled.
