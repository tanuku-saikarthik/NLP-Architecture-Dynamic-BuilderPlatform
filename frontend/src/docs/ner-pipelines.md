# NER Pipelines

Named Entity Recognition is a sequence labeling task in this platform.

## Suggested architecture

1. Transformer (`distilbert-base-uncased` or `bert-base-uncased`)
2. Optional BiLSTM
3. Optional Dropout
4. CRF output head

## Constraints

- `task_type` must be `sequence_labeling`.
- CRF requires sequence outputs.
- Pooling before CRF is invalid.

## Research rationale

- CRF models label transition consistency (e.g., I-ORG cannot follow B-PER in many schemes).
- Optional BiLSTM can sharpen token interactions for lower-resource datasets.
