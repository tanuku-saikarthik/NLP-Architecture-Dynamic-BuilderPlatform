import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clonePublicProject, listPublicProjects } from "../api/projects";
import { PublicProjectRecord } from "../types/architecture";
import { useBuilderStore } from "../store/useBuilderStore";

const getErrorMessage = (error: any): string => {
  if (error?.response?.data?.message) {
    return String(error.response.data.message);
  }
  return error?.message ?? "Unexpected error";
};

const GalleryPage = () => {
  const navigate = useNavigate();
  const author = useBuilderStore((state) => state.author);
  const setAuthor = useBuilderStore((state) => state.setAuthor);

  const [pipelines, setPipelines] = useState<PublicProjectRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Browse public community pipelines.");

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const items = await listPublicProjects();
        setPipelines(items);
      } catch (error) {
        setStatusMessage(`Failed to load gallery: ${getErrorMessage(error)}`);
      } finally {
        setIsLoading(false);
      }
    };
    load().catch(() => undefined);
  }, []);

  const handleClone = async (project: PublicProjectRecord) => {
    setIsLoading(true);
    setStatusMessage(`Cloning ${project.name}...`);
    try {
      const cloned = await clonePublicProject(project._id, {
        author,
        name: `${project.name} (Clone)`
      });
      setStatusMessage(`Cloned successfully: ${cloned.name}`);
      navigate(`/playground?project=${cloned._id}`);
    } catch (error) {
      setStatusMessage(`Clone failed: ${getErrorMessage(error)}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="platform-page gallery-page">
      <section className="gallery-header">
        <h1>Community Pipeline Gallery</h1>
        <p>{statusMessage}</p>
        <label className="control-row gallery-author-row">
          <span>Your Author Name</span>
          <input
            value={author.name}
            className="text-input"
            onChange={(event) => setAuthor({ ...author, name: event.target.value })}
          />
        </label>
      </section>

      <section className="gallery-grid">
        {pipelines.length === 0 && !isLoading ? <p className="empty-state">No public pipelines available yet.</p> : null}
        {pipelines.map((project) => (
          <article className="pipeline-card" key={project._id}>
            <div className="pipeline-card-head">
              <h3>{project.name}</h3>
              <span className="mono">{project.architecture.task_type}</span>
            </div>
            <p>{project.description || "No description provided."}</p>
            <p className="mono">Author: {project.author?.name || "unknown"}</p>

            <div className="pipeline-diagram">
              {project.architecture.blocks.map((block, index) => (
                <div key={block.id} className={`diagram-block ${block.enabled !== false ? "enabled" : "disabled"}`}>
                  <span>{block.name}</span>
                  {index < project.architecture.blocks.length - 1 ? <em>{"->"}</em> : null}
                </div>
              ))}
            </div>

            <button type="button" onClick={() => handleClone(project)} disabled={isLoading}>
              Clone
            </button>
          </article>
        ))}
      </section>
    </main>
  );
};

export default GalleryPage;
