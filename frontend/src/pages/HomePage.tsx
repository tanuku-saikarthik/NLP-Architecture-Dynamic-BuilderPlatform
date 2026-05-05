import { useNavigate } from "react-router-dom";
import { BuilderTask } from "../types/architecture";

const TASK_OPTIONS: Array<{ key: BuilderTask; label: string; description: string }> = [
  {
    key: "text_classification",
    label: "Text Classification",
    description: "General topic/intent/category classification starter."
  },
  {
    key: "emotion_recognition",
    label: "Emotion Recognition",
    description: "Multi-class emotion prediction with richer sequence bias."
  },
  {
    key: "named_entity_recognition",
    label: "Named Entity Recognition",
    description: "Token-level NER starter with CRF-compatible head."
  },
  {
    key: "sentiment_analysis",
    label: "Sentiment Analysis",
    description: "Compact sentiment baseline for rapid experimentation."
  }
];

const HomePage = () => {
  const navigate = useNavigate();

  return (
    <main className="platform-page landing-page">
      <section className="hero">
        <h1>NLP Architecture Developer Platform</h1>
        <p>Build, validate, version, publish, and reuse research-grade NLP pipelines.</p>
      </section>

      <section className="task-entry">
        <h2>What do you want to build?</h2>
        <div className="task-grid">
          {TASK_OPTIONS.map((task) => (
            <button
              type="button"
              key={task.key}
              className="task-card"
              onClick={() => navigate(`/playground?starter=${task.key}`)}
            >
              <strong>{task.label}</strong>
              <span>{task.description}</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
};

export default HomePage;
