import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { HttpError } from "../errors/HttpError";
import { ProjectDocument, ProjectModel, ProjectSnapshotDocument } from "../models/Project";
import { ArchitecturePayload } from "../types/architecture";
import { asyncHandler } from "../utils/asyncHandler";
import {
  canPublish,
  parseCloneBody,
  parseProjectBody,
  parseSnapshotBody
} from "../validators/projectValidator";
import { parseObjectId } from "../validators/common";

const MAX_SNAPSHOTS = 200;

const sortedObject = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((entry) => sortedObject(entry));
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return Object.keys(record)
      .sort()
      .reduce<Record<string, unknown>>((result, key) => {
        result[key] = sortedObject(record[key]);
        return result;
      }, {});
  }
  return value;
};

const fingerprintArchitecture = (architecture: ArchitecturePayload): string => {
  return JSON.stringify(sortedObject(architecture));
};

const architectureChanged = (a: ArchitecturePayload, b: ArchitecturePayload): boolean => {
  return fingerprintArchitecture(a) !== fingerprintArchitecture(b);
};

const cloneArchitecture = (architecture: ArchitecturePayload): ArchitecturePayload => {
  return JSON.parse(JSON.stringify(architecture)) as ArchitecturePayload;
};

const buildSnapshot = (architecture: ArchitecturePayload, summary: string): ProjectSnapshotDocument => {
  return {
    snapshot_id: `snap_${randomUUID()}`,
    summary: summary.trim() || "Architecture update",
    timestamp: new Date(),
    architecture: cloneArchitecture(architecture)
  };
};

const appendSnapshot = (project: ProjectDocument, snapshot: ProjectSnapshotDocument): void => {
  project.snapshots.push(snapshot);
  if (project.snapshots.length > MAX_SNAPSHOTS) {
    const extra = project.snapshots.length - MAX_SNAPSHOTS;
    project.snapshots.splice(0, extra);
  }
};

const ensureEditableProject = (project: ProjectDocument): void => {
  if (project.visibility === "public") {
    throw new HttpError(403, "Public pipelines are read-only. Clone to edit.");
  }
};

const parsePagination = (
  query: Request["query"]
): { page: number; limit: number; includeMeta: boolean; search?: string } => {
  const rawPage = Number(query.page ?? 1);
  const rawLimit = Number(query.limit ?? 50);
  const includeMeta = String(query.includeMeta ?? "false") === "true";
  const searchRaw = typeof query.search === "string" ? query.search.trim() : "";

  const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 50;
  const search = searchRaw.length > 0 ? searchRaw : undefined;

  return { page, limit, includeMeta, search };
};

export const createProjectController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const body = parseProjectBody(req.body);
  const architecture: ArchitecturePayload = {
    ...body.architecture,
    name: body.name,
    description: body.description
  };

  if (body.visibility === "public" && !canPublish(body.author)) {
    throw new HttpError(400, "Public pipelines require a valid non-anonymous author name.");
  }

  const initialSnapshot = buildSnapshot(architecture, body.snapshotSummary ?? "Initial architecture created");

  const project = await ProjectModel.create({
    name: body.name,
    description: body.description,
    visibility: body.visibility,
    author: body.author,
    architecture,
    snapshots: [initialSnapshot]
  });

  res.status(201).json(project.toObject());
});

export const listProjectsController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { page, limit, includeMeta, search } = parsePagination(req.query);
  const query = search
    ? {
        $or: [
          { name: { $regex: search, $options: "i" } },
          { description: { $regex: search, $options: "i" } },
          { "author.name": { $regex: search, $options: "i" } }
        ]
      }
    : {};

  const [items, total] = await Promise.all([
    ProjectModel.find(query)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("name description visibility author createdAt updatedAt")
      .lean(),
    ProjectModel.countDocuments(query)
  ]);

  if (includeMeta) {
    res.json({
      items,
      meta: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit)
      }
    });
    return;
  }

  res.json(items);
});

export const listPublicProjectsController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { page, limit, includeMeta, search } = parsePagination(req.query);
  const query: Record<string, unknown> = { visibility: "public" };
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
      { "author.name": { $regex: search, $options: "i" } }
    ];
  }

  const [items, total] = await Promise.all([
    ProjectModel.find(query)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("name description visibility author architecture createdAt updatedAt")
      .lean(),
    ProjectModel.countDocuments(query)
  ]);

  if (includeMeta) {
    res.json({
      items,
      meta: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit)
      }
    });
    return;
  }

  res.json(items);
});

