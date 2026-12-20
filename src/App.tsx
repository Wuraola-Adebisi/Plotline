import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Archive,
  ArchiveRestore,
  CalendarDays,
  Check,
  Circle,
  Copy,
  Download,
  ChevronDown,
  ChevronUp,
  GripVertical,
  History,
  Lock,
  Plus,
  Pencil,
  Search,
  Star,
  Trash2,
  Undo2,
  Redo2,
  X,
} from "lucide-react";
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { cn } from "./lib/cn";
import PlotlineAIMockup from "./components/PlotlineAIMockup";

type MilestoneStatus = "upcoming" | "current" | "complete";

type Milestone = {
  id: string;
  title: string;
  date?: string;
  note?: string;
  status: MilestoneStatus;
};

type Plotline = {
  id: string;
  title: string;
  description?: string;
  startDate: string;
  milestones: Milestone[];
  favorite?: boolean;
  archived?: boolean;
};

const STORAGE_KEY = "plotline-data";
const VERSION_KEY = "plotline-versions";
const MAX_VERSION_SNAPSHOTS = 6;

type PlotVersion = { id: string; savedAt: string; plots: Plotline[] };

function loadVersions(): PlotVersion[] {
  try {
    const saved = localStorage.getItem(VERSION_KEY);
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is PlotVersion => !!item && typeof item === "object" && typeof item.id === "string" && typeof item.savedAt === "string" && Number.isFinite(Date.parse(item.savedAt)) && Array.isArray(item.plots) && item.plots.every(isPlot)).slice(0, MAX_VERSION_SNAPSHOTS);
  } catch {
    return [];
  }
}

function saveVersionSnapshot(plots: Plotline[]): PlotVersion[] {
  const existing = loadVersions();
  const snapshot: PlotVersion = { id: crypto.randomUUID(), savedAt: new Date().toISOString(), plots };
  const next = [snapshot, ...existing].slice(0, MAX_VERSION_SNAPSHOTS);
  try {
    let bounded = next;
    while (bounded.length > 1 && JSON.stringify(bounded).length > 1_500_000) bounded = bounded.slice(0, -1);
    if (JSON.stringify(bounded).length > 1_500_000) return existing;
    localStorage.setItem(VERSION_KEY, JSON.stringify(bounded));
    return bounded;
  } catch {
    return existing;
  }
}


function sampleDate(offsetDays: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Exact snapshot of the starter plot shipped before first-run data was corrected.
const legacyStarterSnapshot: Plotline = {
  id: "moving-to-lagos",
  title: "Moving to Lagos",
  description: "A simple path from decision to feeling properly settled.",
  startDate: "2026-09-01",
  milestones: [
    { id: "move-1", title: "Find apartments", date: "2026-09-03", status: "complete" },
    { id: "move-2", title: "Inspect apartments", date: "2026-09-10", status: "complete" },
    { id: "move-3", title: "Pay deposit", date: "2026-09-18", status: "current" },
    { id: "move-4", title: "Get the keys", date: "2026-09-28", status: "upcoming" },
    { id: "move-5", title: "Move in", date: "2026-10-03", status: "upcoming" },
    { id: "move-6", title: "Feel settled", date: "2026-10-17", status: "upcoming" },
  ],
};

const examplePlots: Plotline[] = [
  {
    id: "launch-my-first-product",
    title: "Launch my first product",
    description: "From the first usable version to putting it in the world.",
    startDate: sampleDate(-30),
    milestones: [
      { id: "launch-1", title: "Shape the idea", date: sampleDate(-25), status: "complete" },
      { id: "launch-2", title: "Build the MVP", date: sampleDate(-14), status: "complete" },
      { id: "launch-3", title: "Test with people", date: sampleDate(0), status: "current" },
      { id: "launch-4", title: "Polish the launch", date: sampleDate(7), status: "upcoming" },
      { id: "launch-5", title: "Put it live", date: sampleDate(14), status: "upcoming" },
      { id: "launch-6", title: "See what happens", date: sampleDate(21), status: "upcoming" },
    ],
  },
  {
    id: "moving-to-lagos",
    title: "Moving to Lagos",
    description: "A simple path from decision to feeling properly settled.",
    startDate: sampleDate(-28),
    milestones: [
      { id: "move-1", title: "Find apartments", date: sampleDate(-24), status: "complete" },
      { id: "move-2", title: "Inspect apartments", date: sampleDate(-14), status: "complete" },
      { id: "move-3", title: "Pay deposit", date: sampleDate(0), status: "current" },
      { id: "move-4", title: "Get the keys", date: sampleDate(7), status: "upcoming" },
      { id: "move-5", title: "Move in", date: sampleDate(14), status: "upcoming" },
      { id: "move-6", title: "Feel settled", date: sampleDate(28), status: "upcoming" },
    ],
  },
  {
    id: "land-my-first-frontend-role",
    title: "Land my first frontend role",
    description: "Turn the job search into a sequence instead of one giant task.",
    startDate: sampleDate(-35),
    milestones: [
      { id: "job-1", title: "Sharpen the portfolio", date: sampleDate(-30), status: "complete" },
      { id: "job-2", title: "Start applying", date: sampleDate(-18), status: "complete" },
      { id: "job-3", title: "Get through interviews", date: sampleDate(0), status: "current" },
      { id: "job-4", title: "Choose the right offer", date: sampleDate(10), status: "upcoming" },
      { id: "job-5", title: "Start the role", date: sampleDate(24), status: "upcoming" },
    ],
  },
  {
    id: "plan-the-wedding",
    title: "Plan the wedding",
    description: "Keep the big decisions visible without turning the whole thing into a checklist.",
    startDate: sampleDate(-60),
    milestones: [
      { id: "wed-1", title: "Set the date", date: sampleDate(-56), status: "complete" },
      { id: "wed-2", title: "Book the venue", date: sampleDate(-42), status: "complete" },
      { id: "wed-3", title: "Send invitations", date: sampleDate(0), status: "current" },
      { id: "wed-4", title: "Final fittings", date: sampleDate(21), status: "upcoming" },
      { id: "wed-5", title: "Get married", date: sampleDate(42), status: "upcoming" },
    ],
  },
  {
    id: "ship-a-client-website",
    title: "Ship a client website",
    description: "A project path from first conversation to launch day.",
    startDate: sampleDate(-21),
    milestones: [
      { id: "site-1", title: "Kickoff", date: sampleDate(-19), status: "complete" },
      { id: "site-2", title: "Approve the direction", date: sampleDate(-12), status: "complete" },
      { id: "site-3", title: "Build the pages", date: sampleDate(0), status: "current" },
      { id: "site-4", title: "Review together", date: sampleDate(7), status: "upcoming" },
      { id: "site-5", title: "Launch", date: sampleDate(14), status: "upcoming" },
    ],
  },
];

function isMilestone(value: unknown): value is Milestone {
  if (!value || typeof value !== "object") return false;
  const milestone = value as Partial<Milestone>;
  return (
    typeof milestone.id === "string" &&
    typeof milestone.title === "string" &&
    (milestone.status === "upcoming" || milestone.status === "current" || milestone.status === "complete") &&
    (milestone.date === undefined || typeof milestone.date === "string") &&
    (milestone.note === undefined || typeof milestone.note === "string")
  );
}

function isPlot(value: unknown): value is Plotline {
  if (!value || typeof value !== "object") return false;
  const plot = value as Partial<Plotline>;
  return (
    typeof plot.id === "string" &&
    typeof plot.title === "string" &&
    typeof plot.startDate === "string" &&
    (plot.favorite === undefined || typeof plot.favorite === "boolean") &&
    (plot.archived === undefined || typeof plot.archived === "boolean") &&
    Array.isArray(plot.milestones) &&
    plot.milestones.every(isMilestone)
  );
}

function loadPlots(): Plotline[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const validPlots = parsed.filter(isPlot);
        const migratedPlots = validPlots.filter((plot) => JSON.stringify(plot) !== JSON.stringify(legacyStarterSnapshot));
        if (migratedPlots.length !== validPlots.length) {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(migratedPlots));
          } catch {
            // The next attempted save will show a storage warning.
          }
        }
        return migratedPlots;
      }
    }
  } catch {
    // Invalid or unavailable browser data starts with an empty library.
  }
  return [];
}

function todayISO() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function formatDate(date?: string) {
  if (!date) return "No date";
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return "No date";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}


function downloadPlotMarkdown(plot: Plotline) {
  const lines = [
    `# ${plot.title}`,
    "",
    plot.description || "",
    "",
    `Started: ${formatDate(plot.startDate)}`,
    "",
    "## Milestones",
    "",
    ...plot.milestones.map((milestone, index) => {
      const marker = milestone.status === "complete" ? "x" : " ";
      const date = milestone.date ? ` — ${formatDate(milestone.date)}` : "";
      const note = milestone.note ? `\n  ${milestone.note}` : "";
      return `${index + 1}. [${marker}] ${milestone.title}${date}${note}`;
    }),
    "",
    "Exported from Plotline.",
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slugify(plot.title) || "plot"}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function duplicatePlotCopy(plot: Plotline): Plotline {
  return {
    ...plot,
    id: `${slugify(plot.title) || "plot"}-copy-${crypto.randomUUID()}`,
    title: `${plot.title} (copy)`,
    milestones: plot.milestones.map((milestone) => ({ ...milestone, id: crypto.randomUUID() })),
  };
}

const linkText = "text-sm font-semibold";
const textLink = cn(linkText, "inline-flex items-center gap-1.5 py-2.5 underline underline-offset-4 hover:no-underline");
const backLink = cn(linkText, "inline-flex items-center gap-2 py-2 underline-offset-4 hover:underline");
const btn =
  "inline-flex min-h-12 items-center justify-center gap-[9px] border-2 border-ink px-[18px] font-bold transition duration-200 hover:-translate-x-[3px] hover:-translate-y-[3px] hover:shadow-[5px_5px_0_var(--color-ink)] disabled:opacity-40 disabled:hover:translate-x-0 disabled:hover:translate-y-0 disabled:hover:shadow-none";
const btnDark = cn(btn, "bg-ink text-cream");
const btnLight = cn(btn, "border-lime bg-lime text-ink");
const heroH1 =
  "font-display font-extrabold tracking-[-.055em] text-[length:clamp(46px,8vw,96px)] lg:text-[length:clamp(52px,5vw,96px)] leading-[.94]";
const pageH1 =
  "font-display font-extrabold tracking-[-.05em] text-[length:clamp(40px,6.5vw,84px)] leading-[.96]";
const h2Section =
  "font-display font-extrabold tracking-[-.05em] text-[length:clamp(36px,5.5vw,68px)] leading-[.98]";
const leadText = "max-w-[56ch] text-lg leading-relaxed text-ink/75";
const tileTitle = "font-display text-[28px] font-bold leading-[1.02] tracking-[-.04em]";
const brandMark =
  "grid size-[30px] -rotate-[8deg] place-items-center border-2 border-ink bg-lime font-mono text-lg transition-transform duration-[250ms] group-hover:rotate-[8deg] group-hover:scale-105";
const field =
  "w-full rounded-none border-2 border-ink bg-cream px-3.5 py-3 text-ink outline-none transition-shadow placeholder:text-ink/50 focus:bg-white focus:shadow-[4px_4px_0_var(--color-ink)]";
const dateInput = cn(field, "[color-scheme:light]");
const labelText = "mb-2 block text-sm font-semibold";
const footerLink = "text-sm text-cream hover:text-lime";
const statusLabel: Record<MilestoneStatus, string> = { complete: "Complete", current: "Current", upcoming: "Upcoming" };
const pagePad = "px-section py-[48px] md:py-[72px]";

function Seo({ title, description, indexable = false }: { title: string; description: string; indexable?: boolean }) {
  useEffect(() => {
    const siteUrl = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, "");
    const canonicalUrl = `${siteUrl}${window.location.pathname}`;
    const imageUrl = `${siteUrl}/og-image.png`;

    document.title = title;

    const setMeta = (selector: string, attribute: "name" | "property", key: string, content: string) => {
      let tag = document.head.querySelector<HTMLMetaElement>(selector);
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute(attribute, key);
        document.head.appendChild(tag);
      }
      tag.content = content;
    };

    const setLink = (rel: string, href: string) => {
      let tag = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!tag) {
        tag = document.createElement("link");
        tag.rel = rel;
        document.head.appendChild(tag);
      }
      tag.href = href;
    };

    setMeta('meta[name="description"]', "name", "description", description);
    setMeta('meta[name="robots"]', "name", "robots", indexable ? "index, follow, max-image-preview:large" : "noindex, nofollow");
    setMeta('meta[property="og:title"]', "property", "og:title", title);
    setMeta('meta[property="og:description"]', "property", "og:description", description);
    setMeta('meta[property="og:type"]', "property", "og:type", "website");
    setMeta('meta[property="og:site_name"]', "property", "og:site_name", "Plotline");
    setMeta('meta[property="og:url"]', "property", "og:url", canonicalUrl);
    setMeta('meta[property="og:image"]', "property", "og:image", imageUrl);
    setMeta('meta[property="og:image:alt"]', "property", "og:image:alt", "Plotline — make the next chapter visible.");
    setMeta('meta[name="twitter:card"]', "name", "twitter:card", "summary_large_image");
    setMeta('meta[name="twitter:title"]', "name", "twitter:title", title);
    setMeta('meta[name="twitter:description"]', "name", "twitter:description", description);
    setMeta('meta[name="twitter:image"]', "name", "twitter:image", imageUrl);
    setLink("canonical", canonicalUrl);
  }, [title, description, indexable]);
  return null;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

