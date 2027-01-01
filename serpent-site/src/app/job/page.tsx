import type { Metadata } from "next";
import { Source_Serif_4 } from "next/font/google";
import { Fragment, type ReactNode } from "react";
import projectsData from "../../content/projects-data.json";
import { ABOUT_PARAGRAPHS, EDUCATION, EXPERIENCE, PUBLICATIONS } from "../data/page-data";
import { MazeFigure, PuzzleFigure, RouteFigure, SortFigure } from "./figures";
import { PracticeFigure } from "./practice";

/*
  The simple version of the site, for someone skimming: one white page laid out
  like a CS PhD student's homepage. Charles wants no artwork here (a parchment
  version with the main site's sun and clouds was dropped).

  The copy comes from page-data.ts, so editing it updates both versions. Only the
  constants below, and each role's `details` in page-data.ts, are specific to this
  page. That includes what it says about the projects: the full version has its
  own text for them in projects.yml.
*/

export const metadata: Metadata = {
  title: "Charles Benello",
  description:
    "Software engineer and database systems researcher. MS student at the University of Chicago, graduating December 2027.",
};

const serif = Source_Serif_4({ subsets: ["latin"], style: ["normal", "italic"] });

const LINKS = [
  { label: "Resume", href: "/Charles_Benello_Resume.pdf" },
  { label: "Google Scholar", href: "https://scholar.google.com/citations?user=c3svP-4AAAAJ" },
  { label: "GitHub", href: "https://github.com/cmbenello" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/charles-benello/" },
];

const SECTIONS = ["Experience", "Publications", "Projects", "Education"] as const;

// How much of its frame each logo spans. The others are solid squares that fill it.
const LOGO_WIDTH: Record<string, string> = {
  "/logos/paypal.png": "88%",
  "/logos/bofa.png": "70%",
};
const SCHOOL_LOGOS: Record<string, string> = {
  "University of Chicago": "/logos/uchicago-shield.png",
};

// Names in the shared About text that become links here.
const BIO_LINKS: Record<string, string> = {
  "Prof. Aaron Elmore": "https://cs.uchicago.edu/people/aaron-elmore/",
  "Prof. Anastasia Ailamaki": "https://people.epfl.ch/anastasia.ailamaki",
  "DIAS Lab": "https://www.epfl.ch/labs/dias/",
};
const BIO_NAMES = new RegExp(`(${Object.keys(BIO_LINKS).join("|")})`);

// Roles that only the full version shows.
const OMITTED_ROLES = ["Lead Residential Assistant", "Business Analyst"];

// The projects on the resume first, in the same order, then the ones for fun.
const PROJECTS = [
  {
    repo: "cmbenello/gpu-research",
    // Until Jan 1 2027: "terabyte-scale sorting on one GPU", over the summary and the first two highlights in projects.yml
    tagline: "a terabyte on one GPU",
    blurb:
      "A terabyte doesn't fit on a GPU. Less than a tenth of it does. This sorts it there anyway: **1.08 TB in about 5 minutes**, 9 billion records, streamed straight from the SSDs to the GPU and back without going through main memory. DuckDB, Polars and DataFusion all give up around 200 GB.",
    bullets: [
      "The SSDs are the slow part now. The whole sort runs **within about 1% of their top speed**.",
      "Up to **20x faster than DuckDB** and 34x faster than Polars on sort-heavy work.",
    ],
    figure: <SortFigure />,
  },
  {
    repo: "cmbenello/covtsp",
    // Until Jan 1 2027: "transit route solver", over the summary and the first two highlights in projects.yml
    tagline: "every Tube station in one day",
    blurb:
      "People race to visit all 272 London Tube stations in a day, and the Guinness World Record is 17h46m. I wrote a solver that reads the real timetable, and it found a way to do it in **16h45m**. On paper, at least. Someone still has to run between stations 18 times and make every train.",
    bullets: [
      "Any city that publishes its timetable works. I've run it on New York and Berlin too.",
      "It also proves a time that no route could ever beat, so I know how much is left to find.",
    ],
    figure: <RouteFigure />,
  },
  {
    repo: "cmbenello/leetcode-anki",
    tagline: "flashcards for LeetCode",
    // Until Jan 1 2027: "Chrome extension that brings LeetCode problems back for
    // review before I forget them, and maps everything I've solved by topic."
    // Then, for a few hours: "Chrome extension for LeetCode practice. I rate how hard each
    // problem was, it comes back for review before I forget it, and it joins a map of how
    // everything I've solved is related."
    blurb:
      "Solving a LeetCode problem once doesn't mean I'll remember it in an interview. So every time I solve one, this asks how hard it felt, and brings it back right before I'd forget it. It also draws a map of everything I've solved, **189 problems so far**, with lines between the ones that are secretly the same problem.",
    figure: <PracticeFigure />,
  },
  {
    repo: "cmbenello/Pongation",
    tagline: "the long way through a maze",
    // Until Jan 1 2027: "Fills a maze with 3,231 bouncing balls and waits for the first one to get out."
    // Then, for a few hours: "Finds the way out of a random maze by filling it with 3,231 Pong balls.
    // None of them knows where it's going. They bounce off the walls until the first one gets out."
    blurb:
      "Probably the least efficient way to solve a maze. It drops **3,231 Pong balls** in one corner and waits. None of them knows where the exit is. They just bounce off the walls until one of them falls out of it.",
    figure: <MazeFigure />,
  },
  {
    repo: "cmbenello/0h-h1-solver",
    title: "0h h1 bot",
    kicker: "Bot · Python",
    tagline: "a puzzle that plays itself",
    // Until Jan 1 2027: "Plays the 0h h1 logic puzzle by itself: reads the board in the browser,
    // solves it by backtracking, and clicks in the answer."
    // Then, for a few hours: "Plays the 0h h1 puzzle by itself: reads the board in the browser,
    // solves it by logic without ever guessing, and clicks in the answer."
    blurb:
      "I've been playing 0h h1, a logic puzzle with two colors, for a while now. So of course I wrote a bot that takes all the fun out of it. It reads the board off the page, works out every tile **without a single guess**, clicks them in and starts the next one.",
    figure: <PuzzleFigure />,
  },
];

type Project = {
  repo: string;
  name: string;
  url: string;
  private?: boolean;
  title?: string;
  kicker?: string;
  site?: string;
};

const isPublished = (venue: string) => venue !== "Under review";
const publications = [
  ...PUBLICATIONS.filter((pub) => isPublished(pub.venue)),
  ...PUBLICATIONS.filter((pub) => !isPublished(pub.venue)),
];

// This page covers finished and current work only. Incoming roles stay on the
// full version, along with any sentence of the About text that names them.
const isIncoming = (role: { title: string }) => /incoming/i.test(role.title);
const incomingCompanies = EXPERIENCE.filter(isIncoming).map((role) => role.company);

const about = ABOUT_PARAGRAPHS.map((paragraph) =>
  paragraph
    .split(/(?<=\.) /)
    .filter((sentence) => !incomingCompanies.some((company) => sentence.includes(company)))
    .join(" "),
);

const roles = EXPERIENCE.filter((role) => !isIncoming(role) && !OMITTED_ROLES.includes(role.title));

// Adds each one to what projects.yml and GitHub say about it, and skips any that isn't public.
const projects = PROJECTS.flatMap((pick) => {
  const project = (projectsData.projects as Project[]).find((p) => p.repo === pick.repo && !p.private);
  return project ? [{ ...project, ...pick }] : [];
});

const degrees = EDUCATION.filter((item) => item.degree);
const schools = [...new Set(degrees.map((item) => item.school))];

// globals.css locks page scrolling and follows dark mode for the full-screen
// site, so undo both here. The crimson is the main site's.
const PAGE_CSS = `
  :root { --ink: #1f1f1f; --body: #404040; --muted: #595959; --crimson: #c02a32; }
  html, body { height: auto; overflow: visible; }
  body { background: #fff; color: var(--ink); color-scheme: light; }
  a:focus-visible { outline: 2px solid var(--crimson); outline-offset: 3px; }
  section:target h2 { color: var(--crimson); }
  @media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }
`;

// The shared copy is plain text: set "10x" as 10×, and curl its apostrophes.
const typeset = (text: string) => text.replace(/(\d)x\b/g, "$1×").replace(/'/g, "’");

// ...and the part between ** marks in bold.
const withBold = (text: string) =>
  typeset(text)
    .split("**")
    .map((part, i) =>
      i % 2 ? (
        <strong key={i} className="font-semibold text-(--ink)">
          {part}
        </strong>
      ) : (
        part
      ),
    );

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-(--crimson) underline decoration-(--crimson)/30 underline-offset-[3px] hover:decoration-(--crimson)"
    >
      {children}
    </a>
  );
}

