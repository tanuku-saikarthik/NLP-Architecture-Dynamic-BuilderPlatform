import { Schema, model, Document } from "mongoose";
import { ArchitecturePayload, Visibility } from "../types/architecture";

export interface ProjectSnapshotDocument {
  snapshot_id: string;
  summary: string;
  timestamp: Date;
  architecture: ArchitecturePayload;
}

export interface ProjectDocument extends Document {
  name: string;
  description?: string;
  visibility: Visibility;
  author: {
    id?: string;
    name: string;
  };
  architecture: ArchitecturePayload;
  snapshots: ProjectSnapshotDocument[];
  createdAt: Date;
  updatedAt: Date;
}

const SnapshotSchema = new Schema<ProjectSnapshotDocument>(
  {
    snapshot_id: {
      type: String,
      required: true
    },
    summary: {
      type: String,
      required: true
    },
    timestamp: {
      type: Date,
      required: true
    },
    architecture: {
      type: Schema.Types.Mixed,
      required: true
    }
  },
  { _id: false }
);

const ProjectSchema = new Schema<ProjectDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      trim: true,
      default: ""
    },
    visibility: {
      type: String,
      enum: ["private", "public"],
      default: "private"
    },
    author: {
      id: {
        type: String,
        trim: true,
        default: ""
      },
      name: {
        type: String,
        trim: true,
        default: "local-user"
      }
    },
    architecture: {
      type: Schema.Types.Mixed,
      required: true
    },
    snapshots: {
      type: [SnapshotSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

ProjectSchema.index({ visibility: 1, updatedAt: -1 });
ProjectSchema.index({ name: "text", description: "text", "author.name": "text" });

export const ProjectModel = model<ProjectDocument>("Project", ProjectSchema);
