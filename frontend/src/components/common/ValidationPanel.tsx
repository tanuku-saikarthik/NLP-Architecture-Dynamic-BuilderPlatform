import { ValidationResult } from "../../types/architecture";

interface ValidationPanelProps {
  validation?: ValidationResult;
}

const ValidationPanel = ({ validation }: ValidationPanelProps) => {
  if (!validation) {
    return <div className="empty-state">Run validation to inspect pipeline correctness and inferred dimensions.</div>;
  }

  const tensorFlow = Array.isArray(validation.inferred.tensor_flow)
    ? (validation.inferred.tensor_flow as Array<Record<string, unknown>>)
    : [];

  return (
    <section className="validation-panel">
      <h3>Validation Report</h3>
      <div className={`validation-chip ${validation.valid ? "ok" : "bad"}`}>
        {validation.valid ? "VALID" : "INVALID"}
      </div>

      <div className="validation-section">
        <h4>Errors ({validation.errors.length})</h4>
        {validation.errors.length === 0 ? (
          <p className="mono">No errors.</p>
        ) : (
          <ul>
            {validation.errors.map((issue, index) => (
              <li key={`e-${index}`} className="validation-error">
                {issue.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="validation-section">
        <h4>Warnings ({validation.warnings.length})</h4>
        {validation.warnings.length === 0 ? (
          <p className="mono">No warnings.</p>
        ) : (
          <ul>
            {validation.warnings.map((issue, index) => (
              <li key={`w-${index}`} className="validation-warning">
                {issue.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="validation-section">
        <h4>Tensor Flow</h4>
        {tensorFlow.length === 0 ? (
          <p className="mono">No inferred tensor transitions.</p>
        ) : (
          <ul>
            {tensorFlow.map((step, index) => (
              <li key={`t-${index}`} className="mono">
                <strong>{String(step.block_name ?? "block")}</strong> {"->"} {String(step.shape ?? "unknown")}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default ValidationPanel;
