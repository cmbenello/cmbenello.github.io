import type { Metadata } from "next";
import type { ReactNode } from "react";
import projectsData from "../../content/projects-data.json";
import { ABOUT_PARAGRAPHS, EDUCATION, EXPERIENCE, PUBLICATIONS } from "../data/page-data";

/*
  The simple version of the site: one static page for someone skimming. It
  borrows the main site's light-mode look (parchment, crimson, the thin frame,
  the tarot sun, the clouds and mountains) without any of the animation code.

  The copy comes from page-data.ts and projects.yml, so editing those updates
  both versions. Only the constants below are specific to this page. The artwork
  in public/job is the main site's, tinted by scripts/make_job_art.py (kept
  out of git, like the other art scripts).
*/

export const metadata: Metadata = {
  title: "Charles Benello",
  description:
    "Software engineer and database systems researcher. MS student at the University of Chicago, graduating December 2027.",
};

const LINKS = [
  { label: "Resume", href: "/Charles_Benello_Resume.pdf" },
  { label: "Email", href: "mailto:cmbenello@uchicago.edu" },
  { label: "GitHub", href: "https://github.com/cmbenello" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/charles-benello/" },
  { label: "Google Scholar", href: "https://scholar.google.com/citations?user=c3svP-4AAAAJ" },
];

// Same lists as the resume.
const SKILLS = [
  { label: "Languages", items: ["Python", "C++", "Rust", "Go", "SQL", "CUDA", "TypeScript"] },
  {
    label: "Frameworks and tools",
    items: [
      "NumPy/Pandas",
      "PyTorch",
      "SciPy",
      "scikit-learn",
      "Polars",
      "Arrow/Parquet",
      "Git",
      "Docker",
      "CMake",
      "Linux",
      "PostgreSQL",
      "DuckDB",
      "SLURM",
    ],
  },
];

// Roles that only the full version shows.
const OMITTED_ROLES = ["Lead Residential Assistant", "Business Analyst"];

// The projects on the resume, in the same order.
const RESUME_PROJECTS = ["cmbenello/gpu-research", "cmbenello/covtsp"];

type Project = {
  repo: string;
  name: string;
  url: string;
  private?: boolean;
  title?: string;
  kicker?: string;
  metric?: string;
  site?: string;
  summary?: string;
};

const roles = EXPERIENCE.filter((role) => !OMITTED_ROLES.includes(role.title));

const isPublished = (venue: string) => venue !== "Under review";
const publications = [
  ...PUBLICATIONS.filter((pub) => isPublished(pub.venue)),
  ...PUBLICATIONS.filter((pub) => !isPublished(pub.venue)),
];

const projects = (projectsData.projects as Project[])
  .filter((p) => RESUME_PROJECTS.includes(p.repo) && !p.private)
  .sort((a, b) => RESUME_PROJECTS.indexOf(a.repo) - RESUME_PROJECTS.indexOf(b.repo));

const degrees = EDUCATION.filter((item) => item.degree);

// Colours are the main site's light mode (PageShell.tsx). globals.css locks page
// scrolling and follows dark mode for the full-screen site, so undo both here.
const PAGE_CSS = `
  :root { --paper: #f6e7c6; --panel: #fbf2df; --ink: #2f2b26; --crimson: #c02a32; }
  html, body { height: auto; overflow: visible; }
  body { background: var(--paper); color: var(--ink); color-scheme: light; }
  a:focus-visible { outline: 2px solid var(--crimson); outline-offset: 3px; }
  .cloud { position: absolute; }
  @media (prefers-reduced-motion: no-preference) {
    .cloud { animation: drift 18s ease-in-out infinite alternate; }
    .cloud:nth-child(even) { animation-duration: 24s; animation-direction: alternate-reverse; }
  }
  @keyframes drift { from { transform: translateX(-3%); } to { transform: translateX(5%); } }
`;

// Everything but email opens a new tab, like the links on the full version.
const linkTarget = (href: string) =>
  href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noopener noreferrer" };

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      {...linkTarget(href)}
      className="underline decoration-(--crimson)/55 decoration-1 underline-offset-4 hover:decoration-(--crimson)"
    >
      {children}
    </a>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-11">
      <h2 className="mb-5 flex items-center gap-4 text-[13px] font-semibold uppercase tracking-[0.3em] text-(--crimson)">
        {title}
        <span aria-hidden="true" className="h-px flex-1 bg-(--crimson)/35" />
      </h2>
      {children}
    </section>
  );
}

