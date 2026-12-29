import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { cn } from "../lib/cn.js";
import { button } from "./styles.js";

function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-h3 font-extrabold tracking-tight">
      <svg viewBox="0 0 34 24" className="h-7 w-10" fill="none" strokeWidth="5" aria-hidden="true">
        <path className="stroke-orange" d="M14.5 9v6q0 5 5 5H32" />
        <path className="stroke-ink" d="M2 4h7.5q5 0 5 5v1" />
      </svg>
      <span className="max-sm:text-lead max-[379px]:sr-only">Plotline</span>
    </span>
  );
}

const nav = ({ isActive }: { isActive: boolean }) => cn("inline-flex min-h-11 items-center font-semibold decoration-2 underline-offset-4 hover:underline", isActive && "underline");

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, and React would call it as a cleanup.
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <div className="flex min-h-svh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-paper focus:p-4">Skip to content</a>
      <header className="no-print gutter sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-paper">
        <Link to="/" aria-label="Plotline home" className="flex min-h-11 items-center"><Logo /></Link>
        <nav aria-label="Main" className="flex items-center gap-3 sm:gap-7">
          <NavLink to="/sample" className={(state) => cn(nav(state), "max-sm:hidden")}>Sample project</NavLink>
          <NavLink to="/projects" className={nav}>Projects</NavLink>
          <Link to="/new" className={cn(button(), "min-h-11 px-4 whitespace-nowrap max-sm:px-3")}>New plan</Link>
        </nav>
      </header>
      <main id="main" className="flex-1"><Outlet /></main>
      <footer className="no-print gutter bg-ink py-10 text-paper">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-[24ch] font-display text-h2 font-extrabold">Delivery dates that stay honest.</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
            {[["/sample", "Sample project"], ["/contact", "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([to, label]) => (
              <Link key={to} to={to} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{label}</Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
