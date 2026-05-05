import ReactMarkdown from "react-markdown";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BuilderTask } from "../types/architecture";

import textClassifierDoc from "../docs/build-text-classifier.md?raw";
import ercDoc from "../docs/erc-pipelines.md?raw";
import nerDoc from "../docs/ner-pipelines.md?raw";
import bestPracticesDoc from "../docs/best-practices.md?raw";
import antiPatternsDoc from "../docs/common-anti-patterns.md?raw";

interface DocEntry {
  id: string;
  title: string;
  content: string;
}

const docs: DocEntry[] = [
  { id: "text-classifier", title: "How to Build Text Classifiers", content: textClassifierDoc },
  { id: "erc", title: "ERC Pipelines", content: ercDoc },
  { id: "ner", title: "NER Pipelines", content: nerDoc },
  { id: "best", title: "Best Practices", content: bestPracticesDoc },
  { id: "anti", title: "Common Anti-Patterns", content: antiPatternsDoc }
];

const recipeButtons: Array<{ label: string; task: BuilderTask; description: string }> = [
  {
    label: "Open Text Classifier Starter",
    task: "text_classification",
    description: "Minimal transformer + pooling + FCN baseline."
  },
  {
    label: "Open ERC Starter",
    task: "emotion_recognition",
    description: "Emotion pipeline with BiLSTM and regularization."
  },
  {
    label: "Open NER Starter",
    task: "named_entity_recognition",
    description: "Sequence labeling baseline with CRF-compatible layout."
  },
  {
    label: "Open Sentiment Starter",
    task: "sentiment_analysis",
    description: "Compact sentiment starter for quick iteration."
  }
];

const DocsPage = () => {
  const navigate = useNavigate();
  const [selectedDocId, setSelectedDocId] = useState<string>(docs[0].id);

  const currentDoc = useMemo(
    () => docs.find((entry) => entry.id === selectedDocId) || docs[0],
    [selectedDocId]
  );

  return (
    <main className="platform-page docs-page">
      <section className="docs-sidebar">
        <h2>Documentation</h2>
        <div className="docs-link-list">
          {docs.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={entry.id === currentDoc.id ? "active" : ""}
              onClick={() => setSelectedDocId(entry.id)}
            >
              {entry.title}
            </button>
          ))}
        </div>
      </section>

      <section className="docs-content">
        <article className="markdown-shell">
          <ReactMarkdown>{currentDoc.content}</ReactMarkdown>
        </article>

        <section className="recipe-actions">
          <h3>Recipes</h3>
          <div className="recipe-grid">
            {recipeButtons.map((recipe) => (
              <button
                type="button"
                key={recipe.label}
                className="recipe-card"
                onClick={() => navigate(`/playground?starter=${recipe.task}`)}
              >
                <strong>{recipe.label}</strong>
                <span>{recipe.description}</span>
              </button>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
};

export default DocsPage;