function Dot() {
  return <span aria-hidden="true" className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-(--crimson)" />;
}

// The sun with clouds drifting past it. Sizes are percentages, so it scales with its box.
function Sky({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none relative print:hidden ${className}`}>
      <img src="/tarot/sun-icon-light.png" alt="" className="absolute left-[14%] top-0 w-[72%]" />
      <img src="/job/cloud-b.webp" alt="" className="cloud left-[56%] top-[56%] w-[60%]" />
      <img src="/job/cloud-a.webp" alt="" className="cloud left-[-10%] top-[62%] w-[72%]" />
    </div>
  );
}

// A few faint clouds beside the text, only where the side margins are wide enough to hold them.
function MarginClouds() {
  return (
    <div aria-hidden="true" className="pointer-events-none hidden min-[1400px]:block print:hidden">
      <img src="/job/cloud-c.webp" alt="" className="cloud left-[3%] top-[300px] w-[200px] opacity-55" />
      <img src="/job/cloud-a.webp" alt="" className="cloud right-[3%] top-[860px] w-[190px] opacity-45" />
      <img src="/job/cloud-b.webp" alt="" className="cloud left-[2.5%] top-[1340px] w-[190px] opacity-45" />
      <img src="/job/cloud-c.webp" alt="" className="cloud right-[2.5%] top-[1880px] w-[200px] opacity-45" />
    </div>
  );
}

export default function Job() {
  return (
    <main className="p-3 text-base leading-normal sm:p-5 lg:p-8">
      <style>{PAGE_CSS}</style>
      <div className="relative overflow-hidden border border-[rgba(192,24,33,0.55)]">
        <MarginClouds />
        <div className="mx-auto max-w-[840px] px-5 pt-6 sm:px-8 sm:pt-12">
          <header className="grid grid-cols-[1fr_auto] md:grid-cols-[minmax(0,1fr)_250px] md:grid-rows-[auto_1fr] md:gap-x-10">
            <Sky className="aspect-[10/9] w-28 md:col-start-2 md:row-start-2 md:w-[92%] md:self-center lg:w-[108%] xl:w-[124%]" />
            {/* A full page load, not <Link>: the two versions style <html> and <body> differently. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="self-start justify-self-end rounded-lg border border-(--ink)/35 px-4 py-2 text-sm transition-colors duration-150 hover:bg-(--panel) md:col-start-2 md:row-start-1 print:hidden"
            >
              Full version →
            </a>
            <div className="col-span-2 mt-5 md:col-span-1 md:col-start-1 md:row-span-2 md:row-start-1 md:mt-0">
              <p className="flex flex-wrap gap-x-2 text-xs font-semibold uppercase tracking-[0.25em] text-(--crimson) sm:flex-nowrap sm:whitespace-nowrap">
                <span>Software engineer</span>
                <span className="hidden sm:inline">·</span>
                <span>Systems researcher</span>
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Charles Benello</h1>
              <p className="mt-2 text-pretty text-(--ink)/80">
                MS student in Financial Mathematics at the University of Chicago, graduating December 2027
              </p>
              <div className="mt-5 space-y-3 text-pretty leading-relaxed">
                {ABOUT_PARAGRAPHS.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </div>
          </header>

          <ul className="mt-6 flex flex-wrap gap-2.5">
            {LINKS.map((link, i) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  {...linkTarget(link.href)}
                  className={`inline-block rounded-lg border px-4 py-2 text-sm transition-colors duration-150 ${
                    i === 0
                      ? "border-(--crimson) bg-(--crimson) font-semibold text-(--paper) hover:bg-[#a3222a]"
                      : "border-(--ink)/35 hover:bg-(--panel)"
                  }`}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          <Section title="Experience">
            <ul className="space-y-5">
              {roles.map((role) => {
                // An incoming role has nothing to report yet, so its heading is enough.
                const incoming = role.title.includes("(Incoming)");
                // The description says what the job was; the first highlight is its best result.
                const result: string | undefined = role.highlights[0];
                return (
                  <li key={`${role.company}-${role.dates}`} className="grid grid-cols-[40px_1fr] gap-x-4">
                    <img src={role.logo} alt="" className="h-10 w-10 rounded-md object-contain" />
                    <div className={incoming ? "self-center" : ""}>
                      <div className="sm:flex sm:items-baseline sm:justify-between sm:gap-6">
                        <h3>
                          <strong>{role.company}</strong>, {role.title}
                        </h3>
                        <p className="shrink-0 text-sm text-(--ink)/75">{role.dates}</p>
                      </div>
                      {incoming ? null : (
                        <p className="mt-0.5 text-pretty text-[15px] text-(--ink)/80">{role.description}</p>
                      )}
                      {result ? (
                        <p className="mt-1 flex gap-2.5 text-pretty text-[15px]">
                          <Dot />
                          {result}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section title="Publications">
            <ul className="space-y-4 border-l-2 border-(--crimson)/35 pl-5">
              {publications.map((pub) => (
                <li key={pub.title}>
                  <div className="sm:flex sm:items-baseline sm:justify-between sm:gap-6">
                    <h3 className="font-semibold">
                      {pub.link ? <TextLink href={pub.link}>{pub.title}</TextLink> : pub.title}
                    </h3>
                    <p
                      className={`shrink-0 text-sm ${
                        isPublished(pub.venue) ? "font-semibold text-(--crimson)" : "text-(--ink)/75"
                      }`}
                    >
                      {pub.venue}
                    </p>
                  </div>
                  <p className="mt-0.5 text-[15px] text-(--ink)/80">
                    {pub.authors.map((author, i) => (
                      <span key={author}>
                        {i > 0 ? ", " : ""}
                        {author.startsWith("Charles Benello") ? (
                          <strong className="text-(--ink)">{author}</strong>
                        ) : (
                          author
                        )}
                      </span>
                    ))}{" "}
                    {pub.note ? <span className="whitespace-nowrap">({pub.note})</span> : null}
                  </p>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Projects">
            <ul className="grid gap-4 sm:grid-cols-2">
              {projects.map((project) => (
                <li key={project.repo} className="rounded-2xl border border-(--ink)/25 bg-(--panel) p-5">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-(--ink)/75">{project.kicker}</p>
                  <h3 className="mt-1.5 text-xl font-semibold tracking-tight">
                    <TextLink href={project.site ?? project.url}>{project.title ?? project.name}</TextLink>
                  </h3>
                  <p className="mt-2 text-sm font-semibold text-(--crimson)">{project.metric}</p>
                  <p className="mt-2 text-pretty text-[15px] text-(--ink)/80">{project.summary}</p>
                </li>
              ))}
            </ul>
          </Section>

          <div className="grid md:grid-cols-2 md:gap-x-10">
            <Section title="Education">
              <ul className="space-y-4 border-l-2 border-(--crimson)/35 pl-5">
                {degrees.map((item) => (
                  <li key={item.dates}>
                    <h3 className="font-semibold">{item.school}</h3>
                    <p className="text-pretty text-[15px] text-(--ink)/80">
                      {item.degree} in {item.field}
                    </p>
                    <p className="text-sm text-(--ink)/75">{item.dates.replace(" - ", " – ")}</p>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Skills">
              {SKILLS.map((group) => (
                <div key={group.label} className="mb-4">
                  <h3 className="mb-2 text-[15px] font-semibold">{group.label}</h3>
                  <ul className="flex flex-wrap gap-1.5">
                    {group.items.map((item) => (
                      <li key={item} className="rounded-full border border-(--ink)/25 px-2.5 py-0.5 text-[13px]">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </Section>
          </div>
        </div>

        <img
          src="/job/mountains.webp"
          alt=""
          loading="lazy"
          className="pointer-events-none mt-10 block h-40 w-full object-cover object-top sm:h-64 lg:h-80 print:hidden"
        />
      </div>
    </main>
  );
}
