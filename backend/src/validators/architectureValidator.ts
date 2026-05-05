import { HttpError } from "../errors/HttpError";
import { ArchitecturePayload, Block, BlockType, TaskType } from "../types/architecture";
import {
  ensureBoolean,
  ensureFiniteNumber,
  ensureJsonRecord,
  ensureOptionalString,
  ensureRecord,
  ensureString
} from "./common";

const TASK_TYPES: TaskType[] = ["classification", "sequence_labeling"];
const BLOCK_TYPES: BlockType[] = [
  "transformer",
  "sequence_model",
  "attention_pooling",
  "regularization",
  "output_head"
];

const MAX_BLOCK_COUNT = 32;

const ensureTaskType = (value: unknown): TaskType => {
  const taskType = ensureString(value, { field: "architecture.task_type", min: 1, max: 64 });
  if (!TASK_TYPES.includes(taskType as TaskType)) {
    throw new HttpError(400, `architecture.task_type must be one of: ${TASK_TYPES.join(", ")}.`);
  }
  return taskType as TaskType;
};

const ensureBlockType = (value: unknown, index: number): BlockType => {
  const blockType = ensureString(value, { field: `architecture.blocks[${index}].type`, min: 1, max: 64 });
  if (!BLOCK_TYPES.includes(blockType as BlockType)) {
    throw new HttpError(400, `architecture.blocks[${index}].type is invalid.`);
  }
  return blockType as BlockType;
};

const sanitizeBlock = (value: unknown, index: number): Block => {
  const block = ensureRecord(value, `architecture.blocks[${index}]`);
  const id = ensureString(block.id, { field: `architecture.blocks[${index}].id`, min: 1, max: 120 });
  const type = ensureBlockType(block.type, index);
  const name = ensureString(block.name, { field: `architecture.blocks[${index}].name`, min: 1, max: 120 });
  const params = ensureJsonRecord(block.params ?? {}, `architecture.blocks[${index}].params`);
  const enabled = ensureBoolean(block.enabled, `architecture.blocks[${index}].enabled`, true);

  let position: Block["position"] | undefined;
  if (block.position !== undefined && block.position !== null) {
    const parsedPosition = ensureRecord(block.position, `architecture.blocks[${index}].position`);
    const x = ensureFiniteNumber(parsedPosition.x, `architecture.blocks[${index}].position.x`);
    const y = ensureFiniteNumber(parsedPosition.y, `architecture.blocks[${index}].position.y`);
    position = { x, y };
  }

  return {
    id,
    type,
    name,
    params,
    enabled,
    position
  };
};

export const sanitizeArchitecturePayload = (value: unknown): ArchitecturePayload => {
  const input = ensureRecord(value, "architecture");
  const name = ensureString(input.name, { field: "architecture.name", min: 1, max: 160 });
  const description = ensureOptionalString(input.description, {
    field: "architecture.description",
    max: 4_000,
    allowEmpty: true
  });
  const taskType = ensureTaskType(input.task_type);

  if (!Array.isArray(input.blocks)) {
    throw new HttpError(400, "architecture.blocks must be an array.");
  }
  if (input.blocks.length === 0) {
    throw new HttpError(400, "architecture.blocks cannot be empty.");
  }
  if (input.blocks.length > MAX_BLOCK_COUNT) {
    throw new HttpError(400, `architecture.blocks exceeds max count ${MAX_BLOCK_COUNT}.`);
  }

  const blocks = input.blocks.map((block, index) => sanitizeBlock(block, index));
  const ids = new Set<string>();
  blocks.forEach((block) => {
    if (ids.has(block.id)) {
      throw new HttpError(400, `architecture.blocks has duplicate id '${block.id}'.`);
    }
    ids.add(block.id);
  });

  return {
    name,
    description,
    task_type: taskType,
    blocks
  };
};
