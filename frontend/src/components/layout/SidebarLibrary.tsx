import { STAGE_LABELS, STAGE_ORDER, getLibraryByStage } from "../../schemas/blockSchemas";
import { BlockLibraryItem } from "../../types/architecture";

interface SidebarLibraryProps {
  onAddBlock: (item: BlockLibraryItem) => void;
  readOnly: boolean;
}

const SidebarLibrary = ({ onAddBlock, readOnly }: SidebarLibraryProps) => {
  return (
    <aside className="sidebar left-sidebar">
      <div className="sidebar-header">
        <h2>Block Library</h2>
        <p>{readOnly ? "Read-only pipeline" : "Drag to canvas or click add"}</p>
      </div>

      <div className="library-groups">
        {STAGE_ORDER.map((stage) => {
          const items = getLibraryByStage(stage);
          return (
            <section className="library-group" key={stage}>
              <h3>{STAGE_LABELS[stage]}</h3>
              {items.map((item) => (
                <div
                  key={`${stage}-${item.name}`}
                  className="library-item"
                  draggable={!readOnly}
                  onDragStart={(event) => {
                    if (readOnly) {
                      return;
                    }
                    event.dataTransfer.setData("application/nlp-block", JSON.stringify(item));
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                >
                  <div className="library-item-text">
                    <strong>{item.name}</strong>
                    <span>{item.description}</span>
                  </div>
                  <button type="button" onClick={() => onAddBlock(item)} disabled={readOnly}>
                    Add
                  </button>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </aside>
  );
};

export default SidebarLibrary;
