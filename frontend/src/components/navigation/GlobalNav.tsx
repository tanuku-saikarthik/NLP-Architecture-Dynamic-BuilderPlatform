import { NavLink } from "react-router-dom";

const GlobalNav = () => {
  return (
    <nav className="global-nav">
      <div className="global-nav-brand">NLP Dev Platform</div>
      <div className="global-nav-links">
        <NavLink to="/" end>
          Home
        </NavLink>
        <NavLink to="/pipelines">Pipelines</NavLink>
        <NavLink to="/playground">Playground</NavLink>
        <NavLink to="/docs">Docs</NavLink>
      </div>
    </nav>
  );
};

export default GlobalNav;