function Header({ onUndo, onRedo, canUndo, canRedo, saveStatus }: { onUndo: () => void; onRedo: () => void; canUndo: boolean; canRedo: boolean; saveStatus: string }) {
  return (
    <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b-2 border-ink bg-paper px-bar md:h-[76px]">
      <Link to="/" className="group flex items-center gap-2.5 font-display text-[21px] font-extrabold tracking-[-1.2px] sm:text-2xl" aria-label="Plotline home">
        <span className={brandMark} aria-hidden="true">/</span>
        <span>plotline</span>
      </Link>

      <nav className="flex items-center gap-2 md:gap-7" aria-label="Main navigation">
        <div className="hidden items-center gap-1 sm:flex" aria-label="Edit history">
          <button type="button" onClick={onUndo} disabled={!canUndo} className="grid size-9 place-items-center border border-line disabled:opacity-30" aria-label="Undo last change" title="Undo last change"><Undo2 size={16} /></button>
          <button type="button" onClick={onRedo} disabled={!canRedo} className="grid size-9 place-items-center border border-line disabled:opacity-30" aria-label="Redo change" title="Redo change"><Redo2 size={16} /></button>
        </div>
        <span className="hidden text-xs text-ink/55 lg:inline" role="status" aria-live="polite">{saveStatus}</span>
        <NavLink
          to="/plots"
          className={({ isActive }) => cn(linkText, "py-2 underline-offset-[6px] hover:underline", isActive && "underline decoration-2")}
        >
          <span className="sm:hidden">Plots</span>
          <span className="hidden sm:inline">Your plots</span>
        </NavLink>
        <NavLink
          to="/contact/"
          className={({ isActive }) => cn("hidden sm:inline-flex", linkText, "py-2 underline-offset-[6px] hover:underline", isActive && "underline decoration-2")}
        >
          Contact
        </NavLink>
        <Link to="/create" className={cn(btnDark, "min-h-[38px] px-3 sm:min-h-10 sm:px-3.5")}>
          <Plus size={16} className="hidden sm:block" /> New plot
        </Link>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t-2 border-ink bg-smoke px-bar text-cream">
      <div className="grid gap-12 py-12 md:grid-cols-[minmax(0,1.4fr)_minmax(260px,.7fr)] md:gap-20 md:py-[72px]">
        <div className="max-w-[460px]">
          <Link to="/" className="group inline-flex items-center gap-2.5 font-display text-[25px] font-extrabold tracking-[-1.2px] text-cream" aria-label="Plotline home">
            <span className={cn(brandMark, "border-cream")} aria-hidden="true">/</span>
            <span>plotline</span>
          </Link>
          <p className="mt-6 max-w-[40ch] text-cream/70">Turn a big change into a path of milestones, and see where you are.</p>
          <Link to="/create" className={cn(btnLight, "mt-7")}>Create a plot <ArrowRight size={18} /></Link>
        </div>

        <div className="grid grid-cols-2 gap-8 md:gap-12">
          <nav className="flex flex-col items-start gap-3" aria-label="Explore">
            <h2 className="mb-1 text-sm font-semibold text-cream/55">Explore</h2>
            <Link to="/" className={footerLink}>Home</Link>
            <Link to="/plots" className={footerLink}>Your plots</Link>
            <Link to="/create" className={footerLink}>Create a plot</Link>
            <Link to="/contact/" className={footerLink}>Contact</Link>
          </nav>
          <nav className="flex flex-col items-start gap-3" aria-label="Legal">
            <h2 className="mb-1 text-sm font-semibold text-cream/55">Legal</h2>
            <Link to="/privacy" className={footerLink}>Privacy</Link>
            <Link to="/terms" className={footerLink}>Terms</Link>
          </nav>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-white/15 py-6 text-sm text-cream/60 md:flex-row md:justify-between">
        <span>© {new Date().getFullYear()} Plotline</span>
        <span>Your plans, your pace. Turn big changes into clear next steps.</span>
      </div>
    </footer>
  );
}

function useInView<T extends HTMLElement>(threshold = 0.3) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") { setInView(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setInView(true); observer.disconnect(); }
    }, { threshold });
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

const moveChecklist = ["Find apartments", "Inspect apartments", "Pay deposit", "Get the keys", "Book movers", "Buy boxes", "Change address", "Set up internet"];
const tickedItems = new Set(["Find apartments", "Buy boxes", "Set up internet"]);

