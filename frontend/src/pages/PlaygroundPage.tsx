import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import JSZip from "jszip";
import { saveAs } from "file-saver";

import TopBar from "../components/layout/TopBar";
import SidebarLibrary from "../components/layout/SidebarLibrary";
import RightPanel from "../components/layout/RightPanel";
import PipelineCanvas from "../components/canvas/PipelineCanvas";
import { generateCode, validateArchitecture } from "../api/orchestrator";
import { addSnapshot, getProject, listProjects, restoreSnapshot, saveProject } from "../api/projects";
import { getStarterPipeline, DEFAULT_STARTER_TASK } from "../schemas/starterPipelines";
import { useBuilderStore } from "../store/useBuilderStore";
import {
  Architecture,
  BlockLibraryItem,
  BuilderTask,
  ProjectSummary,
  TaskType,
  VersionSnapshot,
  Visibility
} from "../types/architecture";

const STARTER_TASKS: BuilderTask[] = [
  "text_classification",
  "emotion_recognition",
  "named_entity_recognition",
  "sentiment_analysis"
];

const getErrorMessage = (error: any): string => {
  if (error?.response?.data?.message) {
    return String(error.response.data.message);
  }
  if (Array.isArray(error?.response?.data?.details) && error.response.data.details.length > 0) {
    return String(error.response.data.details[0]);
  }
  if (error?.response?.data?.detail?.message) {
    return String(error.response.data.detail.message);
  }
  if (error?.response?.data?.detail) {
    return typeof error.response.data.detail === "string"
      ? error.response.data.detail
      : JSON.stringify(error.response.data.detail);
  }
  return error?.message ?? "Unexpected error";
};

const parseStarterTask = (value: string | null): BuilderTask | undefined => {
  if (!value) {
    return undefined;
  }
  return STARTER_TASKS.find((task) => task === value);
};

const safeArchiveName = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "_");
  return normalized || "nlp_pipeline";
};

const PlaygroundPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectQuery = searchParams.get("project");
  const starterQuery = parseStarterTask(searchParams.get("starter"));

  const {
    projectId,
    architectureName,
    description,
    taskType,
    visibility,
    author,
    blocks,
    selectedBlockId,
    validation,
    versionHistory,
    pendingSnapshots,
    isPublicReadonly,
    setProjectId,
    setProjectMeta,
    setTaskType,
    setVisibility,
    setAuthor,
    addBlock,
    removeBlock,
    toggleBlockEnabled,
    selectBlock,
    updateBlockParams,
    setBlockPosition,
    reorderBlocks,
    setValidation,
    consumePendingSnapshots,
    requeuePendingSnapshots,
    pushSyncedSnapshot,
    restoreFromSnapshot,
    loadProject,
    applyArchitecture,
    toArchitecturePayload,
    clearAll
  } = useBuilderStore();

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [isWorking, setIsWorking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>("Ready");
  const [isSyncingSnapshots, setIsSyncingSnapshots] = useState(false);

  const refreshProjects = useCallback(async () => {
    const items = await listProjects();
    setProjects(items);
  }, []);

  useEffect(() => {
    refreshProjects().catch((error) => {
      setStatusMessage(`Failed to load projects: ${getErrorMessage(error)}`);
    });
  }, [refreshProjects]);

  useEffect(() => {
    if (projectQuery) {
      setIsWorking(true);
      setStatusMessage(`Loading project ${projectQuery}...`);
      getProject(projectQuery)
        .then((project) => {
          loadProject(project);
          setStatusMessage(`Project loaded: ${project.name}`);
        })
        .catch((error) => {
          setStatusMessage(`Load failed: ${getErrorMessage(error)}`);
        })
        .finally(() => {
          setIsWorking(false);
        });
      return;
    }

    if (starterQuery) {
      const starter = getStarterPipeline(starterQuery);
      applyArchitecture(starter, { visibility: "private", author });
      setProjectId(undefined);
      setStatusMessage(`Starter loaded: ${starter.name}`);
      return;
    }

    if (!projectId && blocks.length === 0) {
      const starter = getStarterPipeline(DEFAULT_STARTER_TASK);
      applyArchitecture(starter, { visibility: "private", author });
      setStatusMessage(`Starter loaded: ${starter.name}`);
    }
  }, [applyArchitecture, author, blocks.length, loadProject, projectId, projectQuery, setProjectId, starterQuery]);

  useEffect(() => {
    if (!projectId || pendingSnapshots.length === 0 || isPublicReadonly || isSyncingSnapshots) {
      return;
    }

    let active = true;
    const syncSnapshots = async () => {
      setIsSyncingSnapshots(true);
      const toSync = consumePendingSnapshots();

      try {
        for (const snapshot of toSync) {
          const saved = await addSnapshot(projectId, {
            summary: snapshot.summary,
            architecture: snapshot.architecture
          });
          if (!active) {
            return;
          }
          pushSyncedSnapshot(saved);
        }
      } catch (error) {
        requeuePendingSnapshots(toSync);
        if (active) {
          setStatusMessage(`Snapshot sync failed: ${getErrorMessage(error)}`);
        }
      } finally {
        if (active) {
          setIsSyncingSnapshots(false);
        }
      }
    };

    syncSnapshots().catch(() => undefined);
    return () => {
      active = false;
    };
  }, [
    consumePendingSnapshots,
    isPublicReadonly,
    isSyncingSnapshots,
    pendingSnapshots.length,
    projectId,
    pushSyncedSnapshot,
    requeuePendingSnapshots
  ]);

  const handleValidate = async () => {
    setIsWorking(true);
    setStatusMessage("Validating architecture...");
    try {
      const result = await validateArchitecture(toArchitecturePayload());
      setValidation(result);
      setStatusMessage(result.valid ? "Validation passed." : "Validation failed. Check diagnostics.");
    } catch (error) {
      setStatusMessage(`Validation request failed: ${getErrorMessage(error)}`);
    } finally {
      setIsWorking(false);
    }
  };

  const handleSave = async () => {
    setIsWorking(true);
    setStatusMessage("Saving project...");
    try {
      const payload = toArchitecturePayload();
      const creatingNewProject = !projectId;
      const pendingBeforeSave = [...pendingSnapshots];
      const saved = await saveProject({
        id: projectId,
        name: architectureName,
        description,
        visibility,
        author,
        architecture: payload,
        snapshot_summary: "Manual save"
      });

      if (creatingNewProject && pendingBeforeSave.length > 0) {
        for (const snapshot of pendingBeforeSave) {
          await addSnapshot(saved._id, {
            summary: snapshot.summary,
            architecture: snapshot.architecture
          });
        }
      }

      const refreshed = await getProject(saved._id);
      loadProject(refreshed);
      await refreshProjects();
      navigate(`/playground?project=${saved._id}`);
      setStatusMessage(`Project saved (${saved._id}).`);
    } catch (error) {
      setStatusMessage(`Save failed: ${getErrorMessage(error)}`);
    } finally {
      setIsWorking(false);
    }
  };

  const handleExport = async () => {
    setIsWorking(true);
    setStatusMessage("Generating export package...");
    try {
      const payload = toArchitecturePayload();
      const generated = await generateCode(payload);
      const zip = new JSZip();

      const files = Object.entries(generated.files || {});
      if (files.length === 0) {
        throw new Error("No files were generated.");
      }

      files.forEach(([fileName, content]) => {
        zip.file(fileName, content);
      });

      const archive = await zip.generateAsync({ type: "blob" });
      const archiveName = `${safeArchiveName(architectureName)}_export.zip`;
      saveAs(archive, archiveName);
      setStatusMessage("Code exported successfully.");
    } catch (error) {
      setStatusMessage(`Export failed: ${getErrorMessage(error)}`);
    } finally {
      setIsWorking(false);
    }
  };

  const handleProjectSelect = (id: string) => {
    navigate(`/playground?project=${id}`);
  };

  const handleAddFromLibrary = (item: BlockLibraryItem) => {
    if (!isPublicReadonly) {
      addBlock(item);
    }
  };

  const handleAddOnCanvas = (item: BlockLibraryItem, position: { x: number; y: number }) => {
    if (!isPublicReadonly) {
      addBlock(item, position);
    }
  };

  const handleNameChange = (name: string) => {
    if (!isPublicReadonly) {
      setProjectMeta(name, description);
    }
  };

  const handleDescriptionChange = (nextDescription: string) => {
    if (!isPublicReadonly) {
      setProjectMeta(architectureName, nextDescription);
    }
  };

  const handleTaskChange = (value: TaskType) => {
    if (!isPublicReadonly) {
      setTaskType(value);
    }
  };

  const handleRestoreSnapshot = async (snapshot: VersionSnapshot) => {
    if (isPublicReadonly) {
      setStatusMessage("Public pipelines are read-only. Clone to edit.");
      return;
    }

    if (!projectId) {
      restoreFromSnapshot(snapshot);
      return;
    }

    setIsWorking(true);
    setStatusMessage("Restoring snapshot...");
    try {
      const restored = await restoreSnapshot(projectId, snapshot.snapshot_id);
      loadProject(restored);
      setStatusMessage("Snapshot restored.");
    } catch (error) {
      setStatusMessage(`Restore failed: ${getErrorMessage(error)}`);
    } finally {
      setIsWorking(false);
    }
  };

  const workspaceClass = useMemo(() => (blocks.length === 0 ? "workspace empty-canvas" : "workspace"), [blocks.length]);
  const currentArchitecture: Architecture = toArchitecturePayload();

  return (
    <div className="playground-shell">
      <TopBar
        architectureName={architectureName}
        taskType={taskType}
        visibility={visibility}
        authorName={author.name}
        selectedProjectId={projectId}
        projects={projects}
        isWorking={isWorking}
        isReadOnly={isPublicReadonly}
        statusMessage={isSyncingSnapshots ? `${statusMessage} Syncing snapshots...` : statusMessage}
        onArchitectureNameChange={handleNameChange}
        onTaskTypeChange={handleTaskChange}
        onVisibilityChange={(value: Visibility) => !isPublicReadonly && setVisibility(value)}
        onAuthorNameChange={(value: string) => !isPublicReadonly && setAuthor({ ...author, name: value })}
        onProjectSelect={handleProjectSelect}
        onValidate={handleValidate}
        onSave={handleSave}
        onExport={handleExport}
        onNewProject={() => {
          clearAll();
          navigate(`/playground?starter=${DEFAULT_STARTER_TASK}`);
        }}
      />

      <div className={workspaceClass}>
        <SidebarLibrary onAddBlock={handleAddFromLibrary} readOnly={isPublicReadonly} />

        <main className="canvas-shell">
          <PipelineCanvas
            blocks={blocks}
            selectedBlockId={selectedBlockId}
            readOnly={isPublicReadonly}
            onAddBlock={handleAddOnCanvas}
            onSelectBlock={selectBlock}
            onDeleteBlock={(id) => !isPublicReadonly && removeBlock(id)}
            onToggleEnabled={(id) => !isPublicReadonly && toggleBlockEnabled(id)}
            onMoveBlock={setBlockPosition}
            onReorder={reorderBlocks}
          />
          {blocks.length === 0 ? (
            <div className="canvas-placeholder">
              <h2>Drag blocks to start designing your NLP architecture</h2>
              <p>
                Required stage progression: Transformer {"->"} Sequence(optional) {"->"} Attention/Pooling(optional){" "}
                {"->"} Regularization(optional) {"->"} Output Head
              </p>
            </div>
          ) : null}
        </main>

        <RightPanel
          blocks={blocks}
          selectedBlockId={selectedBlockId}
          description={description}
          validation={validation}
          snapshots={versionHistory}
          currentArchitecture={currentArchitecture}
          readOnly={isPublicReadonly}
          onDescriptionChange={handleDescriptionChange}
          onUpdateParams={(blockId, params) => !isPublicReadonly && updateBlockParams(blockId, params)}
          onRestoreSnapshot={handleRestoreSnapshot}
        />
      </div>
    </div>
  );
};

export default PlaygroundPage;
