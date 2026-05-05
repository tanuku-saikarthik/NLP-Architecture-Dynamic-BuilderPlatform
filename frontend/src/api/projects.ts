import { apiClient } from "./client";
import {
  Architecture,
  AuthorMetadata,
  PublicProjectRecord,
  ProjectRecord,
  ProjectSummary,
  VersionSnapshot,
  Visibility
} from "../types/architecture";

export interface SaveProjectPayload {
  id?: string;
  name: string;
  description?: string;
  visibility: Visibility;
  author: AuthorMetadata;
  architecture: Architecture;
  snapshot_summary?: string;
}

export interface CloneProjectPayload {
  name?: string;
  author: AuthorMetadata;
}

export interface AddSnapshotPayload {
  summary: string;
  architecture: Architecture;
}

export const listProjects = async (): Promise<ProjectSummary[]> => {
  const response = await apiClient.get<ProjectSummary[]>("/projects");
  return response.data;
};

export const listPublicProjects = async (): Promise<PublicProjectRecord[]> => {
  const response = await apiClient.get<PublicProjectRecord[]>("/projects/public/gallery");
  return response.data;
};

export const getProject = async (id: string): Promise<ProjectRecord> => {
  const response = await apiClient.get<ProjectRecord>(`/projects/${id}`);
  return response.data;
};

export const saveProject = async (payload: SaveProjectPayload): Promise<ProjectRecord> => {
  if (payload.id) {
    const response = await apiClient.put<ProjectRecord>(`/projects/${payload.id}`, {
      name: payload.name,
      description: payload.description,
      visibility: payload.visibility,
      author: payload.author,
      architecture: payload.architecture,
      snapshot_summary: payload.snapshot_summary
    });
    return response.data;
  }

  const response = await apiClient.post<ProjectRecord>("/projects", {
    name: payload.name,
    description: payload.description,
    visibility: payload.visibility,
    author: payload.author,
    architecture: payload.architecture,
    snapshot_summary: payload.snapshot_summary
  });
  return response.data;
};

export const clonePublicProject = async (
  sourceProjectId: string,
  payload: CloneProjectPayload
): Promise<ProjectRecord> => {
  const response = await apiClient.post<ProjectRecord>(`/projects/${sourceProjectId}/clone`, payload);
  return response.data;
};

export const listSnapshots = async (projectId: string): Promise<VersionSnapshot[]> => {
  const response = await apiClient.get<VersionSnapshot[]>(`/projects/${projectId}/snapshots`);
  return response.data;
};

export const addSnapshot = async (
  projectId: string,
  payload: AddSnapshotPayload
): Promise<VersionSnapshot> => {
  const response = await apiClient.post<VersionSnapshot>(`/projects/${projectId}/snapshots`, payload);
  return response.data;
};

export const restoreSnapshot = async (projectId: string, snapshotId: string): Promise<ProjectRecord> => {
  const response = await apiClient.post<ProjectRecord>(`/projects/${projectId}/restore/${snapshotId}`);
  return response.data;
};
