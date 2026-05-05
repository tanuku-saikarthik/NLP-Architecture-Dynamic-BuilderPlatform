import { HttpError } from "../errors/HttpError";
import { ArchitecturePayload, AuthorMetadata, Visibility } from "../types/architecture";
import {
  ensureOptionalString,
  ensureRecord,
  ensureString
} from "./common";
import { sanitizeArchitecturePayload } from "./architectureValidator";

export interface ParsedProjectBody {
  name: string;
  description: string;
  visibility: Visibility;
  author: AuthorMetadata;
  architecture: ArchitecturePayload;
  snapshotSummary?: string;
}

export interface ParsedCloneBody {
  name?: string;
  author: AuthorMetadata;
}

export interface ParsedSnapshotBody {
  summary: string;
  architecture?: ArchitecturePayload;
}

const VISIBILITIES: Visibility[] = ["private", "public"];

const normalizeAuthor = (value: unknown, field = "author"): AuthorMetadata => {
  const input = ensureRecord(value ?? {}, field);
  const name = ensureString(input.name ?? "local-user", { field: `${field}.name`, min: 1, max: 120 });
  const id = ensureOptionalString(input.id, { field: `${field}.id`, max: 120, allowEmpty: true });
  return {
    id,
    name
  };
};

const normalizeVisibility = (value: unknown): Visibility => {
  const visibility = ensureString(value ?? "private", { field: "visibility", min: 1, max: 32 });
  if (!VISIBILITIES.includes(visibility as Visibility)) {
    throw new HttpError(400, `visibility must be one of: ${VISIBILITIES.join(", ")}.`);
  }
  return visibility as Visibility;
};

export const canPublish = (author: AuthorMetadata): boolean => {
  const normalized = author.name.trim().toLowerCase();
  return normalized.length > 0 && normalized !== "anonymous";
};

export const parseProjectBody = (value: unknown): ParsedProjectBody => {
  const input = ensureRecord(value, "project");
  const name = ensureString(input.name, { field: "name", min: 1, max: 160 });
  const description = ensureOptionalString(input.description, {
    field: "description",
    allowEmpty: true,
    max: 4_000
  });
  const visibility = normalizeVisibility(input.visibility);
  const author = normalizeAuthor(input.author);
  const architecture = sanitizeArchitecturePayload(input.architecture);
  const snapshotSummary = ensureOptionalString(input.snapshot_summary, {
    field: "snapshot_summary",
    allowEmpty: true,
    max: 300
  });

  return {
    name,
    description: description ?? "",
    visibility,
    author,
    architecture,
    snapshotSummary: snapshotSummary?.trim() || undefined
  };
};

export const parseCloneBody = (value: unknown): ParsedCloneBody => {
  const input = ensureRecord(value ?? {}, "clone");
  const name = ensureOptionalString(input.name, { field: "name", min: 1, max: 160 });
  const author = normalizeAuthor(input.author ?? {});

  return {
    name,
    author
  };
};

export const parseSnapshotBody = (value: unknown): ParsedSnapshotBody => {
  const input = ensureRecord(value, "snapshot");
  const summary = ensureOptionalString(input.summary, {
    field: "summary",
    allowEmpty: true,
    max: 300
  });
  const architecture = input.architecture ? sanitizeArchitecturePayload(input.architecture) : undefined;

  return {
    summary: summary?.trim() || "Architecture update",
    architecture
  };
};
