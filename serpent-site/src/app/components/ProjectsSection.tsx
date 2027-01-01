"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";

type ProjectCommit = {
  sha: string;
  message: string;
  url: string;
  date: string;
  author: string;
};

type ProjectLink = { label: string; url: string };

type Project = {
  name: string;
  repo: string;
  url: string;
  private?: boolean;
  title?: string;
  kicker?: string;
  tier?: string;
  order?: number;
  metric?: string;
  stack?: string[];
  highlights?: string[];
  links?: ProjectLink[];
  site?: string;
  summary?: string;
  description?: string;
  image?: string;
  still?: string;
  homepage?: string;
  language?: string;
  pushedAt?: string;
  updatedAt?: string;
  commitLog?: ProjectCommit[];
  readme?: string;
};

type ContributionDay = {
  date: string;
  contributionCount: number;
  color: string;
};

type ContributionWeek = {
  firstDay: string;
  contributionDays: ContributionDay[];
};

type ContributionMonth = {
  name: string;
  firstDay: string;
  totalWeeks: number;
};

type ContributionCalendar = {
  totalContributions: number;
  weeks: ContributionWeek[];
  months: ContributionMonth[];
};

type ProjectsData = {
  generatedAt?: string;
  user?: string;
  contributions?: ContributionCalendar | null;
  projects: Project[];
};

type ProjectsSectionProps = {
  data: ProjectsData;
};

type PopOrigin = {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
};

// ── Contribution calendar helpers ─────────────────────────────────────────────

const CONTRIBUTION_CELL_SIZE = 11;
const CONTRIBUTION_CELL_GAP = 4;
const CONTRIBUTION_SPARKLINE_WIDTH = 220;
const CONTRIBUTION_SPARKLINE_HEIGHT = 48;
const CONTRIBUTION_STEP = CONTRIBUTION_CELL_SIZE + CONTRIBUTION_CELL_GAP;
const HEATMAP_GRID_LEFT = 28;
const HEATMAP_GRID_TOP = 22;

const getContributionLevel = (count: number) => {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
};

const getContributionColor = (day: ContributionDay) =>
  `var(--contrib-${getContributionLevel(day.contributionCount)})`;

const getMonthPositions = (months: ContributionMonth[], weeks: ContributionWeek[]) =>
  months
    .map((month) => ({
      name: month.name,
      start: weeks.findIndex((week) =>
        week.contributionDays.some((day) => day.date === month.firstDay),
      ),
    }))
    .filter((month) => month.start >= 0);

