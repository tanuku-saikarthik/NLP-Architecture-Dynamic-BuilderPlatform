import { useMemo, useRef } from "react";
import ReactFlow, {
  Background,
  Controls,
  Edge,
  MiniMap,
  Node,
  NodeDragHandler,
  ReactFlowProvider,
  useReactFlow
} from "reactflow";
import "reactflow/dist/style.css";

import { BlockLibraryItem, Block } from "../../types/architecture";
import BlockNode, { BlockNodeData } from "./BlockNode";

interface PipelineCanvasInnerProps {
  blocks: Block[];
  selectedBlockId?: string;
  readOnly: boolean;
  onAddBlock: (item: BlockLibraryItem, position: { x: number; y: number }) => void;
  onSelectBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onToggleEnabled: (blockId: string) => void;
  onMoveBlock: (blockId: string, position: { x: number; y: number }) => void;
  onReorder: (orderedIds: string[]) => void;
}

const nodeTypes = {
  blockNode: BlockNode
};

const PipelineCanvasInner = ({
  blocks,
  selectedBlockId,
  readOnly,
  onAddBlock,
  onSelectBlock,
  onDeleteBlock,
  onToggleEnabled,
  onMoveBlock,
  onReorder
}: PipelineCanvasInnerProps) => {
  const { project } = useReactFlow();
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const nodes: Node<BlockNodeData>[] = useMemo(
    () =>
      blocks.map((block, index) => ({
        id: block.id,
        type: "blockNode",
        position: block.position ?? { x: index * 280, y: 100 },
        data: {
          block,
          selected: selectedBlockId === block.id,
          readOnly,
          onSelect: onSelectBlock,
          onDelete: onDeleteBlock,
          onToggleEnabled
        },
        draggable: !readOnly
      })),
    [blocks, selectedBlockId, readOnly, onSelectBlock, onDeleteBlock, onToggleEnabled]
  );

  const edges: Edge[] = useMemo(
    () =>
      blocks.slice(0, -1).map((block, index) => ({
        id: `edge-${block.id}-${blocks[index + 1].id}`,
        source: block.id,
        target: blocks[index + 1].id,
        type: "smoothstep",
        animated: block.enabled !== false && blocks[index + 1].enabled !== false,
        style:
          block.enabled !== false && blocks[index + 1].enabled !== false
            ? undefined
            : { strokeDasharray: "4 4", stroke: "#6a7488" }
      })),
    [blocks]
  );

  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    if (readOnly) {
      return;
    }

    event.preventDefault();
    const payload = event.dataTransfer.getData("application/nlp-block");
    if (!payload || !wrapperRef.current) {
      return;
    }

    const item = JSON.parse(payload) as BlockLibraryItem;
    const bounds = wrapperRef.current.getBoundingClientRect();
    const position = project({
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top
    });

    onAddBlock(item, position);
  };

  const onDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (readOnly) {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const onNodeDragStop: NodeDragHandler = (_event, node) => {
    if (readOnly) {
      return;
    }

    onMoveBlock(node.id, node.position);

    const withUpdatedPosition = blocks.map((block) => {
      if (block.id === node.id) {
        return {
          id: block.id,
          x: node.position.x
        };
      }
      return {
        id: block.id,
        x: block.position?.x ?? 0
      };
    });

    const orderedIds = withUpdatedPosition
      .sort((a, b) => a.x - b.x)
      .map((entry) => entry.id);

    onReorder(orderedIds);
  };

  return (
    <div className="pipeline-canvas" ref={wrapperRef} onDrop={onDrop} onDragOver={onDragOver}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        onNodeDragStop={onNodeDragStop}
        onNodeClick={(_event, node) => onSelectBlock(node.id)}
      >
        <Background gap={20} size={1.2} color="#2d323e" />
        <MiniMap
          pannable
          zoomable
          style={{ background: "#121922" }}
          nodeColor={(node) => (node.id === selectedBlockId ? "#f4c95d" : "#567ea7")}
        />
        <Controls />
      </ReactFlow>
    </div>
  );
};

interface PipelineCanvasProps extends PipelineCanvasInnerProps {}

const PipelineCanvas = (props: PipelineCanvasProps) => {
  return (
    <ReactFlowProvider>
      <PipelineCanvasInner {...props} />
    </ReactFlowProvider>
  );
};

export default PipelineCanvas;
