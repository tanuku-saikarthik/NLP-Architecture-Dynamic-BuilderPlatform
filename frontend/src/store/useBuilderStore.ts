import { create } from "zustand";
import { buildBlockId } from "../schemas/blockSchemas";
import {
  Architecture,
  AuthorMetadata,
  Block,
  BlockLibraryItem,
  ProjectRecord,
  TaskType,
  ValidationResult,
  VersionSnapshot,
  Visibility
} from "../types/architecture";

interface BuilderState {
  projectId?: string;
  architectureName: string;
  description: string;
  taskType: TaskType;
  visibility: Visibility;
  author: AuthorMetadata;
  blocks: Block[];
  selectedBlockId?: string;
  validation?: ValidationResult;
  versionHistory: VersionSnapshot[];
  pendingSnapshots: VersionSnapshot[];
  isPublicReadonly: boolean;

  setProjectMeta: (name: string, description: string) => void;
  setTaskType: (taskType: TaskType) => void;
  setVisibility: (visibility: Visibility) => void;
  setAuthor: (author: AuthorMetadata) => void;
  setProjectId: (projectId?: string) => void;
  addBlock: (item: BlockLibraryItem, position?: { x: number; y: number }) => void;
  removeBlock: (blockId: string) => void;
  toggleBlockEnabled: (blockId: string) => void;
  selectBlock: (blockId?: string) => void;
  updateBlockParams: (blockId: string, params: Record<string, unknown>) => void;
  setBlockPosition: (blockId: string, position: { x: number; y: number }) => void;
  reorderBlocks: (orderedIds: string[]) => void;
  setValidation: (validation?: ValidationResult) => void;
  consumePendingSnapshots: () => VersionSnapshot[];
  requeuePendingSnapshots: (snapshots: VersionSnapshot[]) => void;
  pushSyncedSnapshot: (snapshot: VersionSnapshot) => void;
  setVersionHistory: (snapshots: VersionSnapshot[]) => void;
  restoreFromSnapshot: (snapshot: VersionSnapshot) => void;
  loadProject: (project: ProjectRecord) => void;
  applyArchitecture: (
    architecture: Architecture,
    meta?: { visibility?: Visibility; author?: AuthorMetadata; projectId?: string }
  ) => void;
  toArchitecturePayload: () => Architecture;
  clearAll: () => void;
}

const defaultName = "untitled_nlp_pipeline";

const createLocalSnapshot = (architecture: Architecture, summary: string): VersionSnapshot => ({
  snapshot_id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  summary,
  timestamp: new Date().toISOString(),
  architecture
});

const withEnabledDefaults = (blocks: Block[]): Block[] => {
  return blocks.map((block) => ({
    ...block,
    enabled: block.enabled !== false
  }));
};

