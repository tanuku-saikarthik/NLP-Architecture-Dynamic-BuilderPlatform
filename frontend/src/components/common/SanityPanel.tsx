import { SanityCheck } from "../../types/architecture";

interface SanityPanelProps {
  sanityChecks?: SanityCheck[];
}

const levelLabel: Record<SanityCheck["level"], string> = {
  ok: "OK",
  warning: "Warning",
  strong_concern: "Strong Concern"
};

const SanityPanel = ({ sanityChecks }: SanityPanelProps) => {
  if (!sanityChecks || sanityChecks.length === 0) {
    return <div className="empty-state">Run validation to generate research sanity feedback.</div>;
  }

  return (
    <section className="validation-panel">
      <h3>Sanity Check</h3>
      <div className="sanity-list">
        {sanityChecks.map((check, index) => (
          <article key={`${check.title}-${index}`} className={`sanity-item level-${check.level}`}>
            <div className="sanity-head">
              <span className={`sanity-badge level-${check.level}`}>{levelLabel[check.level]}</span>
              <strong>{check.title}</strong>
            </div>
            <p>{check.explanation}</p>
            <p className="mono">{check.reasoning}</p>
            {check.suggestion ? <p className="sanity-suggestion">Suggestion: {check.suggestion}</p> : null}
          </article>
        ))}
      </div>
    </section>
  );
};

export default SanityPanel;
