import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import GlobalNav from "./components/navigation/GlobalNav";
import DocsPage from "./pages/DocsPage";
import GalleryPage from "./pages/GalleryPage";
import HomePage from "./pages/HomePage";
import PlaygroundPage from "./pages/PlaygroundPage";

const App = () => {
  return (
    <BrowserRouter>
      <div className="app-shell platform-shell">
        <GlobalNav />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/pipelines" element={<GalleryPage />} />
          <Route path="/playground" element={<PlaygroundPage />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
};

export default App;