export const useBuilderStore = create<BuilderState>((set, get) => {
  const recordSnapshot = (summary: string): void => {
    const state = get();
    const snapshot = createLocalSnapshot(state.toArchitecturePayload(), summary);
    set((current) => ({
      versionHistory: [snapshot, ...current.versionHistory],
      pendingSnapshots: [snapshot, ...current.pendingSnapshots]
    }));
  };

  return {
    architectureName: defaultName,
    description: "",
    taskType: "classification",
    visibility: "private",
    author: { name: "local-user" },
    blocks: [],
    versionHistory: [],
    pendingSnapshots: [],
    isPublicReadonly: false,

    setProjectMeta: (name, description) =>
      set(() => ({
        architectureName: name.trim() ? name : defaultName,
        description
      })),

    setTaskType: (taskType) => set(() => ({ taskType })),

    setVisibility: (visibility) => set(() => ({ visibility })),

    setAuthor: (author) =>
      set(() => ({
        author: {
          id: author.id,
          name: author.name.trim() || "local-user"
        }
      })),

    setProjectId: (projectId) => set(() => ({ projectId })),

    addBlock: (item, position) => {
      let summary = `Added ${item.name} block`;
      set((state) => {
        const nextBlock: Block = {
          id: buildBlockId(),
          type: item.stage,
          name: item.name,
          params: { ...item.defaults },
          enabled: true,
          position: position ?? { x: state.blocks.length * 280, y: 80 }
        };

        const existingIndex = state.blocks.findIndex((block) => block.type === item.stage);
        const nextBlocks = [...state.blocks];

        if (existingIndex >= 0) {
          const previous = nextBlocks[existingIndex];
          nextBlock.position = previous.position ?? nextBlock.position;
          nextBlocks[existingIndex] = nextBlock;
          summary = `Replaced ${previous.name} with ${item.name}`;
        } else {
          nextBlocks.push(nextBlock);
        }

        return {
          blocks: nextBlocks,
          selectedBlockId: nextBlock.id,
          validation: undefined
        };
      });
      recordSnapshot(summary);
    },

    removeBlock: (blockId) => {
      const block = get().blocks.find((entry) => entry.id === blockId);
      set((state) => ({
        blocks: state.blocks.filter((entry) => entry.id !== blockId),
        selectedBlockId: state.selectedBlockId === blockId ? undefined : state.selectedBlockId,
        validation: undefined
      }));
      if (block) {
        recordSnapshot(`Removed ${block.name} block`);
      }
    },

    toggleBlockEnabled: (blockId) => {
      let summary = "Toggled block state";
      set((state) => ({
        blocks: state.blocks.map((block) => {
          if (block.id !== blockId) {
            return block;
          }
          const nextEnabled = !(block.enabled !== false);
          summary = `${nextEnabled ? "Enabled" : "Disabled"} ${block.name}`;
          return {
            ...block,
            enabled: nextEnabled
          };
        }),
        validation: undefined
      }));
      recordSnapshot(summary);
    },

    selectBlock: (blockId) => set(() => ({ selectedBlockId: blockId })),

    updateBlockParams: (blockId, params) => {
      const block = get().blocks.find((entry) => entry.id === blockId);
      set((state) => ({
        blocks: state.blocks.map((entry) =>
          entry.id === blockId
            ? {
                ...entry,
                params: {
                  ...entry.params,
                  ...params
                }
              }
            : entry
        ),
        validation: undefined
      }));
      if (block) {
        recordSnapshot(`Updated ${block.name} parameters`);
      }
    },

    setBlockPosition: (blockId, position) =>
      set((state) => ({
        blocks: state.blocks.map((block) =>
          block.id === blockId
            ? {
                ...block,
                position
              }
            : block
        )
      })),

    reorderBlocks: (orderedIds) =>
      set((state) => {
        const byId = new Map(state.blocks.map((block) => [block.id, block]));
        const reordered: Block[] = [];

        orderedIds.forEach((id) => {
          const block = byId.get(id);
          if (block) {
            reordered.push(block);
          }
        });

        state.blocks.forEach((block) => {
          if (!orderedIds.includes(block.id)) {
            reordered.push(block);
          }
        });

        return { blocks: reordered, validation: undefined };
      }),

    setValidation: (validation) => set(() => ({ validation })),

    consumePendingSnapshots: () => {
      const pending = get().pendingSnapshots;
      set(() => ({ pendingSnapshots: [] }));
      return pending;
    },

    requeuePendingSnapshots: (snapshots) =>
      set((state) => ({
        pendingSnapshots: [...snapshots, ...state.pendingSnapshots]
      })),

    pushSyncedSnapshot: (snapshot) =>
      set((state) => ({
        versionHistory: [snapshot, ...state.versionHistory.filter((item) => item.snapshot_id !== snapshot.snapshot_id)]
      })),

    setVersionHistory: (snapshots) => set(() => ({ versionHistory: snapshots, pendingSnapshots: [] })),

    restoreFromSnapshot: (snapshot) => {
      set(() => ({
        architectureName: snapshot.architecture.name,
        description: snapshot.architecture.description ?? "",
        taskType: snapshot.architecture.task_type,
        blocks: withEnabledDefaults(snapshot.architecture.blocks),
        selectedBlockId: snapshot.architecture.blocks[0]?.id,
        validation: undefined
      }));
      recordSnapshot(`Restored snapshot: ${snapshot.summary}`);
    },

    loadProject: (project) =>
      set(() => ({
        projectId: project._id,
        architectureName: project.architecture.name,
        description: project.description ?? project.architecture.description ?? "",
        taskType: project.architecture.task_type,
        visibility: project.visibility,
        author: project.author,
        blocks: withEnabledDefaults(project.architecture.blocks),
        selectedBlockId: project.architecture.blocks[0]?.id,
        validation: undefined,
        versionHistory: [...(project.snapshots || [])].sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        ),
        pendingSnapshots: [],
        isPublicReadonly: project.visibility === "public"
      })),

    applyArchitecture: (architecture, meta) =>
      set(() => ({
        projectId: meta?.projectId,
        architectureName: architecture.name,
        description: architecture.description ?? "",
        taskType: architecture.task_type,
        visibility: meta?.visibility ?? "private",
        author: meta?.author ?? { name: "local-user" },
        blocks: withEnabledDefaults(architecture.blocks),
        selectedBlockId: architecture.blocks[0]?.id,
        validation: undefined,
        versionHistory: [],
        pendingSnapshots: [],
        isPublicReadonly: (meta?.visibility ?? "private") === "public"
      })),

    toArchitecturePayload: () => {
      const state = get();
      return {
        name: state.architectureName,
        description: state.description,
        task_type: state.taskType,
        blocks: state.blocks.map((block) => ({
          ...block,
          enabled: block.enabled !== false
        }))
      };
    },

    clearAll: () =>
      set(() => ({
        projectId: undefined,
        architectureName: defaultName,
        description: "",
        taskType: "classification",
        visibility: "private",
        author: { name: "local-user" },
        blocks: [],
        selectedBlockId: undefined,
        validation: undefined,
        versionHistory: [],
        pendingSnapshots: [],
        isPublicReadonly: false
      }))
  };
});
