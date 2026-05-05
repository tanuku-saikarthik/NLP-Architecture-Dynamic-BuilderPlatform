# ERC Pipelines (Emotion Recognition in Conversations)

Emotion recognition benefits from richer sequence inductive bias.

## Suggested architecture

1. Transformer (`bert-base-uncased`)
2. BiLSTM (context consolidation)
3. Mean pooling
4. Dropout
5. FCN head (`num_classes` = emotion labels)

## Research reasoning

- BiLSTM captures forward/backward sequence regularities not always explicit in pooled transformer outputs.
- Moderate dropout (0.1 to 0.3) improves generalization for emotion datasets.

## Notes

- Keep hidden sizes conservative first (e.g., 256).
- Scale only after establishing a clean baseline.
