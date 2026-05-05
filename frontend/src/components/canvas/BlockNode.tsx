import { memo } from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { STAGE_LABELS } from "../../schemas/blockSchemas";
import { Block } from "../../types/architecture";

export interface BlockNodeData {
  block: Block;
  selected: boolean;
  readOnly: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleEnabled: (id: string) => void;
}

const BlockNode = ({ data }: NodeProps<BlockNodeData>) => {
  const { block, selected, readOnly, onSelect, onDelete, onToggleEnabled } = data;
  const enabled = block.enabled !== false;

  return (
    <div
      className={`block-node ${selected ? "is-selected" : ""} ${enabled ? "" : "is-disabled"}`}
      onClick={() => onSelect(block.id)}
    >
      <Handle type="target" position={Position.Left} className="node-handle" />
      <div className="block-node-stage">{STAGE_LABELS[block.type]}</div>
      <div className="block-node-name">{block.name}</div>
      <div className={`block-node-status ${enabled ? "enabled" : "disabled"}`}>
        {enabled ? "Enabled" : "Disabled"}
      </div>
      <div className="block-node-actions">
        <button
          type="button"
          className="block-node-toggle"
          disabled={readOnly}
          onClick={(event) => {
            event.stopPropagation();
            onToggleEnabled(block.id);
          }}
        >
          {enabled ? "Disable" : "Enable"}
        </button>
        <button
          type="button"
          className="block-node-delete"
          disabled={readOnly}
          onClick={(event) => {
            event.stopPropagation();
            onDelete(block.id);
          }}
        >
          Remove
        </button>
      </div>
      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
};

export default memo(BlockNode);
