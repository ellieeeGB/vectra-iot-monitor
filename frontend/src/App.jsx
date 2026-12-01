import React, { useEffect, useState } from "react";
import Logo from "./components/Logo.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import About from "./pages/About.jsx";

const routeFromHash = () => (window.location.hash === "#/quienes-somos" ? "about" : "panel");

export default function App() {
  const [route, setRoute] = useState(routeFromHash());

  useEffect(() => {
    const onHash = () => { setRoute(routeFromHash()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    document.title = route === "about" ? "Quiénes somos · VECTRA" : "Panel · VECTRA";
  }, [route]);

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#/" aria-label="VECTRA, ir al panel">
            <Logo />
            <span className="wordmark">VECTRA</span>
          </a>
          <nav aria-label="Principal">
            <a href="#/" aria-current={route === "panel" ? "page" : undefined}>Panel</a>
            <a href="#/quienes-somos" aria-current={route === "about" ? "page" : undefined}>Quiénes somos</a>
          </nav>
        </div>
        <div className="roadline" aria-hidden="true" />
      </header>

      <main className="page">{route === "about" ? <About /> : <Dashboard />}</main>

      <footer className="foot">
        <p>VECTRA, proyecto de Internet de las Cosas. Universidad Politécnica de Querétaro.</p>
        <p>Prototipo académico: no es una herramienta de diagnóstico automotriz.</p>
      </footer>
    </>
  );
}
