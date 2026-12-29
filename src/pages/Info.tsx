import { Link } from "react-router-dom";
import { button } from "../components/styles.js";
import { useMeta } from "../lib/meta.js";

const EMAIL = "contact@tryplotlinestudio.com";

export function Contact() {
  useMeta("Contact Plotline", { description: "Email the Plotline team about a project, a bug or testing the product.", index: true });
  return (
    <div className="gutter py-12 lg:py-20">
      <h1 className="max-w-[14ch] font-display text-h1 font-extrabold">Talk to us about your projects</h1>
      <a href={`mailto:${EMAIL}`} className="mt-8 inline-block text-lead font-semibold break-all underline decoration-2 underline-offset-4 hover:no-underline">{EMAIL}</a>
      <p className="mt-6 max-w-[58ch] text-ink-soft">If a proposal was read wrongly, tell us which step was off. If something broke, say what you were doing and which browser you use. Please remove client details before you send anything.</p>
    </div>
  );
}

const docs = {
  privacy: {
    title: "Privacy",
    description: "What Plotline stores, who can see it and how to delete it.",
    sections: [
      ["What is stored", "When you save a plan, Plotline keeps the project name, your name, the client's name, the steps, dates and reasons, and the proposal lines the steps came from. The full proposal is read and then dropped. A file you choose is opened in your browser and only its text is sent. We also count how many steps you had to correct. If you join the test group, your email address and role are saved."],
      ["Your workspace", "There are no accounts. A cookie ties your projects to this browser for up to a year. Your private link opens the same projects on another device. Anyone who has that link can read, change and delete them."],
      ["What your client sees", "Anyone with a client link sees the project, both names, every step, the dates and the reasons for delays. They can mark their own steps as sent or give a new date. They do not see lines from your proposal. You can turn the link off."],
      ["Who else can see it", "The people who run Plotline can technically reach the database, and will only open a project to fix a problem you reported or with your permission."],
      ["AI", "This version reads proposals and messages with fixed rules on Plotline's own server. Nothing is sent to an AI provider or used to train a model. This page will change before that does."],
      ["Deleting", "Delete a project from its page and its plan, history and client link are removed. To leave the test group or remove anything else, email us."],
      ["Other companies", "The site is hosted by Vercel, and saved projects sit with a database host. They process requests on our behalf. Plotline has no advertising or tracking scripts."],
    ],
  },
  terms: {
    title: "Terms",
    description: "The terms for using Plotline.",
    sections: [
      ["Your work stays yours", "You keep every right in what you add. You allow Plotline to store and process it only to run the product for you. Add only client information you are allowed to share."],
      ["What the dates are", "Dates and delay counts come from the steps, lengths and arrival dates that you and your client enter. Check them. They are a record to talk from, and they do not replace your contract or legal advice."],
      ["A test version", "Plotline is being tested and is free during that time. Features can change, and the service can be unavailable. Keep your own copy of anything important."],
      ["Fair use", "Do not try to reach other people's projects, overload the service or add unlawful material."],
      ["Changes", "If these terms change, the new version appears here with a new date."],
    ],
  },
} as const;

export function Legal({ page }: { page: keyof typeof docs }) {
  const doc = docs[page];
  useMeta(`${doc.title} | Plotline`, { description: doc.description, index: true });
  return (
    <div className="gutter py-12 lg:py-20">
      <h1 className="font-display text-h2 font-extrabold">{doc.title}</h1>
      <p className="mt-2 text-meta text-ink-soft">Updated December 29, 2026</p>
      <div className="mt-8 border-t border-line">
        {doc.sections.map(([title, text]) => (
          <section key={title} className="grid grid-cols-1 gap-x-10 gap-y-1 border-b border-line py-6 md:grid-cols-[14rem_minmax(0,1fr)]">
            <h2 className="font-display text-h3 font-bold">{title}</h2><p className="max-w-[66ch]">{text}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function NotFound() {
  useMeta("Page not found | Plotline");
  return (
    <div className="gutter py-16 lg:py-24">
      <h1 className="font-display text-h1 font-extrabold">This page is not in the plan</h1>
      <p className="mt-4 text-lead">Your projects are where you left them.</p>
      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2"><Link to="/projects" className={button()}>See your projects</Link><Link to="/" className={button("outline")}>Go home</Link></div>
    </div>
  );
}
