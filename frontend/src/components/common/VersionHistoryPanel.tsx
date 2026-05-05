import { useMemo, useState } from "react";
import { Architecture, VersionSnapshot } from "../../types/architecture";

interface VersionHistoryPanelProps {
  snapshots: VersionSnapshot[];
  currentArchitecture: Architecture;
  onRestore: (snapshot: VersionSnapshot) => void;
}

const summarizeDiff = (base: Architecture, target: Architecture): string => {
  const baseMap = new Map(base.blocks.map((block) => [block.id, block]));
  const targetMap = new Map(target.blocks.map((block) => [block.id, block]));

  let added = 0;
  let removed = 0;
  let changed = 0;

  targetMap.forEach((_, id) => {
    if (!baseMap.has(id)) {
      added += 1;
    }
  });

  baseMap.forEach((baseBlock, id) => {
    const targetBlock = targetMap.get(id);
    if (!targetBlock) {
      removed += 1;
      return;
    }

    if (
      baseBlock.name !== targetBlock.name ||
      baseBlock.type !== targetBlock.type ||
      baseBlock.enabled !== targetBlock.enabled ||
      JSON.stringify(baseBlock.params) !== JSON.stringify(targetBlock.params)
    ) {
      changed += 1;
    }
  });

  return `+${added} added, -${removed} removed, ~${changed} changed`;
};

const VersionHistoryPanel = ({ snapshots, currentArchitecture, onRestore }: VersionHistoryPanelProps) => {
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string | undefined>();

  const selectedSnapshot = useMemo(
    () => snapshots.find((snapshot) => snapshot.snapshot_id === selectedSnapshotId),
    [snapshots, selectedSnapshotId]
  );

  return (
    <section className="validation-panel">
      <h3>Version History</h3>
      {snapshots.length === 0 ? (
        <div className="empty-state">Snapshots appear here after architecture edits.</div>
      ) : (
        <>
          <div className="snapshot-list">
            {snapshots.map((snapshot) => (
              <button
                type="button"
                className={`snapshot-item ${selectedSnapshotId === snapshot.snapshot_id ? "active" : ""}`}
                key={snapshot.snapshot_id}
                onClick={() =>
                  setSelectedSnapshotId((current) =>
                    current === snapshot.snapshot_id ? undefined : snapshot.snapshot_id
                  )
                }
              >
                <span>{new Date(snapshot.timestamp).toLocaleString()}</span>
                <strong>{snapshot.summary}</strong>
              </button>
            ))}
          </div>
          {selectedSnapshot ? (
            <div className="snapshot-detail">
              <p className="mono">Visual comparison: {summarizeDiff(currentArchitecture, selectedSnapshot.architecture)}</p>
              <button type="button" onClick={() => onRestore(selectedSnapshot)}>
                Restore This Version
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
};

export default VersionHistoryPanel;
