import ParameterForm from "../editor/ParameterForm";
import SanityPanel from "../common/SanityPanel";
import ValidationPanel from "../common/ValidationPanel";
import VersionHistoryPanel from "../common/VersionHistoryPanel";
import { Architecture, Block, ValidationResult, VersionSnapshot } from "../../types/architecture";

interface RightPanelProps {
  blocks: Block[];
  selectedBlockId?: string;
  description: string;
  validation?: ValidationResult;
  snapshots: VersionSnapshot[];
  currentArchitecture: Architecture;
  readOnly: boolean;
  onDescriptionChange: (value: string) => void;
  onUpdateParams: (blockId: string, params: Record<string, unknown>) => void;
  onRestoreSnapshot: (snapshot: VersionSnapshot) => void;
}

const RightPanel = ({
  blocks,
  selectedBlockId,
  description,
  validation,
  snapshots,
  currentArchitecture,
  readOnly,
  onDescriptionChange,
  onUpdateParams,
  onRestoreSnapshot
}: RightPanelProps) => {
  const selectedBlock = blocks.find((block) => block.id === selectedBlockId);

  return (
    <aside className="sidebar right-sidebar">
      <div className="sidebar-header">
        <h2>Editor</h2>
        <p>Hyperparameters and diagnostics</p>
      </div>

      <section className="description-section">
        <h3>Project Description</h3>
        <textarea
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          placeholder="Short notes about dataset, objective, and assumptions"
          rows={4}
          disabled={readOnly}
        />
      </section>

      <section className="parameters-section">
        <h3>Block Parameters</h3>
        {!selectedBlock ? (
          <div className="empty-state">Select a block from the canvas.</div>
        ) : (
          <>
            <p className="block-title">
              {selectedBlock.type} / {selectedBlock.name} ({selectedBlock.enabled !== false ? "enabled" : "disabled"})
            </p>
            <ParameterForm block={selectedBlock} readOnly={readOnly} onUpdate={onUpdateParams} />
          </>
        )}
      </section>

      <ValidationPanel validation={validation} />
      <SanityPanel sanityChecks={validation?.sanity_checks} />
      <VersionHistoryPanel
        snapshots={snapshots}
        currentArchitecture={currentArchitecture}
        onRestore={onRestoreSnapshot}
      />
    </aside>
  );
};

export default RightPanel;
