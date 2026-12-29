import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.js";
import Home from "./pages/Home.js";
import { Contact, Legal, NotFound } from "./pages/Info.js";

const Sample = lazy(() => import("./pages/Sample.js"));
const New = lazy(() => import("./pages/New.js"));
const Projects = lazy(() => import("./pages/Projects.js"));
const ProjectPage = lazy(() => import("./pages/ProjectPage.js"));
const Shared = lazy(() => import("./pages/Shared.js"));
const Open = lazy(() => import("./pages/Open.js"));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p className="gutter py-16" role="status">Loading</p>}>
        <Routes>
          <Route path="p/:token" element={<Shared />} />
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="sample" element={<Sample />} />
            <Route path="new" element={<New />} />
            <Route path="projects" element={<Projects />} />
            <Route path="project/:id" element={<ProjectPage />} />
            <Route path="open" element={<Open />} />
            <Route path="contact" element={<Contact />} />
            <Route path="privacy" element={<Legal page="privacy" />} />
            <Route path="terms" element={<Legal page="terms" />} />
            {/* Addresses from the old milestone planner. */}
            <Route path="create" element={<Navigate to="/new" replace />} />
            <Route path="plots" element={<Navigate to="/projects" replace />} />
            <Route path="plot/:id" element={<Navigate to="/projects" replace />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