function FullVersionLink({ className }: { className: string }) {
  // A full page load, not <Link>: the two versions style <html> and <body> differently.
  return (
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a
      href="/"
      className={`shrink-0 rounded-md border border-black/25 px-3 py-1 text-sm transition-colors duration-150 hover:bg-black/5 print:hidden ${className}`}
    >
      Full version →
    </a>
  );
}

function SectionBar() {
  return (
    <nav
      aria-label="Sections"
      className="sticky top-0 z-10 border-b border-black/10 bg-white print:hidden"
    >
      <div className="mx-auto flex max-w-[840px] items-center justify-between px-5 sm:px-8">
        <ul className="flex w-full justify-between text-sm max-[359px]:text-xs sm:w-auto sm:gap-x-7 sm:text-[15px]">
          {SECTIONS.map((title) => (
            <li key={title}>
              <a
                href={`#${title.toLowerCase()}`}
                className="block py-3.5 text-(--muted) transition-colors duration-150 hover:text-(--crimson)"
              >
                {title}
              </a>
            </li>
          ))}
        </ul>
        <FullVersionLink className="hidden sm:block" />
      </div>
    </nav>
  );
}

function Section({ title, children }: { title: (typeof SECTIONS)[number]; children: ReactNode }) {
  return (
    <section id={title.toLowerCase()} className="mt-11 scroll-mt-20">
      <h2 className="border-b border-black/15 text-xl font-semibold">
        <span className="-mb-px inline-block border-b-2 border-(--crimson) pb-1.5">{title}</span>
      </h2>
      <ul className="mt-6 space-y-6">{children}</ul>
    </section>
  );
}