export const getProjectController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = parseObjectId(req.params.id, "project id");
  const project = await ProjectModel.findById(id).lean();

  if (!project) {
    throw new HttpError(404, "Project not found.");
  }

  res.json(project);
});

export const updateProjectController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = parseObjectId(req.params.id, "project id");
  const body = parseProjectBody(req.body);
  const architecture: ArchitecturePayload = {
    ...body.architecture,
    name: body.name,
    description: body.description
  };
  const existing = await ProjectModel.findById(id);

  if (!existing) {
    throw new HttpError(404, "Project not found.");
  }

  if (existing.visibility === "public" && body.visibility === "public") {
    throw new HttpError(403, "Public pipelines are read-only. Clone to edit.");
  }

  if (body.visibility === "public" && !canPublish(body.author)) {
    throw new HttpError(400, "Public pipelines require a valid non-anonymous author name.");
  }

  existing.name = body.name;
  existing.description = body.description;
  existing.visibility = body.visibility;
  existing.author = body.author;

  if (architectureChanged(existing.architecture as ArchitecturePayload, architecture)) {
    existing.architecture = architecture;
    appendSnapshot(
      existing,
      buildSnapshot(architecture, body.snapshotSummary ?? "Project saved with architecture updates")
    );
  }

  await existing.save();
  res.json(existing.toObject());
});

export const deleteProjectController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = parseObjectId(req.params.id, "project id");
  const deleted = await ProjectModel.findByIdAndDelete(id).lean();

  if (!deleted) {
    throw new HttpError(404, "Project not found.");
  }

  res.status(204).send();
});

export const cloneProjectController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = parseObjectId(req.params.id, "source project id");
  const source = await ProjectModel.findById(id).lean();

  if (!source) {
    throw new HttpError(404, "Source pipeline not found.");
  }

  if (source.visibility !== "public") {
    throw new HttpError(400, "Only public pipelines can be cloned.");
  }

  const payload = parseCloneBody(req.body);
  const cloneName = payload.name?.trim() || `${source.name} (Clone)`;
  const clonedArchitecture: ArchitecturePayload = {
    ...(source.architecture as ArchitecturePayload),
    name: cloneName,
    description: source.description || ""
  };

  const clonedSnapshot = buildSnapshot(
    clonedArchitecture,
    `Cloned from public pipeline '${source.name}'`
  );

  const clone = await ProjectModel.create({
    name: cloneName,
    description: source.description || "",
    visibility: "private",
    author: payload.author,
    architecture: clonedArchitecture,
    snapshots: [clonedSnapshot]
  });

  res.status(201).json(clone.toObject());
});

export const listSnapshotsController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = parseObjectId(req.params.id, "project id");
  const project = await ProjectModel.findById(id).select("snapshots").lean();

  if (!project) {
    throw new HttpError(404, "Project not found.");
  }

  const snapshots = [...(project.snapshots || [])].sort(
    (a, b) => new Date(String(b.timestamp)).getTime() - new Date(String(a.timestamp)).getTime()
  );
  res.json(snapshots);
});

export const addSnapshotController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = parseObjectId(req.params.id, "project id");
  const body = parseSnapshotBody(req.body);
  const project = await ProjectModel.findById(id);

  if (!project) {
    throw new HttpError(404, "Project not found.");
  }

  ensureEditableProject(project);

  const architecture = body.architecture
    ? {
        ...body.architecture,
        name: project.name,
        description: project.description || ""
      }
    : (project.architecture as ArchitecturePayload);
  const snapshot = buildSnapshot(architecture, body.summary);

  project.architecture = architecture;
  appendSnapshot(project, snapshot);
  await project.save();

  res.status(201).json(snapshot);
});

export const restoreSnapshotController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = parseObjectId(req.params.id, "project id");
  const snapshotId = ensureSnapshotId(req.params.snapshotId);
  const project = await ProjectModel.findById(id);

  if (!project) {
    throw new HttpError(404, "Project not found.");
  }

  ensureEditableProject(project);

  const snapshot = project.snapshots.find((item) => item.snapshot_id === snapshotId);
  if (!snapshot) {
    throw new HttpError(404, "Snapshot not found.");
  }

  project.architecture = cloneArchitecture(snapshot.architecture);
  appendSnapshot(project, buildSnapshot(snapshot.architecture, `Restored to snapshot: ${snapshot.summary}`));
  await project.save();
  res.json(project.toObject());
});

const ensureSnapshotId = (value: unknown): string => {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    throw new HttpError(400, "snapshot id is required.");
  }
  return normalized;
};
