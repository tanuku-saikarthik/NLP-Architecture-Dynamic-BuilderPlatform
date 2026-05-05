import { getParameterSchema } from "../../schemas/blockSchemas";
import { Block } from "../../types/architecture";

interface ParameterFormProps {
  block: Block;
  readOnly?: boolean;
  onUpdate: (blockId: string, params: Record<string, unknown>) => void;
}

const ParameterForm = ({ block, readOnly, onUpdate }: ParameterFormProps) => {
  const schema = getParameterSchema(block.type, block.name);

  const isClassification = block.name !== "FCN" || block.params.task === "classification";
  const isRegression = block.name === "FCN" && block.params.task === "regression";

  const visibleSchema = schema.filter((field) => {
    if (block.name !== "FCN") {
      return true;
    }

    if (field.key === "num_classes") {
      return isClassification;
    }

    if (field.key === "num_outputs") {
      return isRegression;
    }

    return true;
  });

  if (!visibleSchema.length) {
    return <div className="empty-state">No editable parameters.</div>;
  }

  return (
    <div className="parameter-form">
      {visibleSchema.map((field) => {
        const currentValue = block.params[field.key];

        if (field.type === "boolean") {
          return (
            <label key={field.key} className="param-field checkbox-field">
              <span>{field.label}</span>
              <input
                type="checkbox"
                checked={Boolean(currentValue)}
                disabled={readOnly}
                onChange={(event) =>
                  onUpdate(block.id, {
                    [field.key]: event.target.checked
                  })
                }
              />
            </label>
          );
        }

        if (field.type === "select") {
          return (
            <label key={field.key} className="param-field">
              <span>{field.label}</span>
              <select
                value={String(currentValue)}
                disabled={readOnly}
                onChange={(event) =>
                  onUpdate(block.id, {
                    [field.key]: event.target.value
                  })
                }
              >
                {(field.options ?? []).map((option) => (
                  <option value={option} key={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          );
        }

        return (
          <label key={field.key} className="param-field">
            <span>{field.label}</span>
            <input
              type="number"
              value={Number(currentValue ?? 0)}
              min={field.min}
              max={field.max}
              step={field.step ?? 1}
              disabled={readOnly}
              onChange={(event) => {
                const raw = event.target.value;
                const parsed = raw.includes(".") ? Number.parseFloat(raw) : Number.parseInt(raw, 10);
                onUpdate(block.id, {
                  [field.key]: Number.isNaN(parsed) ? 0 : parsed
                });
              }}
            />
          </label>
        );
      })}
    </div>
  );
};

export default ParameterForm;
