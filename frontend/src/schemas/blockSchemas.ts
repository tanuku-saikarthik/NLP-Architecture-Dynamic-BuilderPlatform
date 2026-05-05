import { BlockLibraryItem, BlockType, ParameterFieldSchema } from "../types/architecture";

export const STAGE_LABELS: Record<BlockType, string> = {
  transformer: "Transformer Encoder",
  sequence_model: "Sequence Model",
  attention_pooling: "Attention / Pooling",
  regularization: "Regularization",
  output_head: "Output Head"
};

export const STAGE_ORDER: BlockType[] = [
  "transformer",
  "sequence_model",
  "attention_pooling",
  "regularization",
  "output_head"
];

export const BLOCK_LIBRARY: BlockLibraryItem[] = [
  {
    stage: "transformer",
    name: "bert-base-uncased",
    description: "BERT base encoder for token contextualization.",
    defaults: {
      max_seq_length: 128,
      fine_tune: true,
      unfreeze_last_n_layers: 0
    }
  },
  {
    stage: "transformer",
    name: "roberta-base",
    description: "RoBERTa base encoder with robust pretraining.",
    defaults: {
      max_seq_length: 128,
      fine_tune: true,
      unfreeze_last_n_layers: 0
    }
  },
  {
    stage: "transformer",
    name: "distilbert-base-uncased",
    description: "Compact DistilBERT encoder for fast iteration.",
    defaults: {
      max_seq_length: 128,
      fine_tune: true,
      unfreeze_last_n_layers: 0
    }
  },
  {
    stage: "sequence_model",
    name: "LSTM",
    description: "Long short-term memory layer for sequence dynamics.",
    defaults: {
      hidden_size: 256,
      num_layers: 1,
      bidirectional: false,
      dropout: 0.1
    }
  },
  {
    stage: "sequence_model",
    name: "GRU",
    description: "Gated recurrent unit for efficient sequence modeling.",
    defaults: {
      hidden_size: 256,
      num_layers: 1,
      bidirectional: false,
      dropout: 0.1
    }
  },
  {
    stage: "sequence_model",
    name: "BiLSTM",
    description: "Bidirectional LSTM for richer context aggregation.",
    defaults: {
      hidden_size: 256,
      num_layers: 1,
      bidirectional: true,
      dropout: 0.1
    }
  },
  {
    stage: "attention_pooling",
    name: "Self-Attention",
    description: "Multi-head self-attention refinement over sequence states.",
    defaults: {
      num_heads: 8
    }
  },
  {
    stage: "attention_pooling",
    name: "Pooling",
    description: "Collapse sequence into fixed vector (mean/max/cls).",
    defaults: {
      mode: "mean"
    }
  },
  {
    stage: "regularization",
    name: "Dropout",
    description: "Stochastic regularization before output head.",
    defaults: {
      rate: 0.1
    }
  },
  {
    stage: "output_head",
    name: "FCN",
    description: "Fully-connected output head for classification/regression.",
    defaults: {
      task: "classification",
      num_classes: 2,
      num_outputs: 1
    }
  },
  {
    stage: "output_head",
    name: "CRF",
    description: "Conditional random field head for sequence labeling.",
    defaults: {
      num_tags: 5
    }
  }
];

const schemas: Record<string, ParameterFieldSchema[]> = {
  "transformer:bert-base-uncased": [
    { key: "max_seq_length", label: "Max Sequence Length", type: "number", min: 8, max: 1024, step: 1 },
    { key: "fine_tune", label: "Fine Tune", type: "boolean" },
    { key: "unfreeze_last_n_layers", label: "Unfreeze Last N Layers", type: "number", min: 0, max: 24, step: 1 }
  ],
  "transformer:roberta-base": [
    { key: "max_seq_length", label: "Max Sequence Length", type: "number", min: 8, max: 1024, step: 1 },
    { key: "fine_tune", label: "Fine Tune", type: "boolean" },
    { key: "unfreeze_last_n_layers", label: "Unfreeze Last N Layers", type: "number", min: 0, max: 24, step: 1 }
  ],
  "transformer:distilbert-base-uncased": [
    { key: "max_seq_length", label: "Max Sequence Length", type: "number", min: 8, max: 1024, step: 1 },
    { key: "fine_tune", label: "Fine Tune", type: "boolean" },
    { key: "unfreeze_last_n_layers", label: "Unfreeze Last N Layers", type: "number", min: 0, max: 12, step: 1 }
  ],
  "sequence_model:LSTM": [
    { key: "hidden_size", label: "Hidden Size", type: "number", min: 16, max: 4096, step: 1 },
    { key: "num_layers", label: "Number of Layers", type: "number", min: 1, max: 8, step: 1 },
    { key: "bidirectional", label: "Bidirectional", type: "boolean" },
    { key: "dropout", label: "Dropout", type: "number", min: 0, max: 0.9, step: 0.05 }
  ],
  "sequence_model:GRU": [
    { key: "hidden_size", label: "Hidden Size", type: "number", min: 16, max: 4096, step: 1 },
    { key: "num_layers", label: "Number of Layers", type: "number", min: 1, max: 8, step: 1 },
    { key: "bidirectional", label: "Bidirectional", type: "boolean" },
    { key: "dropout", label: "Dropout", type: "number", min: 0, max: 0.9, step: 0.05 }
  ],
  "sequence_model:BiLSTM": [
    { key: "hidden_size", label: "Hidden Size", type: "number", min: 16, max: 4096, step: 1 },
    { key: "num_layers", label: "Number of Layers", type: "number", min: 1, max: 8, step: 1 },
    { key: "bidirectional", label: "Bidirectional", type: "boolean" },
    { key: "dropout", label: "Dropout", type: "number", min: 0, max: 0.9, step: 0.05 }
  ],
  "attention_pooling:Self-Attention": [
    { key: "num_heads", label: "Number of Heads", type: "number", min: 1, max: 24, step: 1 }
  ],
  "attention_pooling:Pooling": [
    { key: "mode", label: "Pooling Mode", type: "select", options: ["mean", "max", "cls"] }
  ],
  "regularization:Dropout": [
    { key: "rate", label: "Dropout Rate", type: "number", min: 0, max: 0.9, step: 0.05 }
  ],
  "output_head:FCN": [
    { key: "task", label: "Task", type: "select", options: ["classification", "regression"] },
    { key: "num_classes", label: "Num Classes", type: "number", min: 2, max: 1000, step: 1 },
    { key: "num_outputs", label: "Num Outputs", type: "number", min: 1, max: 1000, step: 1 }
  ],
  "output_head:CRF": [
    { key: "num_tags", label: "Num Tags", type: "number", min: 2, max: 1000, step: 1 }
  ]
};

export const getParameterSchema = (type: BlockType, name: string): ParameterFieldSchema[] => {
  return schemas[`${type}:${name}`] ?? [];
};

export const getLibraryByStage = (stage: BlockType): BlockLibraryItem[] => {
  return BLOCK_LIBRARY.filter((item) => item.stage === stage);
};

export const buildBlockId = (): string => {
  return `blk_${Math.random().toString(36).slice(2, 9)}`;
};
