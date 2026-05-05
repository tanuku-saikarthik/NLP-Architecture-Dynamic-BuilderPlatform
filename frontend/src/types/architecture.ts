export type TaskType = "classification" | "sequence_labeling";
export type Visibility = "private" | "public";

export type BlockType =
  | "transformer"
  | "sequence_model"
  | "attention_pooling"
  | "regularization"
  | "output_head";

export type BuilderTask =
  | "text_classification"
  | "emotion_recognition"
  | "named_entity_recognition"
  | "sentiment_analysis";

export interface AuthorMetadata {
  id?: string;
  name: string;
}

export interface Block {
  id: string;
  type: BlockType;
  name: string;
  params: Record<string, unknown>;
  enabled?: boolean;
  position?: {
    x: number;
    y: number;
  };
}

export interface Architecture {
  name: string;
  description?: string;
  task_type: TaskType;
  blocks: Block[];
}

export interface ValidationIssue {
  level: "error" | "warning";
  message: string;
  block_id?: string;
}

export type SanityLevel = "ok" | "warning" | "strong_concern";

export interface SanityCheck {
  level: SanityLevel;
  title: string;
  explanation: string;
  reasoning: string;
  suggestion?: string;
  block_id?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  inferred: Record<string, unknown>;
  sanity_checks: SanityCheck[];
}

export interface GeneratedFiles {
  files: Record<string, string>;
}

export interface VersionSnapshot {
  snapshot_id: string;
  summary: string;
  timestamp: string;
  architecture: Architecture;
}

export interface ProjectSummary {
  _id: string;
  name: string;
  description?: string;
  visibility: Visibility;
  author: AuthorMetadata;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord extends ProjectSummary {
  architecture: Architecture;
  snapshots: VersionSnapshot[];
}

export interface PublicProjectRecord extends ProjectSummary {
  architecture: Architecture;
}

export type FieldType = "number" | "boolean" | "select";

export interface ParameterFieldSchema {
  key: string;
  label: string;
  type: FieldType;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
}

export interface BlockLibraryItem {
  stage: BlockType;
  name: string;
  description: string;
  defaults: Record<string, unknown>;
}
