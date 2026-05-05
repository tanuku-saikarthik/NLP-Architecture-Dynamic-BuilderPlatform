import mongoose from "mongoose";
import { HttpError } from "../errors/HttpError";

const MAX_JSON_DEPTH = 8;
const MAX_ARRAY_LENGTH = 500;

type StringOptions = {
  field: string;
  min?: number;
  max?: number;
  allowEmpty?: boolean;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null && !Array.isArray(value);
};

export const ensureRecord = (value: unknown, field: string): Record<string, unknown> => {
  if (!isRecord(value)) {
    throw new HttpError(400, `${field} must be an object.`);
  }
  return value;
};

export const ensureString = (value: unknown, options: StringOptions): string => {
  if (typeof value !== "string") {
    throw new HttpError(400, `${options.field} must be a string.`);
  }

  const normalized = value.trim();
  const min = options.min ?? 0;
  const max = options.max ?? 10_000;
  const allowEmpty = options.allowEmpty ?? false;

  if (!allowEmpty && normalized.length < Math.max(min, 1)) {
    throw new HttpError(400, `${options.field} cannot be empty.`);
  }

  if (normalized.length > max) {
    throw new HttpError(400, `${options.field} exceeds max length ${max}.`);
  }

  return normalized;
};

export const ensureOptionalString = (value: unknown, options: StringOptions): string | undefined => {
  if (value === undefined || value === null) {
    return undefined;
  }

  return ensureString(value, options);
};

const validateJsonValue = (value: unknown, field: string, depth: number): void => {
  if (depth > MAX_JSON_DEPTH) {
    throw new HttpError(400, `${field} is nested too deeply.`);
  }

  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return;
  }

  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_LENGTH) {
      throw new HttpError(400, `${field} has too many array items.`);
    }
    value.forEach((entry, index) => validateJsonValue(entry, `${field}[${index}]`, depth + 1));
    return;
  }

  if (!isRecord(value)) {
    throw new HttpError(400, `${field} contains an unsupported value.`);
  }

  Object.entries(value).forEach(([key, entry]) => {
    if (key.length > 120) {
      throw new HttpError(400, `${field} has an oversized key.`);
    }
    validateJsonValue(entry, `${field}.${key}`, depth + 1);
  });
};

export const ensureJsonRecord = (value: unknown, field: string): Record<string, unknown> => {
  const record = ensureRecord(value, field);
  validateJsonValue(record, field, 0);
  return record;
};

export const ensureBoolean = (value: unknown, field: string, defaultValue?: boolean): boolean => {
  if (value === undefined || value === null) {
    if (defaultValue === undefined) {
      throw new HttpError(400, `${field} must be a boolean.`);
    }
    return defaultValue;
  }

  if (typeof value !== "boolean") {
    throw new HttpError(400, `${field} must be a boolean.`);
  }

  return value;
};

export const ensureFiniteNumber = (
  value: unknown,
  field: string,
  options?: { min?: number; max?: number }
): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new HttpError(400, `${field} must be a finite number.`);
  }

  if (options?.min !== undefined && value < options.min) {
    throw new HttpError(400, `${field} must be >= ${options.min}.`);
  }

  if (options?.max !== undefined && value > options.max) {
    throw new HttpError(400, `${field} must be <= ${options.max}.`);
  }

  return value;
};

export const parseObjectId = (value: unknown, field: string): string => {
  const id = ensureString(value, { field, min: 3, max: 128 });
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, `${field} is not a valid identifier.`);
  }
  return id;
};