const buildSparklinePoints = (values: number[], width: number, height: number) => {
  if (!values.length) return "";
  const maxValue = Math.max(1, ...values);
  return values
    .map((value, index) => {
      const x = (index / Math.max(1, values.length - 1)) * width;
      const y = height - (value / maxValue) * height;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
};

// ── Minimal README renderer ───────────────────────────────────────────────────

const renderInline = (text: string, keyPrefix = "") => {
  const nodes: Array<string | ReactElement> = [];
  // `code`, [label](url), **bold** — images are dropped (relative paths don't resolve here)
  const pattern = /`([^`]+)`|!\[[^\]]*\]\([^)]*\)|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const key = `${keyPrefix}${match.index}`;
    if (match[1] !== undefined) {
      nodes.push(
        <code key={key} className="rounded bg-current/10 px-1 py-0.5 text-[0.85em]">
          {match[1]}
        </code>,
      );
    } else if (match[2] !== undefined) {
      nodes.push(
        <a key={key} href={match[3]} target="_blank" rel="noreferrer" className="underline underline-offset-4">
          {match[2]}
        </a>,
      );
    } else if (match[4] !== undefined) {
      nodes.push(<strong key={key}>{match[4]}</strong>);
    }
    last = pattern.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
};

const splitRow = (line: string) =>
  line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());

const renderMarkdown = (markdown: string) => {
  const lines = markdown.split(/\r?\n/);
  const blocks: ReactElement[] = [];
  let listItems: string[] = [];
  let tableRows: string[][] = [];
  let codeLines: string[] = [];
  let inCode = false;

  const flushList = (key: number) => {
    if (!listItems.length) return;
    blocks.push(
      <ul key={`list-${key}`} className="ml-5 list-disc space-y-1">
        {listItems.map((item, i) => (
          <li key={i}>{renderInline(item, `${key}-${i}-`)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  const flushTable = (key: number) => {
    if (!tableRows.length) return;
    const [head, ...body] = tableRows;
    blocks.push(
      <div key={`table-${key}`} className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-current/20">
              {head.map((cell, i) => (
                <th key={i} className="px-2 py-1.5 font-semibold">{renderInline(cell, `h${i}-`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((row, r) => (
              <tr key={r} className="border-b border-current/10">
                {row.map((cell, i) => (
                  <td key={i} className="px-2 py-1.5 tabular-nums">{renderInline(cell, `${r}-${i}-`)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
    );
    tableRows = [];
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      flushList(index);
      flushTable(index);
      if (inCode) {
        blocks.push(
          <pre key={`code-${index}`} className="overflow-x-auto rounded-lg bg-current/5 p-3 text-xs leading-relaxed">
            <code>{codeLines.join("\n")}</code>
          </pre>,
        );
        codeLines = [];
      }
      inCode = !inCode;
      return;
    }
    if (inCode) {
      codeLines.push(line);
      return;
    }

    if (trimmed.startsWith("|")) {
      flushList(index);
      if (!/^\|?\s*:?-{2,}/.test(trimmed)) tableRows.push(splitRow(trimmed));
      return;
    }
    flushTable(index);

    // Skip raw HTML and image-only lines (badges, banners)
    if (trimmed.startsWith("<") || /^(!\[[^\]]*\]\([^)]*\)\s*)+$/.test(trimmed)) return;

    const heading = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushList(index);
      blocks.push(
        <h5 key={`h-${index}`} className="pt-3 text-sm font-semibold uppercase tracking-[0.16em] opacity-90">
          {renderInline(heading[2], `${index}-`)}
        </h5>,
      );
      return;
    }

    const item = line.match(/^\s*(?:[-*+]|\d+\.)\s+(.*)$/);
    if (item) {
      listItems.push(item[1]);
      return;
    }
    flushList(index);
    if (!trimmed || trimmed === "---") return;
    blocks.push(
      <p key={`p-${index}`} className="leading-relaxed">
        {renderInline(line, `${index}-`)}
      </p>,
    );
  });

  flushList(lines.length);
  flushTable(lines.length);
  return blocks;
};

// ── Small pieces ──────────────────────────────────────────────────────────────

const titleOf = (p: Project) => p.title || p.name;
const plain = (text: string) => text.replaceAll("**", ""); // the bold parts are for /job
const summaryOf = (p: Project) => plain(p.summary || p.description || "");
const yearOf = (p: Project) => (p.pushedAt || p.updatedAt || "").slice(0, 4);

const PANEL_STYLE: CSSProperties = {
  background: "var(--panel-surface)",
  border: "1px solid var(--panel-border)",
};

function ArrowIcon({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 11L11 5M6 5h5v5" />
    </svg>
  );
}

function Kicker({ children }: { children: ReactNode }) {
  return <p className="text-[11px] uppercase tracking-[0.22em] opacity-75">{children}</p>;
}

function Metric({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: "var(--accent-color)" }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: "currentColor" }} />
      {children}
    </span>
  );
}

function Stack({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return <p className="text-[11px] tracking-wide opacity-70">{items.join(" · ")}</p>;
}

function ProjectImage({ project, className = "" }: { project: Project; className?: string }) {
  return (
    <picture className="contents">
      {project.still ? <source srcSet={project.still} media="(prefers-reduced-motion: reduce)" /> : null}
      <img
        src={project.image}
        alt={`${titleOf(project)} preview`}
        loading="lazy"
        decoding="async"
        className={`h-full w-full object-cover object-top ${className}`}
      />
    </picture>
  );
}

type OpenHandler = (project: Project, rect: DOMRect) => void;

const openFrom = (onOpen: OpenHandler, project: Project) => (e: MouseEvent<HTMLElement>) =>
  onOpen(project, e.currentTarget.getBoundingClientRect());

/** A card opens the details modal, or goes straight to the live page when the
 *  project has one (`site` in projects.yml). */
function CardShell({
  project,
  onOpen,
  className,
  children,
}: {
  project: Project;
  onOpen: OpenHandler;
  className: string;
  children: ReactNode;
}) {
  if (project.site) {
    return (
      <a href={project.site} target="_blank" rel="noreferrer" className={className} style={PANEL_STYLE}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={openFrom(onOpen, project)} className={className} style={PANEL_STYLE}>
      {children}
    </button>
  );
}

function LiveBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] uppercase tracking-[0.2em] opacity-75 transition-opacity group-hover:opacity-100">
      Live site <ArrowIcon className="h-3 w-3" />
    </span>
  );
}

/** First featured project: wide, image beside the text on large screens. */
function HeroCard({ project, onOpen }: { project: Project; onOpen: OpenHandler }) {
  return (
    <CardShell
      project={project}
      onOpen={onOpen}
      className="pj-card group grid w-full overflow-hidden rounded-2xl text-left lg:grid-cols-12"
    >
      {/* The text column sets the height on large screens, so fit the image
          inside it over a blurred copy instead of cropping it. */}
      <div className="relative aspect-video overflow-hidden lg:col-span-7 lg:aspect-auto lg:min-h-[340px]">
        <img
          src={project.image}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-2xl"
        />
        <img
          src={project.image}
          alt={`${titleOf(project)} preview`}
          decoding="async"
          className="pj-card-img absolute inset-0 h-full w-full object-contain"
        />
      </div>
      <div className="flex flex-col gap-3 p-6 lg:col-span-5 lg:p-8">
        <Kicker>{project.kicker}</Kicker>
        <h3 className="text-2xl font-semibold tracking-tight lg:text-3xl">{titleOf(project)}</h3>
        <p className="text-pretty text-sm leading-relaxed opacity-80 lg:text-base">{summaryOf(project)}</p>
        {project.highlights?.length ? (
          <ul className="space-y-1.5 text-sm opacity-75">
            {project.highlights.slice(0, 3).map((h) => (
              <li key={h} className="flex gap-2.5">
                <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full" style={{ background: "var(--accent-4)" }} />
                <span>{plain(h)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
          <div className="space-y-1.5">
            {project.metric && <Metric>{project.metric}</Metric>}
            <Stack items={project.stack} />
          </div>
          <span className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.2em] opacity-75 transition-opacity group-hover:opacity-100">
            {project.site ? "Live site" : "Details"} <ArrowIcon className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </CardShell>
  );
}

function FeatureCard({ project, onOpen }: { project: Project; onOpen: OpenHandler }) {
  return (
    <CardShell
      project={project}
      onOpen={onOpen}
      className="pj-card group flex h-full w-full flex-col overflow-hidden rounded-2xl text-left"
    >
      <div className="relative aspect-video overflow-hidden" style={{ borderBottom: "1px solid var(--panel-border)" }}>
        <ProjectImage project={project} className="pj-card-img" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex items-start justify-between gap-3">
          <Kicker>{project.kicker}</Kicker>
          {project.site && <LiveBadge />}
        </div>
        <h3 className="text-xl font-semibold tracking-tight">{titleOf(project)}</h3>
        <p className="text-pretty text-sm leading-relaxed opacity-75">{summaryOf(project)}</p>
        <div className="mt-auto space-y-1.5 pt-3">
          {project.metric && <Metric>{project.metric}</Metric>}
          <Stack items={project.stack} />
        </div>
      </div>
    </CardShell>
  );
}

function TextCard({ project, onOpen }: { project: Project; onOpen: OpenHandler }) {
  return (
    <CardShell
      project={project}
      onOpen={onOpen}
      className="pj-card group flex h-full w-full flex-col gap-1.5 rounded-xl p-4 text-left"
    >
      <div className="flex items-start justify-between gap-3">
        <Kicker>{project.kicker}</Kicker>
        <ArrowIcon className="h-3.5 w-3.5 shrink-0 opacity-30 transition-opacity group-hover:opacity-80" />
      </div>
      <h4 className="text-base font-semibold tracking-tight">{titleOf(project)}</h4>
      <p className="text-pretty text-sm leading-snug opacity-70">{summaryOf(project)}</p>
      <div className="mt-auto pt-2">
        <Stack items={project.stack} />
      </div>
    </CardShell>
  );
}

// ── Main section ──────────────────────────────────────────────────────────────

const CLOSE_MS = 160;
const byOrder = (a: Project, b: Project) => (a.order ?? 999) - (b.order ?? 999);

export default function ProjectsSection({ data }: ProjectsSectionProps) {
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [projectOrigin, setProjectOrigin] = useState<PopOrigin | null>(null);
  const [contribModalOpen, setContribModalOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  // Scroll-reveal: replay the entrance animation every time the section comes
  // into view. Content stays mounted; only a data attribute toggles, driving
  // CSS animations in globals.css.
  const sectionRef = useRef<HTMLElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setRevealed(true);
      return;
    }
    // The section is taller than the viewport, so gate on how much of the
    // viewport the visible slice covers rather than on intersectionRatio.
    const thresholds = Array.from({ length: 41 }, (_, i) => i / 100);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const rootHeight = entry.rootBounds?.height ?? window.innerHeight;
          const coverage = rootHeight > 0 ? entry.intersectionRect.height / rootHeight : 0;
          if (entry.isIntersecting && coverage >= 0.45) {
            setRevealed(true);
          } else if (!entry.isIntersecting || coverage <= 0.08) {
            setRevealed(false);
          }
        }
      },
      { threshold: thresholds },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const projectPanelRef = useRef<HTMLDivElement>(null);
  const projectBackdropRef = useRef<HTMLDivElement>(null);

  const closeProject = () => {
    const panel = projectPanelRef.current;
    const backdrop = projectBackdropRef.current;
    const o = projectOrigin ?? { tx: 0, ty: 0, sx: 0.9, sy: 0.9 };
    if (backdrop) backdrop.style.pointerEvents = "none";
    panel?.animate(
      [
        { transform: "translate(0,0) scale(1,1)", opacity: 1, borderRadius: "24px" },
        { transform: `translate(${o.tx}px,${o.ty}px) scale(${o.sx},${o.sy})`, opacity: 0, borderRadius: "16px" },
      ],
      { duration: CLOSE_MS, easing: "cubic-bezier(0.4,0,1,1)", fill: "forwards" },
    );
    backdrop?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLOSE_MS, easing: "ease-in", fill: "forwards" });
    setTimeout(() => setActiveProject(null), CLOSE_MS);
  };

  const openProject: OpenHandler = (project, rect) => {
    const modalW = Math.min(window.innerWidth - 48, 960);
    const modalH = window.innerHeight * 0.9;
    setProjectOrigin({
      tx: rect.left + rect.width / 2 - window.innerWidth / 2,
      ty: rect.top + rect.height / 2 - window.innerHeight / 2,
      sx: rect.width / modalW,
      sy: rect.height / modalH,
    });
    setActiveProject(project);
  };

  useEffect(() => {
    if (!activeProject && !contribModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (activeProject) closeProject();
      else setContribModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject, contribModalOpen]);

  useEffect(() => {
    const active = Boolean(activeProject);
    window.dispatchEvent(new CustomEvent("effects-pause", { detail: { source: "modal", active } }));
    return () => {
      window.dispatchEvent(new CustomEvent("effects-pause", { detail: { source: "modal", active: false } }));
    };
  }, [activeProject]);

  const contributions = data.contributions ?? null;
  const contributionWeeks = contributions?.weeks ?? [];
  const contributionMonths = contributions ? getMonthPositions(contributions.months, contributions.weeks) : [];
  const contributionTotal = contributions?.totalContributions ?? 0;
  const contributionSparkline = buildSparklinePoints(
    contributionWeeks.map((week) => week.contributionDays.reduce((t, d) => t + d.contributionCount, 0)),
    CONTRIBUTION_SPARKLINE_WIDTH,
    CONTRIBUTION_SPARKLINE_HEIGHT,
  );
  const heatmapWidth = HEATMAP_GRID_LEFT + contributionWeeks.length * CONTRIBUTION_STEP - CONTRIBUTION_CELL_GAP;
  const heatmapHeight = HEATMAP_GRID_TOP + 7 * CONTRIBUTION_STEP - CONTRIBUTION_CELL_GAP;

  const { featured, selected, archive } = useMemo(() => {
    const visible = data.projects.filter((p) => !p.private);
    return {
      featured: visible.filter((p) => p.tier === "featured" && p.image).sort(byOrder),
      selected: visible.filter((p) => p.tier === "selected").sort(byOrder),
      archive: visible
        .filter((p) => p.tier !== "featured" && p.tier !== "selected")
        .sort((a, b) => (b.pushedAt ?? "").localeCompare(a.pushedAt ?? "")),
    };
  }, [data]);

  const recentActivity = useMemo(
    () =>
      data.projects
        .filter((p) => !p.private)
        .flatMap((p) => (p.commitLog ?? []).map((c) => ({ ...c, projectName: titleOf(p) })))
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 20),
    [data],
  );

  const projectPopStyle = useMemo(() => {
    if (!projectOrigin) return undefined;
    return {
      ["--flip-tx" as const]: `${projectOrigin.tx}px`,
      ["--flip-ty" as const]: `${projectOrigin.ty}px`,
      ["--flip-sx" as const]: `${projectOrigin.sx}`,
      ["--flip-sy" as const]: `${projectOrigin.sy}`,
    } as CSSProperties;
  }, [projectOrigin]);

  const readmeBlocks = useMemo(
    () => (activeProject?.readme ? renderMarkdown(activeProject.readme) : []),
    [activeProject],
  );

  const [hero, ...restFeatured] = featured;
  let revealIndex = 0;
  const reveal = () => ({ animationDelay: `${Math.min(revealIndex++, 10) * 110}ms` });

  return (
    <section ref={sectionRef} data-revealed={revealed ? "true" : "false"} className="space-y-8 pb-16 sm:pb-20 md:pb-24">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pj-reveal-header">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">Projects</h2>
          <p className="text-base opacity-80">Research systems, tools, and things I built to scratch an itch.</p>
        </div>
        {contributions ? (
          <button
            type="button"
            onClick={() => setContribModalOpen(true)}
            className="group flex items-center gap-3 rounded-xl px-4 py-2.5 opacity-90 transition-opacity hover:opacity-100"
            style={PANEL_STYLE}
          >
            <div className="text-right">
              <p className="text-sm font-semibold tabular-nums">{contributionTotal.toLocaleString()}</p>
              <p className="whitespace-nowrap text-[10px] uppercase tracking-[0.22em] opacity-70">contributions this year</p>
            </div>
            <svg
              aria-hidden="true"
              viewBox={`0 0 ${CONTRIBUTION_SPARKLINE_WIDTH} ${CONTRIBUTION_SPARKLINE_HEIGHT}`}
              className="h-6 w-24"
              preserveAspectRatio="none"
            >
              <polyline
                fill="none"
                stroke="var(--contrib-4)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                points={contributionSparkline}
              />
            </svg>
          </button>
        ) : null}
      </div>

      {/* Featured: hero + image grid */}
      {hero && (
        <div className="space-y-5">
          <div className="pj-reveal-card" style={reveal()}>
            <HeroCard project={hero} onOpen={openProject} />
          </div>
          {restFeatured.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2">
              {restFeatured.map((project) => (
                <div key={project.repo} className="pj-reveal-card" style={reveal()}>
                  <FeatureCard project={project} onOpen={openProject} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Selected: text cards */}
      {selected.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-xs uppercase tracking-[0.32em] opacity-75 pj-reveal-header">More projects</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {selected.map((project) => (
              <div key={project.repo} className="pj-reveal-card" style={reveal()}>
                <TextCard project={project} onOpen={openProject} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Archive: everything else, collapsed */}
      {archive.length > 0 && (
        <div className="pj-reveal-header">
          <button
            type="button"
            onClick={() => setArchiveOpen((v) => !v)}
            aria-expanded={archiveOpen}
            className="flex w-full items-center gap-3 py-2 text-left text-xs uppercase tracking-[0.32em] opacity-75 transition-opacity hover:opacity-100"
          >
            <span>All repositories</span>
            <span className="opacity-60">{archive.length}</span>
            <span className="h-px flex-1" style={{ background: "var(--panel-border)" }} />
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"
              className={`h-3.5 w-3.5 transition-transform ${archiveOpen ? "rotate-180" : ""}`}>
              <path d="M4 6l4 4 4-4" />
            </svg>
          </button>
          {archiveOpen && (
            <ul className="exp-detail-enter mt-2 rounded-xl px-4" style={PANEL_STYLE}>
              {archive.map((project, i) => (
                <li
                  key={project.repo}
                  style={i < archive.length - 1 ? { borderBottom: "1px solid var(--panel-border)" } : undefined}
                >
                  <a
                    href={project.site || project.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-2.5 text-sm sm:grid-cols-[12rem_minmax(0,1fr)_7rem_3rem]"
                  >
                    <span className="truncate font-medium opacity-90 group-hover:underline group-hover:underline-offset-4">
                      {titleOf(project)}
                    </span>
                    <span className="hidden truncate opacity-75 sm:block">{summaryOf(project)}</span>
                    <span className="hidden truncate text-xs opacity-65 sm:block">{project.language}</span>
                    <span className="text-right text-xs tabular-nums opacity-65">{yearOf(project)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Project detail modal */}
      {activeProject ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 sm:px-6"
          role="dialog"
          aria-modal="true"
          aria-label={titleOf(activeProject)}
          data-modal-root="true"
          onWheel={(event) => event.stopPropagation()}
          onTouchMove={(event) => event.stopPropagation()}
        >
          <div
            ref={projectBackdropRef}
            className="absolute inset-0 folder-fade"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.6)" }}
            onClick={closeProject}
            aria-hidden="true"
          />
          <div
            ref={projectPanelRef}
            className="relative flex max-h-[90vh] w-full max-w-[960px] flex-col overflow-hidden rounded-3xl border folder-pop"
            style={{
              backgroundColor: "var(--panel-surface, rgba(16, 17, 19, 0.98))",
              borderColor: "var(--panel-border-strong, rgba(255, 255, 255, 0.3))",
              backdropFilter: "blur(18px)",
              WebkitBackdropFilter: "blur(18px)",
              ...projectPopStyle,
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-5" style={{ borderBottom: "1px solid var(--panel-border)" }}>
              <div className="space-y-1">
                {activeProject.kicker && <Kicker>{activeProject.kicker}</Kicker>}
                <h3 className="text-2xl font-semibold tracking-tight">{titleOf(activeProject)}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  activeProject.site
                    ? { label: "Live site", url: activeProject.site }
                    : { label: "GitHub", url: activeProject.url },
                  ...(activeProject.links ?? []),
                ].map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="tag inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs uppercase tracking-[0.2em] opacity-90 transition hover:opacity-100"
                  >
                    {link.label} <ArrowIcon className="h-3 w-3" />
                  </a>
                ))}
                <button
                  type="button"
                  className="tag rounded-full px-3 py-1 text-xs uppercase tracking-[0.2em] opacity-90 transition hover:opacity-100"
                  onClick={closeProject}
                >
                  Close
                </button>
              </div>
            </div>
            <div
              className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-6 py-6"
              onWheel={(event) => event.stopPropagation()}
              onTouchMove={(event) => event.stopPropagation()}
            >
              {activeProject.image ? (
                <div className="overflow-hidden rounded-xl" style={{ border: "1px solid var(--panel-border)" }}>
                  <ProjectImage project={activeProject} className="aspect-video" />
                </div>
              ) : null}

              <div className="space-y-3">
                <p className="text-base leading-relaxed opacity-90">{summaryOf(activeProject)}</p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  {activeProject.metric && <Metric>{activeProject.metric}</Metric>}
                  <Stack items={activeProject.stack} />
                  {activeProject.pushedAt && (
                    <span className="text-[11px] tracking-wide opacity-60">Last updated {activeProject.pushedAt}</span>
                  )}
                </div>
              </div>

              {activeProject.highlights?.length ? (
                <ul className="space-y-2 text-sm opacity-85">
                  {activeProject.highlights.map((h) => (
                    <li key={h} className="flex gap-2.5">
                      <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full" style={{ background: "var(--accent-4)" }} />
                      <span>{plain(h)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {readmeBlocks.length ? (
                <div className="rounded-2xl p-5" style={{ border: "1px solid var(--panel-border)" }}>
                  <p className="text-xs uppercase tracking-[0.26em] opacity-70">README</p>
                  <div className="mt-3 space-y-3 text-sm opacity-85">{readmeBlocks}</div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Contribution heatmap modal */}
      {contribModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-6 py-10"
          role="dialog"
          aria-modal="true"
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          <div
            className="absolute inset-0 folder-fade"
            style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
            onClick={() => setContribModalOpen(false)}
            aria-hidden="true"
          />
          <div
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border folder-pop"
            style={{
              backgroundColor: "var(--panel-surface, rgba(16,17,19,0.98))",
              borderColor: "var(--panel-border-strong, rgba(255,255,255,0.3))",
              backdropFilter: "blur(18px)",
              WebkitBackdropFilter: "blur(18px)",
            }}
          >
            <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid var(--panel-border)" }}>
              <div>
                <p className="text-xs uppercase tracking-[0.28em] opacity-70">{data.user ?? "cmbenello"}</p>
                <h3 className="text-2xl font-semibold">Activity</h3>
              </div>
              <button
                type="button"
                className="tag rounded-full px-3 py-1 text-xs uppercase tracking-[0.28em] opacity-90 transition hover:opacity-100"
                onClick={() => setContribModalOpen(false)}
              >
                Close
              </button>
            </div>
            <div
              className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-6 py-6"
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
            >
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-semibold tabular-nums">{contributionTotal.toLocaleString()}</span>
                <span className="text-sm opacity-70">contributions this year</span>
              </div>

              {contributionWeeks.length > 0 && (
                <div className="rounded-xl border border-current/10 p-4" style={{ background: "rgba(0,0,0,0.15)" }}>
                  <svg
                    viewBox={`0 0 ${heatmapWidth} ${heatmapHeight}`}
                    style={{ width: "100%", height: "auto", display: "block" }}
                    preserveAspectRatio="xMinYMin meet"
                  >
                    {contributionMonths.map((month) => (
                      <text
                        key={month.name + month.start}
                        x={HEATMAP_GRID_LEFT + month.start * CONTRIBUTION_STEP}
                        y={14}
                        fontSize={9}
                        fill="currentColor"
                        fillOpacity={0.55}
                      >
                        {month.name}
                      </text>
                    ))}
                    {[{ label: "Mon", idx: 1 }, { label: "Wed", idx: 3 }, { label: "Fri", idx: 5 }].map(({ label, idx }) => (
                      <text
                        key={label}
                        x={HEATMAP_GRID_LEFT - 4}
                        y={HEATMAP_GRID_TOP + idx * CONTRIBUTION_STEP + CONTRIBUTION_CELL_SIZE - 1}
                        fontSize={9}
                        textAnchor="end"
                        fill="currentColor"
                        fillOpacity={0.45}
                      >
                        {label}
                      </text>
                    ))}
                    {contributionWeeks.flatMap((week, wIdx) =>
                      week.contributionDays.map((day, dIdx) => (
                        <rect
                          key={day.date}
                          x={HEATMAP_GRID_LEFT + wIdx * CONTRIBUTION_STEP}
                          y={HEATMAP_GRID_TOP + dIdx * CONTRIBUTION_STEP}
                          width={CONTRIBUTION_CELL_SIZE}
                          height={CONTRIBUTION_CELL_SIZE}
                          rx={2}
                          fill={getContributionColor(day)}
                        >
                          <title>
                            {day.date}: {day.contributionCount} contribution{day.contributionCount !== 1 ? "s" : ""}
                          </title>
                        </rect>
                      )),
                    )}
                  </svg>
                  <div className="mt-3 flex items-center justify-end gap-1.5">
                    <span className="mr-1 text-[9px] uppercase tracking-wider opacity-45">Less</span>
                    {[0, 1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        style={{ width: 10, height: 10, borderRadius: 2, background: `var(--contrib-${level})` }}
                      />
                    ))}
                    <span className="ml-1 text-[9px] uppercase tracking-wider opacity-45">More</span>
                  </div>
                </div>
              )}

              {recentActivity.length > 0 && (
                <div>
                  <p className="mb-3 text-xs uppercase tracking-[0.28em] opacity-75">Recent Activity</p>
                  <ul className="space-y-2.5">
                    {recentActivity.map((commit, i) => (
                      <li
                        key={`${commit.sha}-${i}`}
                        className="grid gap-x-3 text-xs"
                        style={{ gridTemplateColumns: "5rem auto 1fr 3rem" }}
                      >
                        <span className="self-start pt-px tabular-nums opacity-55">{commit.date}</span>
                        <span className="self-start truncate pt-px opacity-70">{commit.projectName}</span>
                        <a
                          href={commit.url}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate underline underline-offset-2 opacity-80 hover:opacity-100"
                        >
                          {commit.message}
                        </a>
                        <span className="self-start pt-px text-right font-mono opacity-45">{commit.sha}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
