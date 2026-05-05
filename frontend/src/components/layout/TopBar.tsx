import { ProjectSummary, TaskType, Visibility } from "../../types/architecture";

interface TopBarProps {
  architectureName: string;
  taskType: TaskType;
  visibility: Visibility;
  authorName: string;
  selectedProjectId?: string;
  projects: ProjectSummary[];
  isWorking: boolean;
  isReadOnly: boolean;
  statusMessage?: string;
  onArchitectureNameChange: (value: string) => void;
  onTaskTypeChange: (value: TaskType) => void;
  onVisibilityChange: (value: Visibility) => void;
  onAuthorNameChange: (value: string) => void;
  onProjectSelect: (projectId: string) => void;
  onValidate: () => void;
  onSave: () => void;
  onExport: () => void;
  onNewProject: () => void;
}

const TopBar = ({
  architectureName,
  taskType,
  visibility,
  authorName,
  selectedProjectId,
  projects,
  isWorking,
  isReadOnly,
  statusMessage,
  onArchitectureNameChange,
  onTaskTypeChange,
  onVisibilityChange,
  onAuthorNameChange,
  onProjectSelect,
  onValidate,
  onSave,
  onExport,
  onNewProject
}: TopBarProps) => {
  return (
    <header className="topbar">
      <div className="topbar-title-group">
        <h1>NLP Architecture Builder</h1>
        <p>PyTorch + HuggingFace research pipeline composer</p>
      </div>

      <div className="topbar-controls topbar-controls-wide">
        <label className="control-row">
          <span>Project Name</span>
          <input
            value={architectureName}
            onChange={(event) => onArchitectureNameChange(event.target.value)}
            className="text-input"
            disabled={isReadOnly}
          />
        </label>

        <label className="control-row">
          <span>Task</span>
          <select
            value={taskType}
            onChange={(event) => onTaskTypeChange(event.target.value as TaskType)}
            disabled={isReadOnly}
          >
            <option value="classification">classification</option>
            <option value="sequence_labeling">sequence_labeling</option>
          </select>
        </label>

        <label className="control-row">
          <span>Visibility</span>
          <select
            value={visibility}
            onChange={(event) => onVisibilityChange(event.target.value as Visibility)}
            disabled={isReadOnly}
          >
            <option value="private">private</option>
            <option value="public">public</option>
          </select>
        </label>

        <label className="control-row">
          <span>Author</span>
          <input
            value={authorName}
            onChange={(event) => onAuthorNameChange(event.target.value)}
            className="text-input"
            disabled={isReadOnly}
          />
        </label>

        <label className="control-row">
          <span>Load Project</span>
          <select
            value={selectedProjectId ?? ""}
            onChange={(event) => {
              if (event.target.value) {
                onProjectSelect(event.target.value);
              }
            }}
          >
            <option value="">Select Saved Project</option>
            {projects.map((project) => (
              <option value={project._id} key={project._id}>
                {project.name} ({project.visibility})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="topbar-actions">
        <button type="button" onClick={onValidate} disabled={isWorking}>
          Validate
        </button>
        <button type="button" onClick={onSave} disabled={isWorking || isReadOnly}>
          Save
        </button>
        <button type="button" onClick={onExport} disabled={isWorking}>
          Export Code
        </button>
        <button type="button" onClick={onNewProject} disabled={isWorking} className="ghost-btn">
          New
        </button>
      </div>

      <div className="topbar-status">
        {isReadOnly ? "Public pipeline is read-only. Clone it from Pipelines to edit. " : ""}
        {statusMessage ?? ""}
      </div>
    </header>
  );
};

export default TopBar;
