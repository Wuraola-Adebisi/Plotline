import { useState } from "react";
import { Link } from "react-router-dom";
import { localToday } from "../../shared/dates.js";
import { readMessageWithRules } from "../../shared/read/rules.js";
import { checkMessageRead } from "../../shared/read/check.js";
import { sampleProject } from "../../shared/sample.js";
import { viewProject } from "../../shared/schedule.js";
import ProjectView from "../components/ProjectView.js";
import { button } from "../components/styles.js";
import { Button } from "../components/ui.js";
import { useMeta } from "../lib/meta.js";

/** The real project page, with changes kept in memory only. */
export default function Sample() {
  useMeta("Sample project | Plotline", { description: "Open a website project that is running late, mark work as received and see which dates move.", index: true });
  const [today] = useState(localToday);
  const [project, setProject] = useState(() => sampleProject(today));
  return (
    <ProjectView
      project={project}
      view={viewProject(project, today)}
      today={today}
      link={null}
      actions={<><Link to="/new" className={button()}>Make your own plan</Link><Button kind="quiet" onClick={() => setProject(sampleProject(today))}>Reset</Button></>}
      notice={<p className="rounded-control bg-mist px-5 py-4">This is a sample. Say the approval arrived, or give it a new date, and watch the plan move. Nothing here is saved.</p>}
      onStep={async (id, input) => setProject((current) => ({ ...current, steps: current.steps.map((step) => (step.id === id ? { ...step, ...input, ...("doneOn" in input ? { expectedOn: null, sentOn: null } : {}) } : step)) }))}
      onMessage={async (text) => {
        const open = project.steps.filter((step) => step.owner === "client" && !step.doneOn);
        return checkMessageRead(readMessageWithRules(text, open, today), text, open);
      }}
    />
  );
}
