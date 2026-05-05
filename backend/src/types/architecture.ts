export type TaskType = "classification" | "sequence_labeling";

export type BlockType =
  | "transformer"
  | "sequence_model"
  | "attention_pooling"
  | "regularization"
  | "output_head";

export type Visibility = "private" | "public";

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

export interface ArchitecturePayload {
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

export interface CodeGenerationResult {
  files: Record<string, string>;
}

export interface ProjectSnapshot {
  snapshot_id: string;
  summary: string;
  timestamp: string;
  architecture: ArchitecturePayload;
}
