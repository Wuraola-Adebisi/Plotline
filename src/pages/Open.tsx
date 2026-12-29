import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { button } from "../components/styles.js";
import { Button, Notice } from "../components/ui.js";
import { api, messageFrom } from "../lib/api.js";
import { useMeta } from "../lib/meta.js";

/** Opens a workspace on another device. The key stays after the # so it never reaches server logs. */
export default function Open() {
  useMeta("Open your projects | Plotline");
  const navigate = useNavigate();
  const key = useRef(window.location.hash.slice(1));
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});
  useEffect(() => {
    window.history.replaceState(window.history.state, "", "/open");
  }, []);

  const open = async () => {
    setState({ busy: true });
    try {
      await api.openWorkspace(key.current);
      navigate("/projects", { replace: true });
    } catch (error) {
      setState({ error: messageFrom(error) });
    }
  };
  return (
    <div className="gutter max-w-[46rem] py-16">
      <h1 className="font-display text-h2 font-extrabold">Open your projects here</h1>
      <p className="mt-3 text-lead">This browser will switch to the projects behind your private link. If it already has projects of its own, save their private link first.</p>
      {state.error && <div className="mt-5"><Notice tone="error">{state.error}</Notice></div>}
      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2"><Button disabled={state.busy} onClick={() => void open()}>{state.busy ? "Opening" : "Open these projects"}</Button><Link to="/projects" className={button("outline")}>Keep this browser as it is</Link></div>
    </div>
  );
}
