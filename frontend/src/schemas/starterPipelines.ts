import { Architecture, Block, BuilderTask } from "../types/architecture";

const withEnabled = (blocks: Block[]): Block[] => {
  return blocks.map((block) => ({
    ...block,
    enabled: block.enabled !== false
  }));
};

const STARTERS: Record<BuilderTask, Architecture> = {
  text_classification: {
    name: "text_classification_starter",
    description: "Strong baseline for sentence-level classification tasks.",
    task_type: "classification",
    blocks: withEnabled([
      {
        id: "starter_t1",
        type: "transformer",
        name: "roberta-base",
        params: {
          max_seq_length: 256,
          fine_tune: true,
          unfreeze_last_n_layers: 4
        },
        position: { x: 40, y: 120 }
      },
      {
        id: "starter_t2",
        type: "attention_pooling",
        name: "Pooling",
        params: {
          mode: "mean"
        },
        position: { x: 340, y: 120 }
      },
      {
        id: "starter_t3",
        type: "output_head",
        name: "FCN",
        params: {
          task: "classification",
          num_classes: 2,
          num_outputs: 1
        },
        position: { x: 640, y: 120 }
      }
    ])
  },
  emotion_recognition: {
    name: "emotion_recognition_starter",
    description: "Emotion recognition baseline with contextual + recurrent encoding.",
    task_type: "classification",
    blocks: withEnabled([
      {
        id: "starter_e1",
        type: "transformer",
        name: "bert-base-uncased",
        params: {
          max_seq_length: 256,
          fine_tune: true,
          unfreeze_last_n_layers: 6
        },
        position: { x: 20, y: 120 }
      },
      {
        id: "starter_e2",
        type: "sequence_model",
        name: "BiLSTM",
        params: {
          hidden_size: 256,
          num_layers: 1,
          bidirectional: true,
          dropout: 0.2
        },
        position: { x: 300, y: 120 }
      },
      {
        id: "starter_e3",
        type: "attention_pooling",
        name: "Pooling",
        params: {
          mode: "mean"
        },
        position: { x: 580, y: 120 }
      },
      {
        id: "starter_e4",
        type: "regularization",
        name: "Dropout",
        params: {
          rate: 0.2
        },
        position: { x: 840, y: 120 }
      },
      {
        id: "starter_e5",
        type: "output_head",
        name: "FCN",
        params: {
          task: "classification",
          num_classes: 6,
          num_outputs: 1
        },
        position: { x: 1080, y: 120 }
      }
    ])
  },
  named_entity_recognition: {
    name: "ner_crf_starter",
    description: "Token-level NER starter with BiLSTM-CRF style inductive bias.",
    task_type: "sequence_labeling",
    blocks: withEnabled([
      {
        id: "starter_n1",
        type: "transformer",
        name: "distilbert-base-uncased",
        params: {
          max_seq_length: 256,
          fine_tune: true,
          unfreeze_last_n_layers: 4
        },
        position: { x: 20, y: 120 }
      },
      {
        id: "starter_n2",
        type: "sequence_model",
        name: "BiLSTM",
        params: {
          hidden_size: 256,
          num_layers: 1,
          bidirectional: true,
          dropout: 0.1
        },
        position: { x: 320, y: 120 }
      },
      {
        id: "starter_n3",
        type: "regularization",
        name: "Dropout",
        params: {
          rate: 0.1
        },
        position: { x: 620, y: 120 }
      },
      {
        id: "starter_n4",
        type: "output_head",
        name: "CRF",
        params: {
          num_tags: 9
        },
        position: { x: 900, y: 120 }
      }
    ])
  },
  sentiment_analysis: {
    name: "sentiment_analysis_starter",
    description: "Compact sentiment classifier baseline for rapid experimentation.",
    task_type: "classification",
    blocks: withEnabled([
      {
        id: "starter_s1",
        type: "transformer",
        name: "distilbert-base-uncased",
        params: {
          max_seq_length: 192,
          fine_tune: true,
          unfreeze_last_n_layers: 2
        },
        position: { x: 40, y: 120 }
      },
      {
        id: "starter_s2",
        type: "attention_pooling",
        name: "Pooling",
        params: {
          mode: "cls"
        },
        position: { x: 360, y: 120 }
      },
      {
        id: "starter_s3",
        type: "output_head",
        name: "FCN",
        params: {
          task: "classification",
          num_classes: 3,
          num_outputs: 1
        },
        position: { x: 660, y: 120 }
      }
    ])
  }
};

export const getStarterPipeline = (task: BuilderTask): Architecture => {
  return JSON.parse(JSON.stringify(STARTERS[task])) as Architecture;
};

export const DEFAULT_STARTER_TASK: BuilderTask = "text_classification";