function ProblemSection() {
  const [ref, inView] = useInView<HTMLDivElement>(0.35);
  const move = examplePlots.find((plot) => plot.id === "moving-to-lagos") ?? examplePlots[0];
  const current = move.milestones.find((item) => item.status === "current");

  return (
    <section className="bg-cream px-section py-[80px] md:py-[120px]" aria-labelledby="problem-heading">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)] lg:gap-[6vw]">
        <div className="self-start lg:sticky lg:top-[120px]">
          <h2 id="problem-heading" className={cn(h2Section, "max-w-[14ch]")}>Big changes do not fit in a checklist.</h2>
          <p className={cn(leadText, "mt-6")}>A checklist gives every item the same weight and says nothing about where you are. A chapter has moments, and some of them are already behind you.</p>
          <Link to="/create" className={cn(btnDark, "mt-8")}>Plot a chapter <ArrowRight size={18} /></Link>
        </div>

        <div ref={ref} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <figure className="flex flex-col border-2 border-ink bg-paper">
            <figcaption className="border-b-2 border-ink px-5 py-3 font-bold">As a checklist</figcaption>
            <ul className="flex-1 divide-y divide-line px-5 py-1.5">
              {moveChecklist.map((item) => {
                const ticked = tickedItems.has(item);
                return (
                  <li className="flex items-center gap-3 py-2.5 text-[15px]" key={item}>
                    <span className={cn("grid size-5 flex-none place-items-center border-2 border-ink", ticked && "bg-ink text-cream")}>{ticked && <Check size={13} />}</span>
                    <span className={cn(ticked && "text-ink/50 line-through")}>{item}</span>
                  </li>
                );
              })}
            </ul>
            <p className="border-t-2 border-ink px-5 py-3.5 text-sm">Three of eight ticked. Which part of the move are you in?</p>
          </figure>

          <figure className="flex flex-col border-2 border-ink bg-lime">
            <figcaption className="border-b-2 border-ink px-5 py-3 font-bold">As a path</figcaption>
            <ol className="flex-1 px-5 py-5">
              {move.milestones.map((milestone, index) => {
                const last = index === move.milestones.length - 1;
                const fill = milestone.status === "complete" ? "bg-orange text-cream" : milestone.status === "current" ? "bg-ink text-lime" : "bg-cream";
                return (
                  <li className="flex gap-4 pb-5 last:pb-0" key={milestone.id}>
                    <span className="relative flex flex-col items-center">
                      <span
                        className={cn("z-[1] grid size-7 place-items-center rounded-full border-2 border-ink bg-cream transition-colors duration-500", inView && fill)}
                        style={{ transitionDelay: `${index * 160}ms` }}
                      >
                        {milestone.status === "complete" && <Check size={14} />}
                      </span>
                      {!last && (
                        <span
                          className={cn("absolute top-7 -bottom-5 w-[3px] origin-top bg-ink transition-transform duration-500", inView ? "scale-y-100" : "scale-y-0")}
                          style={{ transitionDelay: `${index * 160 + 120}ms` }}
                        />
                      )}
                    </span>
                    <span className="pt-0.5">
                      <span className={cn("block text-[15px] font-semibold", milestone.status === "upcoming" && "text-ink/60")}>{milestone.title}</span>
                      {milestone.status === "current" && <span className="mt-1 inline-block bg-ink px-1.5 py-0.5 text-xs text-lime">You are here</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="border-t-2 border-ink px-5 py-3.5 text-sm">Six moments, and you are at: {current?.title}.</p>
          </figure>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const sample = examplePlots.find((plot) => plot.id === "moving-to-lagos") ?? examplePlots[0];
  const states = [
    { label: "Complete", note: "You have moved through it", icon: <Check size={14} />, fill: "bg-orange text-cream" },
    { label: "Current", note: "Where you are now", icon: null, fill: "bg-lime" },
    { label: "Upcoming", note: "Still ahead", icon: null, fill: "bg-cream" },
  ];
  const stepShell = "flex flex-col border-2 border-ink bg-cream md:not-first:-ml-0.5";
  const stepHead = "p-6 md:p-7";
  const stepVisual = "mt-auto border-t-2 border-ink bg-paper p-6 md:p-7";
  const stepTitle = "mt-5 font-display text-[26px] font-bold leading-[1.05] tracking-[-.04em]";

  return (
    <section id="how" className="scroll-mt-[76px] border-y-2 border-ink bg-paper px-section py-[80px] md:py-[120px]" aria-labelledby="how-heading">
      <div className="max-w-[760px]">
        <h2 id="how-heading" className={h2Section}>From a rough idea to a clear path</h2>
        <p className={cn(leadText, "mt-5")}>Describe the chapter, edit the plan, and tap to say where you are.</p>
      </div>

      <ol className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-0">
        <li className={stepShell}>
          <div className={stepHead}>
            <span className="grid size-9 place-items-center bg-ink font-display text-lg font-bold text-cream">1</span>
            <h3 className={stepTitle}>Describe the chapter</h3>
            <p className="mt-3 text-ink/75">Write what you are about to do. A move, a launch, a new job. Plotline creates a suggested milestone plan.</p>
          </div>
          <div className={stepVisual}>
            <span className="block text-xs text-ink/60">Your description</span>
            <div className="border-b-2 border-line pb-2 text-[15px] leading-snug">I am moving to Lagos and need a place sorted before I go.</div>
            <div className="mt-3 inline-flex items-center gap-2 bg-ink px-3 py-1.5 text-sm font-semibold text-cream">Build my plot</div>
          </div>
        </li>

        <li className={stepShell}>
          <div className={stepHead}>
            <span className="grid size-9 place-items-center bg-ink font-display text-lg font-bold text-cream">2</span>
            <h3 className={stepTitle}>Shape the milestones</h3>
            <p className="mt-3 text-ink/75">Edit, reorder or delete what it proposes, or add your own. Skip the small tasks.</p>
          </div>
          <div className={stepVisual}>
            <ul className="space-y-2">
              {sample.milestones.slice(0, 3).map((milestone) => (
                <li className="flex items-center justify-between gap-3 border border-line bg-cream px-3 py-2 text-sm" key={milestone.id}>
                  <span className="font-medium">{milestone.title}</span>
                  <span className="text-xs text-ink/60">{formatDate(milestone.date)}</span>
                </li>
              ))}
              <li className="flex items-center gap-2 border border-dashed border-ink px-3 py-2 text-sm text-ink/60"><Plus size={14} /> Add another moment</li>
            </ul>
          </div>
        </li>

        <li className={stepShell}>
          <div className={stepHead}>
            <span className="grid size-9 place-items-center bg-ink font-display text-lg font-bold text-cream">3</span>
            <h3 className={stepTitle}>Move through it</h3>
            <p className="mt-3 text-ink/75">Tap a milestone to set where you are. When plans change, describe the change and Plotline planning assistant reworks what is left.</p>
          </div>
          <div className={stepVisual}>
            <ul className="space-y-3">
              {states.map((state) => (
                <li className="flex items-center gap-3" key={state.label}>
                  <span className={cn("grid size-7 flex-none place-items-center rounded-full border-2 border-ink", state.fill)}>{state.icon}</span>
                  <span className="flex flex-col text-sm"><b className="font-semibold">{state.label}</b><span className="text-ink/65">{state.note}</span></span>
                </li>
              ))}
            </ul>
          </div>
        </li>
      </ol>
    </section>
  );
}

function AiSection() {
  const row = "flex items-center justify-between gap-3 border border-line bg-cream px-3 py-2 text-sm text-ink";
  const card = "flex flex-col border-2 border-cream/80 bg-smoke";
  return (
    <section id="ai" className="scroll-mt-[76px] border-b-2 border-ink bg-smoke px-section py-[80px] text-cream md:py-[120px]" aria-labelledby="ai-heading">
      <div className="max-w-[760px]">
        <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.1em] text-lime">Plotline planning assistant</span>
        <h2 id="ai-heading" className={cn(h2Section, "mt-4")}>Describe the change. Get the path.</h2>
        <p className="mt-5 max-w-[56ch] text-lg leading-relaxed text-cream/75">Write a few sentences about what you are about to do and Plotline creates a suggested path of milestones. When plans move, tell it what changed and it reworks the dates of what is left. You review everything before it is saved.</p>
      </div>

      <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-2">
        <article className={card}>
          <div className="p-7 md:p-9">
            <h3 className={tileTitle}>Get a suggested path</h3>
            <p className="mt-3 max-w-[44ch] text-cream/75">Describe the chapter in your own words. You get milestones with dates, ready to edit, reorder or delete before you use the plot.</p>
          </div>
          <div className="mt-auto border-t-2 border-cream/80 bg-paper p-6 text-ink md:p-7" aria-hidden="true">
            <span className="block text-xs text-ink/60">Your description</span>
            <div className="border-b-2 border-line pb-2 text-[15px] leading-snug">I am moving to Lagos and need a place sorted before I go.</div>
            <ul className="mt-4 space-y-2">
              <li className={row}><span className="font-medium">Find apartments</span><span className="text-xs text-ink/60">{formatDate(examplePlots[1].milestones[0].date)}</span></li>
              <li className={row}><span className="font-medium">Inspect apartments</span><span className="text-xs text-ink/60">{formatDate(examplePlots[1].milestones[1].date)}</span></li>
              <li className={row}><span className="font-medium">Pay deposit</span><span className="text-xs text-ink/60">{formatDate(examplePlots[1].milestones[2].date)}</span></li>
            </ul>
          </div>
        </article>

        <article className={card}>
          <div className="p-7 md:p-9">
            <h3 className={tileTitle}>Rework my path</h3>
            <p className="mt-3 max-w-[44ch] text-cream/75">Say what changed, such as a delayed start or a new deadline. Completed milestones stay as they are, and you approve the new dates before they apply.</p>
          </div>
          <div className="mt-auto border-t-2 border-cream/80 bg-paper p-6 text-ink md:p-7" aria-hidden="true">
            <span className="block text-xs text-ink/60">What changed</span>
            <div className="border-b-2 border-line pb-2 text-[15px] leading-snug">The landlord pushed the handover back two weeks.</div>
            <ul className="mt-4 space-y-2">
              <li className={cn(row, "text-ink/60")}><span className="flex items-center gap-2 font-medium"><Lock size={13} /> Inspect apartments</span><span className="text-xs">Complete</span></li>
              <li className={row}><span className="font-medium">Pay deposit</span><span className="text-xs text-ink/60">18 Sep to 2 Oct</span></li>
              <li className={row}><span className="font-medium">Get the keys</span><span className="text-xs text-ink/60">28 Sep to 12 Oct</span></li>
            </ul>
          </div>
        </article>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link to="/create?ai=1" className={btnLight}>Get a suggested path <ArrowRight size={18} /></Link>
        <Link to="/create" className="font-semibold text-cream underline underline-offset-4 hover:text-lime">Create a plot yourself</Link>
      </div>
    </section>
  );
}

function Features() {
  const chip = "inline-flex items-center gap-1.5 border-2 border-ink px-3 py-1.5 text-sm font-semibold";
  const dragRow = "flex items-center gap-2 border-2 border-ink bg-paper px-3 py-2 text-sm font-medium";

  return (
    <section className="bg-paper px-section py-[80px] md:py-[120px]" aria-labelledby="features-heading">
      <div className="max-w-[760px]">
        <h2 id="features-heading" className={h2Section}>What a plot gives you</h2>
      </div>

      <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-6">
        <article className="flex flex-col justify-between gap-10 border-2 border-ink bg-orange p-7 md:col-span-4 md:p-9">
          <div>
            <h3 className={tileTitle}>Know where you are</h3>
            <p className="mt-3 max-w-[44ch]">Every milestone is upcoming, current or complete. One marks the place you are right now, and the path fills in behind it.</p>
          </div>
          <ul className="flex flex-wrap gap-2">
            <li className={cn(chip, "bg-ink text-cream")}><Check size={15} /> Complete</li>
            <li className={cn(chip, "bg-lime")}><span className="size-2.5 rounded-full bg-ink" /> Current</li>
            <li className={cn(chip, "bg-cream")}><Circle size={14} /> Upcoming</li>
          </ul>
        </article>

        <article className="flex flex-col justify-between gap-8 border-2 border-ink bg-cream p-7 md:col-span-2">
          <div>
            <h3 className={tileTitle}>Reorder when plans change</h3>
            <p className="mt-3 text-ink/75">Move a milestone up or down with the arrows, or drag it on a computer.</p>
          </div>
          <div className="space-y-2" aria-hidden="true">
            <div className={dragRow}><GripVertical size={16} /> Pay deposit</div>
            <div className={cn(dragRow, "translate-x-3 -rotate-2 bg-lime shadow-[4px_4px_0_var(--color-ink)]")}><GripVertical size={16} /> Get the keys</div>
            <div className={dragRow}><GripVertical size={16} /> Move in</div>
          </div>
        </article>

        <article className="flex flex-col justify-between gap-8 border-2 border-ink bg-cream p-7 md:col-span-2">
          <div>
            <h3 className={tileTitle}>Not a straight line</h3>
            <p className="mt-3 text-ink/75">Tap any milestone to make it current. Progress does not have to be linear.</p>
          </div>
          <div className="flex items-center gap-2" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((dot) => (
              <span className={cn("size-6 rounded-full border-2 border-ink", dot < 2 && "bg-orange", dot === 3 && "size-8 bg-lime ring-4 ring-lime/40")} key={dot} />
            ))}
          </div>
        </article>

        <article className="flex flex-col justify-between gap-8 border-2 border-ink bg-blue p-7 text-cream md:col-span-2">
          <div>
            <h3 className={tileTitle}>Stays on your device</h3>
            <p className="mt-3 text-cream/85">No account. Your plots and planning prompts stay in your browser.</p>
          </div>
          <Lock size={30} aria-hidden="true" />
        </article>

        <article className="flex flex-col justify-between gap-8 border-2 border-ink bg-cream p-7 md:col-span-2">
          <div>
            <h3 className={tileTitle}>Dates and notes, if useful</h3>
            <p className="mt-3 text-ink/75">Add either to a milestone, or leave them blank.</p>
          </div>
          <div className="border-2 border-ink bg-paper p-3 text-sm" aria-hidden="true">
            <b className="font-semibold">Pay deposit</b>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-ink/60"><CalendarDays size={13} /> {formatDate(examplePlots[1].milestones[2].date)}</div>
          </div>
        </article>
      </div>
    </section>
  );
}

const faqs = [
  { q: "How does the planning assistant work?", a: "The current version uses built-in planning rules in your browser to suggest milestones and timing changes. It does not connect to a live AI model. Review and edit every suggestion before applying it." },
  { q: "Is the plan it gives me final?", a: "No. It is a draft. Edit, reorder or remove any milestone, and check every date before you apply it." },
  { q: "Does Plotline send what I write anywhere?", a: "No. Your description and plots are processed in your browser and are not sent to an AI provider or Plotline server." },
  { q: "Do I need an account?", a: "No. Your plots are saved in your browser, so there is nothing to sign up for." },
  { q: "Will my plots show up on my phone and my laptop?", a: "Not yet. A plot lives in the browser where you created it, so another browser or device starts empty. Clearing your browser data also removes your plots." },
  { q: "How is this different from a to-do list?", a: "A to-do list holds tasks. A plot holds the moments of a chapter in order and shows which one you are in." },
  { q: "How many milestones should I add?", a: "Think in moments, not every small task. The examples on this page use five or six." },
  { q: "Do I have to finish them in order?", a: "No. Tap any milestone to make it current, and move milestones up or down when the plan changes." },
  { q: "Are dates required?", a: "No. Dates and notes are optional on every milestone." },
];

function Faq() {
  return (
    <section className="bg-cream px-section py-[80px] md:py-[120px]" aria-labelledby="faq-heading">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,.7fr)_minmax(0,1.3fr)] lg:gap-[6vw]">
        <div className="self-start">
          <h2 id="faq-heading" className={h2Section}>Common questions</h2>
          <p className={cn(leadText, "mt-5")}>Short answers about how Plotline saves and shows your plots.</p>
        </div>
        <div>
          {faqs.map((item) => (
            <details className="group border-b-2 border-ink first:border-t-2" key={item.q}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="grid size-8 flex-none place-items-center border-2 border-ink transition-transform duration-200 group-open:rotate-45 group-open:bg-lime"><Plus size={16} /></span>
              </summary>
              <p className="max-w-[60ch] pb-6 text-ink/75">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="bg-smoke px-section py-[80px] text-cream md:py-[120px]" aria-labelledby="cta-heading">
      <div className="flex w-full max-w-[560px] items-center" aria-hidden="true">
        {["bg-orange", "bg-orange", "bg-lime ring-4 ring-lime/30", "bg-transparent", "bg-transparent"].map((fill, index, all) => (
          <div className={cn("flex items-center", index < all.length - 1 && "flex-1")} key={index}>
            <span className={cn("size-7 flex-none rounded-full border-2 border-cream/80", fill)} />
            {index < all.length - 1 && <span className={cn("h-[3px] flex-1", index < 2 ? "bg-orange" : "bg-cream/30")} />}
          </div>
        ))}
      </div>
      <h2 id="cta-heading" className="mt-10 max-w-[16ch] font-display text-[length:clamp(40px,6.5vw,92px)] font-extrabold tracking-[-.05em] leading-[.95]">You already know the chapter. Give it a path.</h2>
      <p className="mt-6 max-w-[48ch] text-lg text-cream/75">Describe it and get a suggested set of milestones, or add them yourself. You can reorder them whenever the plan changes.</p>
      <div className="mt-9 flex flex-wrap items-center gap-6">
        <Link to="/create?ai=1" className={btnLight}>Get a suggested path <ArrowRight size={18} /></Link>
        <Link to="/create" className="font-semibold text-cream underline underline-offset-4 hover:text-lime">Create a plot yourself</Link>
        <Link to="/plots" className="font-semibold text-cream underline underline-offset-4 hover:text-lime">See your plots</Link>
      </div>
    </section>
  );
}

function Home() {
  const [exampleIndex, setExampleIndex] = useState(0);
  const [progressById, setProgressById] = useState<Record<string, number>>({});
  const baseExample = examplePlots[exampleIndex];
  const currentIndex =
    progressById[baseExample.id] ?? Math.max(0, baseExample.milestones.findIndex((item) => item.status === "current"));
  const activeExample: Plotline = {
    ...baseExample,
    milestones: baseExample.milestones.map((item, index): Milestone => ({
      ...item,
      status: index < currentIndex ? "complete" : index === currentIndex ? "current" : "upcoming",
    })),
  };
  const activeComplete = currentIndex;
  const pad = (value: number) => String(value).padStart(2, "0");

  return (
    <main>
      <Seo title="Plotline — Make the next chapter visible" description="Turn a major goal or life change into a clear path of milestones. Plan the important moments, track your progress and adapt when things change." indexable />

      <section className="relative overflow-hidden border-b-2 border-ink bg-orange px-section py-[48px] md:py-[72px] lg:py-[88px]">
        <div className="pointer-events-none absolute inset-0 animate-pattern-drift bg-[radial-gradient(var(--color-ink)_1.3px,transparent_1.3px)] bg-[length:18px_18px] opacity-70 [mask-image:linear-gradient(90deg,black_0%,transparent_78%)]" aria-hidden="true" />
        <div className="relative z-[1] grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-[5vw]">
          <div className="animate-rise-in">
            <h1 className={cn(heroH1, "text-balance")}>Make the next chapter visible.</h1>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed sm:text-xl">Describe a big change and Plotline suggests the milestones. Then mark where you are and see what comes next.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link to="/create?ai=1" className={btnDark}>Get a suggested path</Link>
              <Link to="/create" className={textLink}>Create a plot yourself</Link>
              <a href="#how" className={textLink}>See how it works</a>
            </div>
          </div>

          <div className="animate-float-in border-[3px] border-ink bg-cream shadow-[8px_8px_0_var(--color-ink)] sm:shadow-[12px_12px_0_var(--color-ink)]" aria-label={`Interactive example: ${activeExample.title}`}>
            <div className="flex gap-1.5 overflow-x-auto border-b-2 border-ink bg-paper p-2.5 [scrollbar-width:thin] sm:flex-wrap sm:overflow-x-visible" role="group" aria-label="Choose an example chapter">
              {examplePlots.map((example, index) => (
                <button
                  type="button"
                  className={cn(
                    "shrink-0 border-2 border-transparent px-3 py-1.5 text-sm font-semibold whitespace-nowrap hover:border-ink",
                    index === exampleIndex && "border-ink bg-ink text-cream",
                  )}
                  key={example.id}
                  onClick={() => setExampleIndex(index)}
                  aria-pressed={index === exampleIndex}
                >
                  {example.title}
                </button>
              ))}
            </div>

            <div className="p-5 sm:p-7">
              <div className="font-display text-[length:clamp(28px,3.4vw,44px)] leading-none font-extrabold tracking-[-.045em]">{activeExample.title}</div>
              <p className="mt-2 text-sm text-ink/70">Step {currentIndex + 1} of {activeExample.milestones.length}</p>

              <ol className="mt-6">
                {activeExample.milestones.map((milestone, index) => {
                  const last = index === activeExample.milestones.length - 1;
                  return (
                    <li key={milestone.id}>
                      <button
                        type="button"
                        className="group flex w-full items-start gap-4 py-1.5 text-left"
                        onClick={() => setProgressById((current) => ({ ...current, [baseExample.id]: index }))}
                        aria-label={`Set ${milestone.title} as current`}
                        aria-current={milestone.status === "current" ? "step" : undefined}
                      >
                        <span className="relative flex flex-col items-center self-stretch">
                          <span
                            className={cn(
                              "z-[1] grid size-7 flex-none place-items-center rounded-full border-2 border-ink bg-cream text-xs font-bold transition-colors duration-200 group-hover:bg-lime",
                              milestone.status === "complete" && "bg-orange text-cream group-hover:bg-orange",
                              milestone.status === "current" && "bg-ink text-lime group-hover:bg-ink",
                            )}
                          >
                            {milestone.status === "complete" ? <Check size={14} /> : index + 1}
                          </span>
                          {!last && <span className={cn("absolute top-7 -bottom-3 w-[3px] bg-ink/15", milestone.status === "complete" && "bg-orange")} />}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col pb-1.5 pt-0.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-4">
                          <span className={cn("font-semibold", milestone.status === "upcoming" && "text-ink/60")}>{milestone.title}</span>
                          <span className="text-sm text-ink/60">{formatDate(milestone.date)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              <p className="mt-5 border-t-2 border-ink pt-4 text-sm text-ink/70">Select any step to move the marker. This is how every plot works.</p>
            </div>
          </div>
        </div>
      </section>

      <ProblemSection />
      <HowItWorks />
      <AiSection />

      <section id="demo" className="overflow-hidden border-b-2 border-ink bg-lime py-[80px] md:py-[120px]" aria-labelledby="demo-heading">
        <div className="px-section mb-12 max-w-[760px]">
          <h2 id="demo-heading" className={h2Section}>See a finished path</h2>
          <p className={cn(leadText, "mt-5 text-ink/80")}>Pick a chapter and read it from left to right. Each one has a past, a present and a future.</p>
        </div>
        <div className="mx-auto grid w-[calc(100%_-_40px)] grid-cols-1 border-[3px] border-ink bg-cream shadow-[10px_10px_0_var(--color-ink)] md:grid-cols-[270px_minmax(0,1fr)] md:shadow-[14px_14px_0_var(--color-ink)] lg:w-[min(1200px,calc(100%_-_clamp(40px,14vw,200px)))]">
          <div className="flex flex-col bg-smoke p-7 text-cream md:min-h-[390px]">
            <span className="text-sm text-cream/60">Example chapter</span>
            <strong className="mt-3 font-display text-[30px] leading-none font-bold tracking-[-.04em]">{activeExample.title}</strong>
            <div className="mt-8 flex items-baseline gap-2 md:mt-auto"><b className="font-display text-[32px] font-bold">{pad(activeExample.milestones.length)}</b><span className="text-sm text-cream/60">milestones</span></div>
            <div className="mt-3 flex items-baseline gap-2"><b className="font-display text-[32px] font-bold">{pad(activeComplete)}</b><span className="text-sm text-cream/60">complete</span></div>
          </div>
          <div className="min-w-0 px-3.5 py-[25px] max-md:overflow-hidden md:px-[35px] md:py-10"><TimelinePreview plot={activeExample} /></div>
        </div>
        <div className="px-section pt-10">
          <div className="grid grid-cols-1 border-t-2 border-l-2 border-ink sm:grid-cols-2 md:grid-cols-5">
            {examplePlots.map((example, index) => (
              <button
                type="button"
                className={cn(
                  "grid min-h-[82px] grid-cols-[1fr_auto] items-center gap-3 border-r-2 border-b-2 border-ink px-4 py-3.5 text-left text-ink transition-colors duration-200 hover:bg-cream",
                  index === exampleIndex && "bg-ink text-cream hover:bg-ink",
                )}
                key={example.id}
                onClick={() => setExampleIndex(index)}
                aria-pressed={index === exampleIndex}
              >
                <strong className="font-display text-base leading-[1.05] font-bold tracking-[-.035em]">{example.title}</strong>
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
        </div>
      </section>

      <Features />
      <Faq />
      <FinalCta />
    </main>
  );
}

function TimelinePreview({ plot }: { plot: Plotline }) {
  return (
    <div
      className="relative grid min-h-[300px] grid-cols-[repeat(var(--count),minmax(0,1fr))] items-start before:absolute before:top-[27px] before:right-[calc(100%_/_var(--count)_-_27px)] before:left-[27px] before:h-[3px] before:bg-ink before:content-[''] max-md:flex max-md:flex-col max-md:before:hidden"
      style={{ ["--count" as string]: plot.milestones.length }}
    >
      {plot.milestones.map((milestone, index) => (
        <div
          className="group relative z-[1] animate-node-in max-md:grid max-md:grid-cols-[54px_1fr] max-md:gap-5 max-md:pb-8"
          style={{ animationDelay: `${index * 0.08}s` }}
          key={milestone.id}
        >
          {index < plot.milestones.length - 1 && <span className="absolute top-[54px] bottom-0 left-[25.5px] w-[3px] bg-ink md:hidden" aria-hidden="true" />}
          <div
            className={cn(
              "grid size-[54px] place-items-center border-[3px] border-ink bg-paper font-mono text-xs transition duration-200 group-hover:-translate-y-[5px] group-hover:rotate-6",
              milestone.status === "complete" && "bg-lime",
              milestone.status === "current" && "scale-[1.15] bg-orange",
            )}
          >
            {milestone.status === "complete" ? <Check size={15} /> : index + 1}
          </div>
          <div className="flex flex-col gap-[5px] pr-3.5 max-md:mt-1 md:mt-[17px]">
            <span className="font-mono text-[10px] uppercase">{formatDate(milestone.date)}</span>
            <strong className="text-[15px] leading-[1.1]">{milestone.title}</strong>
          </div>
        </div>
      ))}
    </div>
  );
}

const legalDocs = {
  privacy: {
    title: "Privacy Policy",
    seoTitle: "Privacy Policy — Plotline",
    description: "How Plotline handles information and local data.",
    intro: "Plotline is a browser-based tool for turning a major chapter or goal into a visual sequence of milestones. This policy explains what information the current version of Plotline handles.",
    sections: [
      { id: "what-we-store", title: "What we store", body: "Your plots are stored in your browser using local storage. They may include chapter names, descriptions, dates, milestone titles, notes, and progress states that you enter. The planning assistant uses built-in rules in your browser. It does not send your prompt or plot to a server. If that changes, this policy will be updated before it does." },
      { id: "what-we-collect", title: "What we collect", body: "Plotline does not require an account, collect a name or email address for this feature, or use advertising trackers. We do not operate a backend database for your plots, and no prompts or plot details are sent to an AI provider." },
      { id: "external-services", title: "External services", body: "The site loads typefaces from Google Fonts. When a page loads, your browser requests font files directly from Google, which may receive standard connection information such as your IP address and browser details. Your plots and planning prompts are not included in those requests. System fonts are used if remote fonts are unavailable." },
      { id: "your-responsibility", title: "Your responsibility", body: "Because plot data is stored locally, clearing browser storage, using a different browser or device, or certain browser privacy settings may remove access to saved plots. You can download a JSON backup from Your plots and restore it in another browser. Keep backup files private and store them somewhere secure. Do not use Plotline as the sole record for critical information." },
      { id: "changes", title: "Changes", body: "This policy will be updated before any AI provider, server-side processing, analytics, or other service changes how information is handled." },
    ],
  },
  terms: {
    title: "Terms of Use",
    seoTitle: "Terms of Use — Plotline",
    description: "The terms that apply when you use Plotline.",
    intro: "By using Plotline, you agree to use the product responsibly and to these terms. Plotline is a planning and visualization tool, not professional, legal, financial, medical, or other expert advice.",
    sections: [
      { id: "the-product", title: "The product", body: "Plotline lets you create and manage personal chapter timelines in your browser. Features may change, be removed, or become unavailable without notice." },
      { id: "your-content", title: "Your content", body: "You remain responsible for the information you enter into Plotline. Keep independent copies of anything important. The current version stores plot data locally on your device. You are responsible for downloading and protecting any backup files you create." },
      { id: "acceptable-use", title: "Acceptable use", body: "Do not use Plotline to store unlawful content, interfere with the service, or attempt unauthorized access to systems or data." },
      { id: "no-guarantees", title: "No guarantees", body: "Plotline is provided on an “as available” basis. We do not guarantee that the service will always be available, error-free, or that locally stored data will never be lost." },
      { id: "changes-to-terms", title: "Changes to these terms", body: "These terms may be updated as the product develops. Continued use of Plotline after an update means you accept the revised terms." },
    ],
  },
};

function ContactPage() {
  const email = "contact@tryplotlinestudio.com";
  return (
    <main className={cn(pagePad, "min-h-[calc(100vh_-_140px)]")}>
      <Seo
        title="Contact Plotline — Product support and enquiries"
        description="Contact the Plotline team for product questions, feedback, bug reports and other enquiries. Email contact@tryplotlinestudio.com."
        indexable
      />
      <Link to="/" className={backLink}><ArrowLeft size={16} /> Back home</Link>
      <section className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.72fr)] lg:items-end lg:gap-16">
        <div>
          <span className="inline-flex border-2 border-ink bg-lime px-3 py-1.5 text-xs font-bold uppercase tracking-[.1em]">Get in touch</span>
          <h1 className={cn(pageH1, "mt-6 max-w-[11ch]")}>Let's talk about Plotline.</h1>
          <p className={cn(leadText, "mt-6 max-w-[52ch]")}>
            Have a question, spotted something that needs fixing, or want to share an idea? Send us an email. We read product feedback and enquiries at the address below.
          </p>
        </div>
        <div className="border-2 border-ink bg-orange p-6 sm:p-8">
          <span className="text-sm font-semibold">Email Plotline</span>
          <a href="mailto:contact@tryplotlinestudio.com?subject=Plotline%20enquiry" className="mt-3 block break-all font-display text-[clamp(22px,3vw,32px)] font-bold leading-tight tracking-[-.04em] underline decoration-2 underline-offset-4">{email}</a>
          <a href="mailto:contact@tryplotlinestudio.com?subject=Plotline%20enquiry" className={cn(btnDark, "mt-7 w-full")}>Send an email <ArrowRight size={18} /></a>
        </div>
      </section>
      <section className="mt-16 grid grid-cols-1 gap-6 border-t-2 border-ink pt-8 md:grid-cols-2 md:gap-12">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-[-.03em]">What can you contact us about?</h2>
          <ul className="mt-5 space-y-3 text-ink/80">
            <li className="border-b border-line pb-3">Questions about using Plotline</li>
            <li className="border-b border-line pb-3">Bug reports and technical issues</li>
            <li className="border-b border-line pb-3">Product feedback and feature ideas</li>
            <li className="border-b border-line pb-3">Partnerships and other enquiries</li>
          </ul>
        </div>
        <div className="bg-paper p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold tracking-[-.03em]">Help us understand the issue</h2>
          <p className="mt-4 leading-relaxed text-ink/75">If you are reporting a problem, include what you were trying to do, what happened instead, and the browser or device you were using. Screenshots can help. Please do not email passwords or sensitive personal information.</p>
          <p className="mt-5 text-sm text-ink/65">Plot data is stored in your browser. We cannot access your saved plots, so include only the details needed to explain the issue.</p>
        </div>
      </section>
    </main>
  );
}
function LegalPage({ type }: { type: "privacy" | "terms" }) {
  const doc = legalDocs[type];
  return (
    <main className={cn(pagePad, "min-h-[calc(100vh_-_140px)]")}>
      <Seo title={doc.seoTitle} description={doc.description} />
      <Link to="/" className={backLink}><ArrowLeft size={16} /> Back home</Link>
      <h1 className={cn(pageH1, "mt-8")}>{doc.title}</h1>
      <p className="mt-4 text-sm text-ink/65">Last updated December 20, 2026</p>

      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-[6vw]">
        <nav className="self-start border-2 border-ink bg-cream p-5 lg:sticky lg:top-[100px]" aria-label="On this page">
          <h2 className="text-sm font-semibold text-ink/65">On this page</h2>
          <ul className="mt-3 space-y-2">
            {doc.sections.map((section) => (
              <li key={section.id}><a href={`#${section.id}`} className="text-sm font-semibold underline-offset-4 hover:underline">{section.title}</a></li>
            ))}
          </ul>
        </nav>

        <div className="max-w-[68ch]">
          <p className="text-xl leading-relaxed">{doc.intro}</p>
          {doc.sections.map((section) => (
            <section id={section.id} className="scroll-mt-[100px] border-t-2 border-ink pt-6 mt-10" aria-labelledby={`${section.id}-title`} key={section.id}>
              <h2 id={`${section.id}-title`} className="font-display text-[28px] leading-[1.05] font-bold tracking-[-.03em]">{section.title}</h2>
              <p className="mt-3 text-lg leading-[1.7] text-ink/80">{section.body}</p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

function PathPreview({ title, steps }: { title: string; steps: { title: string; date: string }[] }) {
  const named = steps.filter((step) => step.title.trim());
  const placeholder = named.length === 0;
  const rows = placeholder ? [{ title: "Your first milestone", date: "" }, { title: "Your next milestone", date: "" }] : named;

  return (
    <div className="border-2 border-ink bg-lime">
      <div className="border-b-2 border-ink px-5 py-3 font-bold">Preview</div>
      <div className="px-5 py-5">
        <div className="font-display text-2xl leading-tight font-bold tracking-[-.03em] [overflow-wrap:anywhere]">{title.trim() || "Your chapter"}</div>
        <ol className="mt-5">
          {rows.map((row, index) => {
            const last = index === rows.length - 1;
            return (
              <li className="flex gap-4 pb-5 last:pb-0" key={index}>
                <span className="relative flex flex-col items-center">
                  <span className={cn("z-[1] grid size-7 place-items-center rounded-full border-2 border-ink bg-cream text-xs font-bold", index === 0 && "bg-ink text-lime")}>{index + 1}</span>
                  {!last && <span className="absolute top-7 -bottom-5 w-[3px] bg-ink" />}
                </span>
                <span className="min-w-0 pt-0.5">
                  <span className={cn("block font-semibold [overflow-wrap:anywhere]", placeholder && "text-ink/55")}>{row.title}</span>
                  {index === 0 && !placeholder && <span className="mt-1 inline-block bg-ink px-1.5 py-0.5 text-xs text-lime">You are here</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="border-t-2 border-ink px-5 py-3.5 text-sm">The first milestone starts as current. You can change that any time.</p>
    </div>
  );
}

function CreatePlot({ onCreate }: { onCreate: (plot: Plotline) => void }) {
  const navigate = useNavigate();
  const [aiOpen, setAiOpen] = useState(() => new URLSearchParams(window.location.search).get("ai") === "1");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState(todayISO);
  const [milestones, setMilestones] = useState([
    { title: "", date: "", note: "" },
    { title: "", date: "", note: "" },
  ]);

  const finePointer = Boolean(window.matchMedia?.("(pointer: fine)").matches);
  const filledCount = milestones.filter((item) => item.title.trim()).length;
  const canCreate = Boolean(title.trim() && filledCount > 0);

  const addMilestone = () => setMilestones((items) => [...items, { title: "", date: "", note: "" }]);

  const updateMilestone = (index: number, field: "title" | "date" | "note", value: string) =>
    setMilestones((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));

  const removeMilestone = (index: number) =>
    setMilestones((items) => items.length > 2 ? items.filter((_, i) => i !== index) : items);

  const create = () => {
    if (!canCreate) return;
    const plot: Plotline = {
      id: `${slugify(title)}-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      startDate,
      milestones: milestones
        .filter((item) => item.title.trim())
        .map((item, index) => ({
          id: crypto.randomUUID(),
          title: item.title.trim(),
          date: item.date || undefined,
          note: item.note.trim() || undefined,
          status: index === 0 ? "current" : "upcoming",
        })),
    };
    onCreate(plot);
    navigate(`/plot/${plot.id}`);
  };

  return (
    <main className={pagePad}>
      <Seo title="Create a plot — Plotline" description="Turn a chapter, goal, or major transition into a visual path." />
      <Link to="/" className={backLink}><ArrowLeft size={16} /> Back home</Link>
      <div className="mt-8 max-w-[760px]">
        <h1 className={pageH1}>What are you moving through?</h1>
        <p className={cn(leadText, "mt-5")}>A chapter can be practical, personal or ambitious. Name it, then add the moments that matter.</p>
      </div>

      <section className="mt-8 flex flex-col gap-4 border-2 border-ink bg-lime p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="max-w-[48ch]">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.1em]">Plotline planning assistant</span>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-[-.04em]">Start with the idea, not a blank form.</h2>
          <p className="mt-2 text-sm text-ink/75">Describe what you want to do and get a milestone plan you can make your own.</p>
        </div>
        <button type="button" className={cn(btnDark, "flex-none")} onClick={() => setAiOpen(true)}>Get a suggested path</button>
      </section>

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,.7fr)] lg:gap-[5vw]">
        <div>
          <div className="grid grid-cols-1 gap-6">
            <label className="block">
              <span className={labelText}>Chapter name</span>
              <input autoFocus={finePointer} className={cn(field, "text-base font-semibold sm:text-xl")} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Launch my first product" />
            </label>
            <label className="block">
              <span className={labelText}>Description <span className="font-normal text-ink/60">(optional)</span></span>
              <textarea className={cn(field, "resize-y")} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What does getting through this chapter look like?" rows={3} />
            </label>
            <label className="block sm:max-w-[260px]">
              <span className={labelText}>Starting point</span>
              <input className={dateInput} type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </label>
          </div>

          <div className="mt-12">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-3xl font-bold tracking-[-.03em]">Milestones</h2>
              <span className="text-sm text-ink/65">{filledCount} of {milestones.length} named</span>
            </div>
            <p className="mt-1 text-ink/70">Think in moments, not every small task.</p>

            <ol className="mt-6 space-y-4">
              {milestones.map((milestone, index) => (
                <li className="animate-rise-in border-2 border-ink bg-paper p-4 sm:p-5" key={index}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid size-8 flex-none place-items-center bg-ink font-display font-bold text-cream">{index + 1}</span>
                      <span className="text-sm font-semibold">Milestone {index + 1}</span>
                    </div>
                    <button
                      type="button"
                      className="grid size-9 flex-none place-items-center border-2 border-ink bg-cream enabled:hover:bg-pink disabled:opacity-40"
                      onClick={() => removeMilestone(index)}
                      aria-label={`Remove milestone ${index + 1}`}
                      disabled={milestones.length <= 2}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3">
                    <input
                      className={cn(field, "font-semibold")}
                      value={milestone.title}
                      onChange={(event) => updateMilestone(index, "title", event.target.value)}
                      placeholder={index === 0 ? "First meaningful step" : "Next meaningful step"}
                      aria-label={`Milestone ${index + 1} title`}
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[190px_minmax(0,1fr)]">
                      <input className={dateInput} type="date" value={milestone.date} onChange={(event) => updateMilestone(index, "date", event.target.value)} aria-label={`Milestone ${index + 1} date`} />
                      <input className={field} value={milestone.note} onChange={(event) => updateMilestone(index, "note", event.target.value)} placeholder="A note, if useful" aria-label={`Milestone ${index + 1} note`} />
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            <button type="button" className="mt-4 flex w-full items-center justify-center gap-2 border-2 border-dashed border-ink px-4 py-3 font-semibold hover:bg-lime" onClick={addMilestone}>
              <Plus size={17} /> Add a milestone
            </button>
          </div>

          <div className="mt-10 lg:hidden">
            <PathPreview title={title} steps={milestones} />
          </div>

          <div className="mt-10 flex flex-col items-start gap-3 border-t-2 border-ink pt-6 sm:flex-row sm:items-center sm:gap-5">
            <button type="button" className={cn(btnDark, "max-sm:w-full")} disabled={!canCreate} onClick={create}>
              Create plot <ArrowRight size={18} />
            </button>
            {!canCreate && <p className="text-sm text-ink/65">Add a chapter name and at least one milestone to continue.</p>}
          </div>
        </div>

        <aside className="hidden lg:sticky lg:top-[100px] lg:block lg:self-start" aria-label="Live preview of your path">
          <PathPreview title={title} steps={milestones} />
        </aside>
      </div>
      {aiOpen && (
        <PlotlineAIMockup
          mode="create"
          startDate={startDate}
          onClose={() => setAiOpen(false)}
          onApply={(proposal) => {
            setTitle(proposal.title);
            setDescription(proposal.description);
            setStartDate(proposal.startDate || startDate);
            setMilestones(proposal.milestones.map((item) => ({
              title: item.title,
              date: item.date || "",
              note: item.note || "",
            })));
            setAiOpen(false);
          }}
        />
      )}
    </main>
  );
}

function MiniPath({ milestones }: { milestones: Milestone[] }) {
  return (
    <div className="flex items-center" aria-hidden="true">
      {milestones.map((milestone, index) => {
        const last = index === milestones.length - 1;
        return (
          <div className={cn("flex items-center", !last && "flex-1")} key={milestone.id}>
            <span
              className={cn(
                "size-4 flex-none rounded-full border-2 border-ink bg-cream",
                milestone.status === "complete" && "bg-orange",
                milestone.status === "current" && "size-5 bg-lime ring-4 ring-lime/40",
              )}
            />
            {!last && <span className={cn("h-[3px] flex-1", milestone.status === "complete" ? "bg-orange" : "bg-ink/15")} />}
          </div>
        );
      })}
    </div>
  );
}

function Plots({
  plots,
  versions,
  onImport,
  onDuplicate,
  onCreateExample,
  onUpdate,
  onRestoreVersion,
}: {
  plots: Plotline[];
  versions: PlotVersion[];
  onImport: (incoming: Plotline[]) => void;
  onDuplicate: (id: string) => void;
  onCreateExample: () => void;
  onUpdate: (plot: Plotline) => void;
  onRestoreVersion: (version: PlotVersion) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupFeedback, setBackupFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"active" | "favorites" | "archived">("active");
  const [sort, setSort] = useState<"recent" | "alphabetical" | "progress">("recent");

  const exportBackup = () => {
    if (plots.length === 0) return;
    const backup = { format: "plotline-backup", version: 1, exportedAt: new Date().toISOString(), plots };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `plotline-backup-${todayISO()}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setBackupFeedback({ kind: "success", text: "Backup downloaded. Keep the file somewhere private and safe." });
  };

  const importBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("This backup is larger than 2 MB.");
      const parsed: unknown = JSON.parse(await file.text());
      const incoming = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" && "plots" in parsed ? (parsed as { plots?: unknown }).plots : null;
      if (!Array.isArray(incoming) || incoming.length === 0 || !incoming.every(isPlot)) throw new Error("This file does not contain a valid Plotline backup.");
      onImport(incoming);
      setBackupFeedback({ kind: "success", text: `${incoming.length} ${incoming.length === 1 ? "plot" : "plots"} restored. Matching plot IDs were updated; other plots were kept.` });
    } catch (error) {
      setBackupFeedback({ kind: "error", text: error instanceof Error ? error.message : "The backup could not be read." });
    } finally {
      input.value = "";
    }
  };

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const viewPlots = plots.filter((plot) => view === "archived" ? plot.archived : view === "favorites" ? !plot.archived && plot.favorite : !plot.archived);
  const matchingPlots = viewPlots.filter((plot) =>
    [plot.title, plot.description || "", ...plot.milestones.flatMap((item) => [item.title, item.note || ""])]
      .some((value) => value.toLocaleLowerCase().includes(normalizedQuery)),
  );
  const filteredPlots = [...matchingPlots].sort((left, right) => {
    if (sort === "alphabetical") return left.title.localeCompare(right.title);
    if (sort === "progress") {
      const leftProgress = left.milestones.length ? left.milestones.filter((item) => item.status === "complete").length / left.milestones.length : 0;
      const rightProgress = right.milestones.length ? right.milestones.filter((item) => item.status === "complete").length / right.milestones.length : 0;
      return rightProgress - leftProgress;
    }
    return plots.indexOf(right) - plots.indexOf(left);
  });
  const activeCount = plots.filter((plot) => !plot.archived).length;
  const favoriteCount = plots.filter((plot) => !plot.archived && plot.favorite).length;
  const archivedCount = plots.filter((plot) => plot.archived).length;

  return (
    <main className={pagePad}>
      <Seo title="Your plots — Plotline" description="Find, continue and organise the chapters you have mapped in Plotline." />
      <div className="flex flex-col items-start gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className={pageH1}>Your plots</h1>
          <p className={cn(leadText, "mt-4")}>{plots.length === 0 ? "Nothing here yet." : `${activeCount} active ${activeCount === 1 ? "plot" : "plots"} saved in this browser.`}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <input ref={fileInputRef} type="file" accept="application/json,.json" className="sr-only" onChange={importBackup} aria-label="Choose a Plotline backup file" />
          <button type="button" className={cn(btn, "min-h-10 px-3 text-sm")} onClick={exportBackup} disabled={plots.length === 0}>Download backup</button>
          <button type="button" className={cn(btn, "min-h-10 px-3 text-sm")} onClick={() => fileInputRef.current?.click()}>Restore backup</button>
          <Link to="/create" className={cn(btnDark, "min-h-10 px-3 text-sm")}><Plus size={18} /> New plot</Link>
        </div>
      </div>
      {backupFeedback && <p role={backupFeedback.kind === "error" ? "alert" : "status"} className={cn("mt-5 border-2 border-ink p-3 text-sm", backupFeedback.kind === "error" ? "bg-pink" : "bg-lime")}>{backupFeedback.text}</p>}

      <details className="mt-7 border-2 border-ink bg-cream">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2"><History size={17} /> Recovery history <span className="text-xs font-normal text-ink/60">({versions.length} saved)</span></span>
          <ChevronDown size={17} />
        </summary>
        <div className="border-t border-line px-4 py-4">
          <p className="max-w-[70ch] text-sm text-ink/70">Plotline keeps up to six recent browser-local snapshots before changes. Restore one to replace the current library. Download a JSON backup for a copy you can keep outside this browser.</p>
          {versions.length ? (
            <ul className="mt-4 divide-y divide-line">
              {versions.map((version) => (
                <li key={version.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm"><strong>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(version.savedAt))}</strong><span className="ml-2 text-ink/60">{version.plots.length} {version.plots.length === 1 ? "plot" : "plots"}</span></span>
                  <button type="button" className={cn(btn, "min-h-9 px-3 text-sm")} onClick={() => { if (window.confirm("Restore this snapshot? Your current library will first be saved as a recovery point.")) onRestoreVersion(version); }}>Restore this version</button>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-ink/60">A recovery point will appear here after your next change.</p>}
        </div>
      </details>

      {plots.length === 0 ? (
        <div className="mt-12 flex flex-col items-start gap-8 border-2 border-dashed border-ink p-8 md:p-12">
          <div className="flex items-center" aria-hidden="true"><span className="size-5 rounded-full border-2 border-dashed border-ink" /><span className="h-0 w-12 border-t-[3px] border-dashed border-ink sm:w-20" /><span className="size-5 rounded-full border-2 border-dashed border-ink" /><span className="h-0 w-12 border-t-[3px] border-dashed border-ink sm:w-20" /><span className="size-5 rounded-full border-2 border-dashed border-ink" /></div>
          <div><h2 className="font-display text-3xl font-bold tracking-[-.03em]">No plots yet</h2><p className="mt-2 max-w-[44ch] text-ink/75">Start from scratch or open an example to see how a path can take shape. You can change every part of it.</p></div>
          <div className="flex flex-wrap gap-3"><Link to="/create" className={btnDark}>Create your first plot <ArrowRight size={18} /></Link><button type="button" className={cn(btn, "bg-lime")} onClick={onCreateExample}>Try an example plot</button></div>
          <p className="max-w-[56ch] text-sm text-ink/60">The example is copied into this browser. It does not connect to an account or upload your information.</p>
        </div>
      ) : (
        <>
          <div className="mt-10 flex flex-col gap-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter plots">
              <button type="button" aria-pressed={view === "active"} onClick={() => setView("active")} className={cn("min-h-10 border-2 border-ink px-4 text-sm font-semibold", view === "active" ? "bg-ink text-cream" : "bg-cream")}>Active <span className="ml-1 opacity-65">{activeCount}</span></button>
              <button type="button" aria-pressed={view === "favorites"} onClick={() => setView("favorites")} className={cn("min-h-10 border-2 border-ink px-4 text-sm font-semibold", view === "favorites" ? "bg-ink text-cream" : "bg-cream")}>Favourites <span className="ml-1 opacity-65">{favoriteCount}</span></button>
              <button type="button" aria-pressed={view === "archived"} onClick={() => setView("archived")} className={cn("min-h-10 border-2 border-ink px-4 text-sm font-semibold", view === "archived" ? "bg-ink text-cream" : "bg-cream")}>Archived <span className="ml-1 opacity-65">{archivedCount}</span></button>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex min-h-12 max-w-[560px] flex-1 items-center gap-3 border-2 border-ink bg-cream px-4 focus-within:shadow-[4px_4px_0_var(--color-ink)]">
                <Search size={19} className="flex-none text-ink/60" aria-hidden="true" /><span className="sr-only">Search plots</span>
                <input className="min-h-10 w-full bg-transparent py-2 outline-none placeholder:text-ink/50" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search plots, milestones and notes" />
                {query && <button type="button" className="grid size-8 flex-none place-items-center" onClick={() => setQuery("")} aria-label="Clear search"><X size={17} /></button>}
              </label>
              <label className="flex items-center gap-3 text-sm font-semibold">Sort by
                <select className={cn(field, "min-h-12 w-auto")} value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
                  <option value="recent">Recently added</option><option value="alphabetical">Name A–Z</option><option value="progress">Progress</option>
                </select>
              </label>
            </div>
          </div>
          <p className="mt-3 text-sm text-ink/60" aria-live="polite">{normalizedQuery ? `${filteredPlots.length} of ${viewPlots.length} plots match “${query.trim()}”.` : `${filteredPlots.length} ${filteredPlots.length === 1 ? "plot" : "plots"} in ${view === "active" ? "your active library" : view === "favorites" ? "your favourites" : "your archive"}.`}</p>
          {filteredPlots.length === 0 ? (
            <div className="mt-8 border-2 border-dashed border-ink p-8">
              <h2 className="font-display text-2xl font-bold">{view === "favorites" ? "No favourites yet" : view === "archived" ? "Your archive is empty" : "No matching plots"}</h2>
              <p className="mt-2 text-ink/70">{view === "favorites" ? "Star the plots you want to keep close." : view === "archived" ? "Archive plots you want to keep without seeing in your active library." : "Try another word or clear your search."}</p>
              {normalizedQuery && <button type="button" className={cn(btn, "mt-5")} onClick={() => setQuery("")}>Clear search</button>}
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {filteredPlots.map((plot) => {
                const complete = plot.milestones.filter((item) => item.status === "complete").length;
                const total = plot.milestones.length;
                const current = plot.milestones.find((item) => item.status === "current");
                const done = total > 0 && complete === total;
                return (
                  <article className="group flex flex-col border-2 border-ink bg-cream transition-shadow duration-200 hover:shadow-[6px_6px_0_var(--color-ink)]" key={plot.id}>
                    <Link to={`/plot/${plot.id}`} className="flex flex-1 flex-col gap-6 p-6">
                      <div className="flex items-center justify-between gap-3">
                        <span className={cn("border-2 border-ink px-2 py-0.5 text-xs font-semibold", plot.archived ? "bg-paper" : done ? "bg-orange text-cream" : current ? "bg-lime" : "bg-paper")}>{plot.archived ? "Archived" : done ? "Complete" : current ? "In progress" : "Not started"}</span>
                        <ArrowUpRight size={18} className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </div>
                      <div><h2 className="font-display text-[length:clamp(26px,2.6vw,34px)] leading-[1.02] font-bold tracking-[-.04em] [overflow-wrap:anywhere]">{plot.title}</h2><p className="mt-2 line-clamp-2 text-ink/70">{plot.description || "A chapter worth giving a shape to."}</p></div>
                      <div className="mt-auto space-y-3"><MiniPath milestones={plot.milestones} /><div className="flex items-baseline justify-between gap-4 text-sm"><span className="min-w-0 truncate font-semibold">{done ? "All milestones done" : current ? `Now: ${current.title}` : "No milestone is current"}</span><span className="flex-none text-ink/65">{complete} of {total}</span></div></div>
                    </Link>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2">
                      <div className="flex items-center gap-1">
                        <button type="button" aria-pressed={!!plot.favorite} aria-label={plot.favorite ? `Remove ${plot.title} from favourites` : `Add ${plot.title} to favourites`} title={plot.favorite ? "Remove favourite" : "Add to favourites"} className={cn("grid size-9 place-items-center", plot.favorite ? "text-orange" : "text-ink/60 hover:text-ink")} onClick={() => onUpdate({ ...plot, favorite: !plot.favorite })}><Star size={17} fill={plot.favorite ? "currentColor" : "none"} /></button>
                        <button type="button" aria-label={plot.archived ? `Restore ${plot.title} to active plots` : `Archive ${plot.title}`} title={plot.archived ? "Restore to active plots" : "Archive plot"} className="grid size-9 place-items-center text-ink/60 hover:text-ink" onClick={() => onUpdate({ ...plot, archived: !plot.archived })}>{plot.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}</button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" className="inline-flex min-h-9 items-center gap-2 px-2 text-sm font-semibold underline-offset-4 hover:underline" onClick={() => onDuplicate(plot.id)}><Copy size={15} /> Duplicate</button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </main>
  );
}

function PlotPage({
  plots,
  onUpdate,
  onDelete,
}: {
  plots: Plotline[];
  onUpdate: (plot: Plotline) => void;
  onDelete: (id: string) => void;
}) {
  const { id } = useParams();
  const navigate = useNavigate();
  const plot = plots.find((item) => item.id === id);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [milestoneEditor, setMilestoneEditor] = useState<{ id?: string; title: string; date: string; note: string } | null>(null);
  const [plotEditor, setPlotEditor] = useState<{ title: string; description: string; startDate: string } | null>(null);

  const progress = useMemo(() => {
    if (!plot?.milestones.length) return 0;
    return Math.round((plot.milestones.filter((item) => item.status === "complete").length / plot.milestones.length) * 100);
  }, [plot]);

  if (!plot) return <Navigate to="/plots" replace />;

  const completeCount = plot.milestones.filter((item) => item.status === "complete").length;
  const current = plot.milestones.find((item) => item.status === "current");

  const advanceMilestone = (milestoneId: string) => {
    const targetIndex = plot.milestones.findIndex((item) => item.id === milestoneId);
    if (targetIndex < 0) return;

    const target = plot.milestones[targetIndex];
    const next = [...plot.milestones];

    if (target.status === "upcoming") {
      next.forEach((item, index) => {
        if (item.status === "current") next[index] = { ...item, status: "upcoming" };
      });
      next[targetIndex] = { ...target, status: "current" };
    } else if (target.status === "current") {
      next[targetIndex] = { ...target, status: "complete" };
      let nextUpcoming = next.findIndex((item, index) => index > targetIndex && item.status === "upcoming");
      if (nextUpcoming < 0) nextUpcoming = next.findIndex((item) => item.status === "upcoming");
      if (nextUpcoming >= 0) next[nextUpcoming] = { ...next[nextUpcoming], status: "current" };
    } else {
      next.forEach((item, index) => {
        if (item.status === "current") next[index] = { ...item, status: "upcoming" };
      });
      next[targetIndex] = { ...target, status: "current" };
    }

    onUpdate({ ...plot, milestones: next });
  };

  const moveMilestone = (milestoneId: string, direction: -1 | 1) => {
    const index = plot.milestones.findIndex((item) => item.id === milestoneId);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= plot.milestones.length) return;

    const next = [...plot.milestones];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    onUpdate({ ...plot, milestones: next });
  };

  const reorderMilestone = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const fromIndex = plot.milestones.findIndex((item) => item.id === fromId);
    const toIndex = plot.milestones.findIndex((item) => item.id === toId);
    if (fromIndex < 0 || toIndex < 0) return;

    const next = [...plot.milestones];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onUpdate({ ...plot, milestones: next });
  };

  const savePlotDetails = () => {
    if (!plotEditor || !plotEditor.title.trim()) return;
    onUpdate({ ...plot, title: plotEditor.title.trim(), description: plotEditor.description.trim(), startDate: plotEditor.startDate });
    setPlotEditor(null);
  };

  const deleteMilestone = () => {
    if (!milestoneEditor?.id || !window.confirm("Delete this milestone?")) return;
    const removed = plot.milestones.find((item) => item.id === milestoneEditor.id);
    const next = plot.milestones.filter((item) => item.id !== milestoneEditor.id);
    if (removed?.status === "current") {
      const nextUpcoming = next.findIndex((item) => item.status === "upcoming");
      if (nextUpcoming >= 0) next[nextUpcoming] = { ...next[nextUpcoming], status: "current" };
    }
    onUpdate({ ...plot, milestones: next });
    setMilestoneEditor(null);
  };

  const saveMilestone = () => {
    if (!milestoneEditor || !milestoneEditor.title.trim()) return;
    const nextMilestones = milestoneEditor.id
      ? plot.milestones.map((item) => item.id === milestoneEditor.id ? { ...item, title: milestoneEditor.title.trim(), date: milestoneEditor.date || undefined, note: milestoneEditor.note.trim() || undefined } : item)
      : [...plot.milestones, { id: crypto.randomUUID(), title: milestoneEditor.title.trim(), date: milestoneEditor.date || undefined, note: milestoneEditor.note.trim() || undefined, status: "upcoming" as const }];
    onUpdate({ ...plot, milestones: nextMilestones });
    setMilestoneEditor(null);
  };

  const deletePlot = () => {
    if (window.confirm(`Delete "${plot.title}"?`)) {
      onDelete(plot.id);
      navigate("/plots");
    }
  };

  return (
    <main>
      <Seo title={`${plot.title} — Plotline`} description={plot.description || "A visual path for a chapter you are moving through."} />

      <section className="border-b-2 border-ink bg-orange">
        <div className="px-section py-10 md:py-[60px]">
          <Link to="/plots" className={backLink}><ArrowLeft size={16} /> All plots</Link>
          <div className="mt-10 grid grid-cols-1 items-end gap-10 md:grid-cols-[minmax(0,1fr)_auto]">
            <div>
              <p className="text-sm font-semibold">Started {formatDate(plot.startDate)}</p>
              <h1 className={cn(heroH1, "mt-3 max-w-[16ch]")}>{plot.title}</h1>
              {plot.description && <p className="mt-6 max-w-[52ch] text-lg">{plot.description}</p>}
            </div>
            <div className="border-2 border-ink bg-lime p-5 shadow-[6px_6px_0_var(--color-ink)] md:min-w-[210px]">
              <div className="font-display text-[64px] leading-none font-extrabold tracking-[-.06em]">{progress}%</div>
              <div className="mt-2 text-sm font-semibold">{completeCount} of {plot.milestones.length} complete</div>
            </div>
          </div>
        </div>
      </section>

      <section className={pagePad} aria-labelledby="path-heading">
        <div className="mx-auto max-w-[1050px]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="path-heading" className="font-display text-[length:clamp(30px,4vw,48px)] leading-none font-extrabold tracking-[-.05em]">The path</h2>
              <p className="mt-2 text-ink/70">Select a milestone to change where you are. Use the arrows to reorder, or drag the handle on a computer.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={cn(btn, "min-h-10 px-3")} onClick={() => setMilestoneEditor({ title: "", date: "", note: "" })}><Plus size={16} /> Add milestone</button>
              <button type="button" className={cn(btn, "min-h-10 px-3")} onClick={() => downloadPlotMarkdown(plot)}><Download size={16} /> Export .md</button>
              <button type="button" className={cn(btn, "min-h-10 px-3")} onClick={() => setPlotEditor({ title: plot.title, description: plot.description || "", startDate: plot.startDate })}><Pencil size={15} /> Edit details</button>
              <button type="button" className={cn(btnDark, "min-h-10 px-3")} onClick={() => setAiOpen(true)}>Rework my path</button>
              <button type="button" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-[#b00020]" onClick={deletePlot}><Trash2 size={15} /> Delete plot</button>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-2 border-ink bg-cream px-5 py-4">
            {current ? (
              <>
                <span className="bg-ink px-2 py-1 text-xs font-semibold text-lime">You are here</span>
                <strong className="font-display text-xl tracking-[-.02em]">{current.title}</strong>
                {current.date && <span className="text-sm text-ink/65">{formatDate(current.date)}</span>}
              </>
            ) : (
              <span className="font-semibold">{progress === 100 ? "Chapter complete. Every milestone is done." : "Nothing is current yet. Select a milestone to set where you are."}</span>
            )}
          </div>

          <div className="mt-6 mb-12 h-3 overflow-hidden bg-ink/10" role="progressbar" aria-label="Chapter progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <span className="block h-full bg-orange transition-[width] duration-[600ms] ease-[cubic-bezier(.2,.8,.2,1)]" style={{ width: `${progress}%` }} />
          </div>

          <ol className="list-none [--marker-top:26px] [--marker:38px] md:[--marker-top:28px] md:[--marker:54px]">
            {plot.milestones.map((milestone, index) => {
              const status = milestone.status;
              return (
                <li
                  className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-3 md:grid-cols-[72px_minmax(0,1fr)] md:gap-x-5"
                  key={milestone.id}
                  onDragOver={(event) => {
                    if (!draggedId) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const fromId = event.dataTransfer.getData("text/plain") || draggedId;
                    if (fromId) reorderMilestone(fromId, milestone.id);
                    setDraggedId(null);
                  }}
                >
                  <div className="relative flex justify-center" aria-hidden="true">
                    <span
                      className={cn(
                        "relative z-[2] mt-[var(--marker-top)] grid size-[var(--marker)] flex-none place-items-center rounded-full border-2 border-ink bg-paper text-ink md:border-[3px] [&>svg]:size-4 md:[&>svg]:size-5",
                        status === "complete" && "bg-orange text-cream",
                        status === "current" && "bg-lime shadow-[0_0_0_7px_rgba(215,248,74,.3)]",
                      )}
                    >
                      {status === "complete" ? <Check size={20} /> : <span className="font-display text-sm font-bold md:text-base">{index + 1}</span>}
                      {status === "current" && <span className="absolute -inset-3 animate-pulse-ring rounded-full border border-blue" />}
                    </span>
                    {index < plot.milestones.length - 1 && (
                      <span
                        className={cn(
                          "absolute top-[calc(var(--marker-top)_+_var(--marker))] bottom-[calc(var(--marker-top)_*_-1)] left-1/2 -ml-0.5 w-1 rounded-full bg-ink/10",
                          status === "complete" && "bg-orange",
                        )}
                      />
                    )}
                  </div>

                  <div
                    className={cn(
                      "relative mb-3 grid grid-cols-1 items-center border border-l-4 border-line border-l-transparent bg-cream/50 transition duration-200 hover:bg-cream/90 md:grid-cols-[minmax(0,1fr)_auto]",
                      status === "complete" && "border-l-orange",
                      status === "current" && "border-2 border-l-[7px] border-ink border-l-lime bg-cream shadow-[6px_6px_0_var(--color-blue)] hover:bg-cream md:shadow-[8px_8px_0_var(--color-blue)]",
                      status === "upcoming" && "opacity-75 focus-within:opacity-100 hover:opacity-100",
                      draggedId === milestone.id && "opacity-40",
                    )}
                  >
                    <button
                      type="button"
                      className="flex min-w-0 flex-col items-start gap-1 px-5 pt-5 pb-3 text-left text-inherit focus-visible:outline-offset-[-3px] md:py-6 md:pr-[22px] md:pl-[26px]"
                      onClick={() => advanceMilestone(milestone.id)}
                      aria-label={`${milestone.title}, ${status}. Activate to change status.`}
                    >
                      <span className="text-xs font-semibold text-ink/60">{statusLabel[status]}</span>
                      <strong
                        className={cn(
                          "mt-1 mb-1 block max-w-[620px] font-display text-[27px] font-bold tracking-[-.045em] [overflow-wrap:anywhere] md:text-[length:clamp(26px,3vw,44px)]",
                          status === "current" && "text-[31px] md:text-[length:clamp(30px,3.5vw,52px)]",
                          "leading-[.95]",
                        )}
                      >
                        {milestone.title}
                      </strong>
                      <span className="text-sm">{formatDate(milestone.date)}</span>
                      {milestone.note && <span className="text-sm text-ink/70">{milestone.note}</span>}
                      {status === "current" && (
                        <span className="mt-3 flex items-center gap-2 text-sm font-semibold">Mark complete <ArrowRight size={15} /></span>
                      )}
                    </button>

                    <div className="flex items-center gap-[5px] px-5 pb-3.5 md:p-0 md:pr-[22px]">
                      <button type="button" className="grid size-[30px] place-items-center border border-line bg-paper text-ink transition hover:border-ink hover:bg-lime" onClick={() => setMilestoneEditor({ id: milestone.id, title: milestone.title, date: milestone.date || "", note: milestone.note || "" })} aria-label={`Edit ${milestone.title}`}><Pencil size={14} /></button>
                      <span
                        className="hidden size-[30px] cursor-grab place-items-center opacity-50 transition-opacity hover:opacity-100 active:cursor-grabbing pointer-fine:grid"
                        draggable
                        aria-hidden="true"
                        title="Drag to reorder"
                        onDragStart={(event) => {
                          const card = event.currentTarget.parentElement?.parentElement;
                          if (card) event.dataTransfer.setDragImage(card, 24, 24);
                          setDraggedId(milestone.id);
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", milestone.id);
                        }}
                        onDragEnd={() => setDraggedId(null)}
                      >
                        <GripVertical size={16} />
                      </span>
                      {([-1, 1] as const).map((direction) => {
                        const disabled = direction === -1 ? index === 0 : index === plot.milestones.length - 1;
                        return (
                          <button
                            key={direction}
                            type="button"
                            className="grid size-[30px] place-items-center border border-line bg-paper text-ink transition duration-[180ms] enabled:hover:-translate-y-0.5 enabled:hover:border-ink enabled:hover:bg-lime disabled:opacity-25"
                            onClick={() => moveMilestone(milestone.id, direction)}
                            disabled={disabled}
                            aria-label={`Move ${milestone.title} ${direction === -1 ? "up" : "down"}`}
                          >
                            {direction === -1 ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="flex flex-col items-start gap-6 border-t-2 border-ink bg-paper px-section py-12 md:flex-row md:items-center md:justify-between md:py-[72px]">
        <p className="flex items-center gap-3 font-semibold"><ArrowDownRight size={28} className="text-blue" /> Progress does not need to be linear.</p>
        <Link to="/create" className={btnDark}>Start another chapter <Plus size={18} /></Link>
      </section>
      {plotEditor && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/65 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPlotEditor(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="plot-dialog-title" className="my-8 w-full max-w-[560px] border-2 border-ink bg-paper p-6 shadow-[8px_8px_0_var(--color-lime)] sm:p-8">
            <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.12em] text-ink/60">Plot details</p><h2 id="plot-dialog-title" className="mt-2 font-display text-3xl font-bold tracking-[-.04em]">Update this chapter.</h2></div><button type="button" className="grid size-10 flex-none place-items-center border-2 border-ink bg-cream" onClick={() => setPlotEditor(null)} aria-label="Close editor"><X size={18} /></button></div>
            <div className="mt-7 space-y-5">
              <label className="block"><span className={labelText}>Chapter name</span><input autoFocus className={field} value={plotEditor.title} onChange={(event) => setPlotEditor({ ...plotEditor, title: event.target.value })} /></label>
              <label className="block"><span className={labelText}>Description <span className="font-normal text-ink/60">(optional)</span></span><textarea rows={3} className={field} value={plotEditor.description} onChange={(event) => setPlotEditor({ ...plotEditor, description: event.target.value })} /></label>
              <label className="block"><span className={labelText}>Starting point</span><input type="date" className={dateInput} value={plotEditor.startDate} onChange={(event) => setPlotEditor({ ...plotEditor, startDate: event.target.value })} /></label>
            </div>
            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" className={cn(btn, "min-h-10")} onClick={() => setPlotEditor(null)}>Cancel</button><button type="button" className={cn(btnDark, "min-h-10")} disabled={!plotEditor.title.trim()} onClick={savePlotDetails}><Check size={16} /> Save changes</button></div>
          </section>
        </div>
      )}
      {milestoneEditor && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/65 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setMilestoneEditor(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="milestone-dialog-title" className="my-8 w-full max-w-[560px] border-2 border-ink bg-paper p-6 shadow-[8px_8px_0_var(--color-lime)] sm:p-8">
            <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.12em] text-ink/60">{milestoneEditor.id ? "Edit milestone" : "New milestone"}</p><h2 id="milestone-dialog-title" className="mt-2 font-display text-3xl font-bold tracking-[-.04em]">{milestoneEditor.id ? "Change this moment." : "Add a moment to the path."}</h2></div><button type="button" className="grid size-10 flex-none place-items-center border-2 border-ink bg-cream" onClick={() => setMilestoneEditor(null)} aria-label="Close editor"><X size={18} /></button></div>
            <div className="mt-7 space-y-5">
              <label className="block"><span className={labelText}>Milestone name</span><input autoFocus className={field} value={milestoneEditor.title} onChange={(event) => setMilestoneEditor({ ...milestoneEditor, title: event.target.value })} placeholder="What needs to happen?" /></label>
              <label className="block"><span className={labelText}>Date <span className="font-normal text-ink/60">(optional)</span></span><input type="date" className={dateInput} value={milestoneEditor.date} onChange={(event) => setMilestoneEditor({ ...milestoneEditor, date: event.target.value })} /></label>
              <label className="block"><span className={labelText}>Note <span className="font-normal text-ink/60">(optional)</span></span><textarea rows={3} className={field} value={milestoneEditor.note} onChange={(event) => setMilestoneEditor({ ...milestoneEditor, note: event.target.value })} placeholder="Add context or a reminder." /></label>
            </div>
            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between"><div>{milestoneEditor.id && <button type="button" className="inline-flex min-h-10 items-center gap-2 px-2 text-sm font-semibold text-[#a00020] underline-offset-4 hover:underline" onClick={deleteMilestone}><Trash2 size={15} /> Delete milestone</button>}</div><div className="flex flex-col-reverse gap-3 sm:flex-row"><button type="button" className={cn(btn, "min-h-10")} onClick={() => setMilestoneEditor(null)}>Cancel</button><button type="button" className={cn(btnDark, "min-h-10")} disabled={!milestoneEditor.title.trim()} onClick={saveMilestone}><Check size={16} /> Save milestone</button></div></div>
          </section>
        </div>
      )}
      {aiOpen && (
        <PlotlineAIMockup
          mode="replan"
          currentPlot={plot}
          onClose={() => setAiOpen(false)}
          onApply={(proposal) => {
            onUpdate({
              ...plot,
              title: proposal.title || plot.title,
              description: proposal.description,
              startDate: proposal.startDate || plot.startDate,
              milestones: proposal.milestones.map((item) => ({
                id: item.id || crypto.randomUUID(),
                title: item.title,
                date: item.date || undefined,
                note: item.note || undefined,
                status: item.status,
              })),
            });
            setAiOpen(false);
          }}
        />
      )}
    </main>
  );
}

function NotFound() {
  return (
    <main className="border-b-2 border-ink bg-orange px-section py-[72px] md:py-[110px]">
      <Seo title="Page not found — Plotline" description="The Plotline page you requested does not exist." />
      <div className="flex items-center" aria-hidden="true">
        <span className="size-7 rounded-full border-2 border-ink bg-ink" />
        <span className="h-[3px] w-14 bg-ink sm:w-24" />
        <span className="size-7 rounded-full border-2 border-ink bg-ink" />
        <span className="h-0 w-14 border-t-[3px] border-dashed border-ink sm:w-24" />
        <span className="size-7 rounded-full border-2 border-dashed border-ink" />
      </div>
      <h1 className={cn(pageH1, "mt-10 max-w-[14ch]")}>This path does not exist.</h1>
      <p className="mt-6 max-w-[46ch] text-lg">Nothing lives at this address. Your plots are still where you left them.</p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link to="/" className={btnDark}><ArrowLeft size={18} /> Back to Plotline</Link>
        <Link to="/plots" className={textLink}>See your plots</Link>
      </div>
    </main>
  );
}

function App() {
  const [plots, setPlots] = useState<Plotline[]>(loadPlots);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState("Saved in this browser");
  const [versions, setVersions] = useState<PlotVersion[]>(loadVersions);
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  const historyRef = useRef<{ undo: Plotline[][]; redo: Plotline[][] }>({ undo: [], redo: [] });

  const refreshHistoryState = () => setHistoryState({ canUndo: historyRef.current.undo.length > 0, canRedo: historyRef.current.redo.length > 0 });

  const writeSnapshot = (next: Plotline[]) => {
    setPlots(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setStorageWarning(null);
      setSaveStatus("Saved in this browser");
    } catch {
      setSaveStatus("Not saved");
      setStorageWarning("Your browser could not save these changes. They remain available in this tab for now. Download a backup before closing it.");
    }
  };

  const persistPlots = (next: Plotline[]) => {
    const savedVersions = saveVersionSnapshot(plots);
    setVersions(savedVersions);
    historyRef.current.undo.push(plots);
    if (historyRef.current.undo.length > 40) historyRef.current.undo.shift();
    historyRef.current.redo = [];
    refreshHistoryState();
    writeSnapshot(next);
  };

  const undo = () => {
    const previous = historyRef.current.undo.pop();
    if (!previous) return;
    historyRef.current.redo.push(plots);
    refreshHistoryState();
    writeSnapshot(previous);
  };

  const redo = () => {
    const next = historyRef.current.redo.pop();
    if (!next) return;
    historyRef.current.undo.push(plots);
    refreshHistoryState();
    writeSnapshot(next);
  };

  useEffect(() => {
    const handleHistoryShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditing = target?.matches("input, textarea, select, [contenteditable='true']");
      if (isEditing || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z") return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", handleHistoryShortcut);
    return () => window.removeEventListener("keydown", handleHistoryShortcut);
  });

  const createPlot = (plot: Plotline) => persistPlots([...plots, plot]);
  const updatePlot = (plot: Plotline) => persistPlots(plots.map((item) => item.id === plot.id ? plot : item));
  const deletePlot = (id: string) => persistPlots(plots.filter((item) => item.id !== id));
  const importPlots = (incoming: Plotline[]) => {
    const merged = new Map<string, Plotline>();
    plots.forEach((plot) => merged.set(plot.id, plot));
    incoming.forEach((plot) => merged.set(plot.id, plot));
    persistPlots(Array.from(merged.values()));
  };

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Header onUndo={undo} onRedo={redo} canUndo={historyState.canUndo} canRedo={historyState.canRedo} saveStatus={saveStatus} />
      {storageWarning && (
        <div role="alert" className="border-b-2 border-ink bg-pink px-bar py-3 text-sm font-semibold">
          {storageWarning}
        </div>
      )}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/create" element={<CreatePlot onCreate={createPlot} />} />
        <Route path="/plots" element={<Plots plots={plots} versions={versions} onUpdate={updatePlot} onRestoreVersion={(version) => persistPlots(version.plots)} onImport={importPlots} onDuplicate={(id) => { const source = plots.find((item) => item.id === id); if (source) persistPlots([...plots, duplicatePlotCopy(source)]); }} onCreateExample={() => { const example = examplePlots[0]; persistPlots([...plots, { ...example, id: `example-${Date.now()}`, title: "Launch my first product", startDate: todayISO(), milestones: example.milestones.map((item, index) => ({ ...item, id: crypto.randomUUID(), date: sampleDate(index * 7) })) }]); }} />} />
        <Route path="/plot/:id" element={<PlotPage plots={plots} onUpdate={updatePlot} onDelete={deletePlot} />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<LegalPage type="privacy" />} />
        <Route path="/terms" element={<LegalPage type="terms" />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Footer />
    </BrowserRouter>
  );
}

export default App;