function LogoTile({ src }: { src: string }) {
  return (
    <div className="grid size-12 place-items-center overflow-hidden rounded-xl border border-black/10 bg-white shadow-sm sm:row-span-2 sm:mt-1 sm:size-16">
      {/* next/image can't optimize in a static export, and these are tiny anyway. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" style={{ width: LOGO_WIDTH[src] ?? "100%" }} />
    </div>
  );
}

// One row: a heading with its date or venue on the right, then the details under
// it. With a logo, everything sits to the right of the logo's frame.
function Entry({
  label,
  strongLabel,
  logo,
  heading,
  children,
}: {
  label?: string;
  strongLabel?: boolean;
  logo?: string;
  heading: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li
      className={
        logo ? "grid grid-cols-[48px_minmax(0,1fr)] gap-x-3.5 sm:grid-cols-[64px_minmax(0,1fr)] sm:gap-x-6" : undefined
      }
    >
      {logo ? <LogoTile src={logo} /> : null}
      <div className="self-center text-pretty sm:flex sm:items-baseline sm:justify-between sm:gap-x-6 sm:self-start">
        <h3 className="font-semibold">{heading}</h3>
        {label ? (
          <p className={`shrink-0 text-sm ${strongLabel ? "font-semibold" : "text-(--muted)"}`}>{label}</p>
        ) : null}
      </div>
      <div className={`text-pretty ${logo ? "col-span-2 sm:col-span-1" : ""}`}>{children}</div>
    </li>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-1.5 list-disc space-y-1 pl-[1.1em] text-(--body) marker:text-(--crimson)">
      {items.map((item) => (
        <li key={item}>{withBold(item)}</li>
      ))}
    </ul>
  );
}

export default function Job() {
  return (
    <div className={`${serif.className} text-base leading-normal`}>
      <style>{PAGE_CSS}</style>
      <SectionBar />

      <main className="mx-auto max-w-[840px] px-5 pt-7 pb-10 sm:px-8 sm:pt-12 sm:pb-20">
        <header>
          <FullVersionLink className="mb-5 inline-block sm:hidden" />
          <h1 className="text-4xl font-semibold tracking-tight">Charles Benello</h1>
          <p className="mt-1.5 text-pretty text-(--muted)">
            MS student in Financial Mathematics at the University of Chicago, graduating December 2027
          </p>
          <div className="mt-6 space-y-3 text-pretty text-[17px] leading-relaxed">
            {about.map((paragraph) => (
              <p key={paragraph}>
                {typeset(paragraph)
                  .split(BIO_NAMES)
                  .map((part) =>
                    BIO_LINKS[part] ? (
                      <TextLink key={part} href={BIO_LINKS[part]}>
                        {part}
                      </TextLink>
                    ) : (
                      part
                    ),
                  )}
              </p>
            ))}
          </div>
          <ul className="mt-5 flex flex-wrap gap-y-1.5 text-[15px] sm:text-base">
            {LINKS.map((link, i) => (
              <li key={link.label}>
                <TextLink href={link.href}>{link.label}</TextLink>
                {i < LINKS.length - 1 ? (
                  <span aria-hidden="true" className="px-1.5 text-black/35 sm:px-2.5">
                    /
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </header>

        <Section title="Experience">
          {roles.map((role) => (
            <Entry
              key={`${role.company}-${role.dates}`}
              label={role.dates}
              logo={role.logo}
              heading={
                <>
                  {role.company}
                  <span className="font-normal italic">, {role.title}</span>
                </>
              }
            >
              <Bullets items={role.details ?? role.highlights} />
            </Entry>
          ))}
        </Section>

        <Section title="Publications">
          {publications.map((pub) => (
            <Entry
              key={pub.title}
              label={pub.venue}
              strongLabel={isPublished(pub.venue)}
              heading={pub.link ? <TextLink href={pub.link}>{pub.title}</TextLink> : pub.title}
            >
              <p className="mt-0.5 text-(--muted)">
                {pub.authors.map((author, i) => (
                  <Fragment key={author}>
                    <span
                      className={`whitespace-nowrap ${
                        author.startsWith("Charles Benello") ? "font-semibold text-(--ink)" : ""
                      }`}
                    >
                      {author}
                    </span>
                    {i < pub.authors.length - 1 ? ", " : " "}
                  </Fragment>
                ))}
                {pub.note ? <span className="whitespace-nowrap">({pub.note})</span> : null}
              </p>
            </Entry>
          ))}
        </Section>

        <Section title="Projects">
          {projects.map((project) => (
            <Entry
              key={project.repo}
              label={project.kicker}
              heading={
                <>
                  <TextLink href={project.site ?? project.url}>{project.title ?? project.name}</TextLink>
                  <span className="font-normal italic">, {project.tagline}</span>
                </>
              }
            >
              <div className="mt-1.5 sm:grid sm:grid-cols-[minmax(0,1fr)_300px] sm:gap-x-7 md:grid-cols-[minmax(0,1fr)_320px]">
                <div>
                  <p className="text-(--body)">{withBold(project.blurb)}</p>
                  {project.bullets ? <Bullets items={project.bullets} /> : null}
                </div>
                <div className="mt-4 max-w-[420px] sm:mt-1.5">{project.figure}</div>
              </div>
            </Entry>
          ))}
        </Section>

        <Section title="Education">
          {schools.map((school) => (
            <Entry key={school} logo={SCHOOL_LOGOS[school]} heading={school}>
              <ul className="mt-1.5 space-y-1 sm:mt-0.5">
                {degrees
                  .filter((item) => item.school === school)
                  .map((item) => (
                    <li key={item.dates} className="sm:flex sm:items-baseline sm:justify-between sm:gap-x-6">
                      <p className="text-balance text-(--body) italic">
                        {item.degree} in {item.field}
                      </p>
                      <p className="shrink-0 text-sm text-(--muted)">{item.dates.replace(" - ", " – ")}</p>
                    </li>
                  ))}
              </ul>
            </Entry>
          ))}
        </Section>
      </main>
    </div>
  );
}
