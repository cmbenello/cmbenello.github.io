import type { Metadata } from "next";
import { Source_Serif_4 } from "next/font/google";
import { Fragment, type ReactNode } from "react";
import projectsData from "../../content/projects-data.json";
import { ABOUT_PARAGRAPHS, EDUCATION, EXPERIENCE, PUBLICATIONS } from "../data/page-data";
import { RouteFigure, SortFigure } from "./figures";

/*
  The simple version of the site, for someone skimming: one white page laid out
  like a CS PhD student's homepage. Charles wants no artwork here (a parchment
  version with the main site's sun and clouds was dropped).

  The copy comes from page-data.ts and projects.yml, so editing those updates
  both versions. Only the constants below, and each role's `details` in
  page-data.ts, are specific to this page.
*/

export const metadata: Metadata = {
  title: "Charles Benello",
  description:
    "Software engineer and database systems researcher. MS student at the University of Chicago, graduating December 2027.",
};

const serif = Source_Serif_4({ subsets: ["latin"], style: ["normal", "italic"] });

const LINKS = [
  { label: "Resume", href: "/Charles_Benello_Resume.pdf" },
  { label: "cmbenello@uchicago.edu", href: "mailto:cmbenello@uchicago.edu" },
  { label: "Google Scholar", href: "https://scholar.google.com/citations?user=c3svP-4AAAAJ" },
  { label: "GitHub", href: "https://github.com/cmbenello" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/charles-benello/" },
];

// Names in the shared About text that become links here.
const BIO_LINKS: Record<string, string> = {
  "Prof. Aaron Elmore": "https://cs.uchicago.edu/people/aaron-elmore/",
  "Prof. Anastasia Ailamaki": "https://people.epfl.ch/anastasia.ailamaki",
  "DIAS Lab": "https://www.epfl.ch/labs/dias/",
};
const BIO_NAMES = new RegExp(`(${Object.keys(BIO_LINKS).join("|")})`);

// Roles that only the full version shows.
const OMITTED_ROLES = ["Lead Residential Assistant", "Business Analyst"];

// The projects on the resume, in the same order.
const RESUME_PROJECTS = [
  { repo: "cmbenello/gpu-research", tagline: "terabyte-scale sorting on one GPU", figure: <SortFigure /> },
  { repo: "cmbenello/covtsp", tagline: "transit route solver", figure: <RouteFigure /> },
];

type Project = {
  repo: string;
  name: string;
  url: string;
  private?: boolean;
  title?: string;
  kicker?: string;
  site?: string;
  summary?: string;
  highlights?: string[];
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

const projects = RESUME_PROJECTS.flatMap(({ repo, ...extra }) => {
  const project = (projectsData.projects as Project[]).find((p) => p.repo === repo && !p.private);
  return project ? [{ ...project, ...extra }] : [];
});

const degrees = EDUCATION.filter((item) => item.degree);

// globals.css locks page scrolling and follows dark mode for the full-screen
// site, so undo both here. The crimson is the main site's.
const PAGE_CSS = `
  :root { --ink: #1f1f1f; --body: #404040; --muted: #595959; --crimson: #c02a32; }
  html, body { height: auto; overflow: visible; }
  body { background: #fff; color: var(--ink); color-scheme: light; }
  a:focus-visible { outline: 2px solid var(--crimson); outline-offset: 3px; }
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
  // Everything but email opens a new tab, like the links on the full version.
  const target = href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noopener noreferrer" };
  return (
    <a
      href={href}
      {...target}
      className="text-(--crimson) underline decoration-(--crimson)/30 underline-offset-[3px] hover:decoration-(--crimson)"
    >
      {children}
    </a>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="border-b border-black/15 text-xl font-semibold">
        <span className="-mb-px inline-block border-b-2 border-(--crimson) pb-1.5">{title}</span>
      </h2>
      <ul className="mt-5 space-y-5">{children}</ul>
    </section>
  );
}

// One row: a venue or date on the left, then a heading with its details under it.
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
    <li className="sm:grid sm:grid-cols-[150px_minmax(0,1fr)] sm:items-baseline sm:gap-x-5">
      <div className={`flex flex-row-reverse items-center justify-end gap-2.5 sm:mb-0 sm:block ${logo ? "mb-1.5" : ""}`}>
        <p className={`text-sm ${strongLabel ? "font-semibold" : "text-(--muted)"}`}>{label}</p>
        {logo ? (
          // next/image can't optimize in a static export, and these are tiny anyway.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="h-7 w-auto sm:mt-2.5 sm:h-10" />
        ) : null}
      </div>
      <div className="text-pretty">
        <h3 className="font-semibold">{heading}</h3>
        {children}
      </div>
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
    <main className={`${serif.className} mx-auto max-w-[880px] px-5 py-8 text-base leading-normal sm:px-8 sm:py-16`}>
      <style>{PAGE_CSS}</style>

      <header>
        <div className="flex flex-col-reverse items-start gap-5 sm:flex-row sm:justify-between sm:gap-4">
          <h1 className="text-4xl font-semibold tracking-tight">Charles Benello</h1>
          {/* A full page load, not <Link>: the two versions style <html> and <body> differently. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/"
            className="shrink-0 rounded-md border border-black/25 px-3 py-1.5 text-sm transition-colors duration-150 hover:bg-black/5 sm:mt-1 print:hidden"
          >
            Full version →
          </a>
        </div>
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
        <ul className="mt-5 flex flex-wrap gap-y-1.5">
          {LINKS.map((link, i) => (
            <li key={link.label}>
              <TextLink href={link.href}>{link.label}</TextLink>
              {i < LINKS.length - 1 ? (
                <span aria-hidden="true" className="px-2.5 text-black/35">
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
            <div className="mt-1.5 sm:grid sm:grid-cols-[minmax(0,1fr)_220px] sm:gap-x-7">
              <div>
                <p className="text-(--body)">{typeset(project.summary ?? "")}</p>
                <Bullets items={(project.highlights ?? []).slice(0, 2)} />
              </div>
              <div className="mt-4 sm:mt-1">{project.figure}</div>
            </div>
          </Entry>
        ))}
      </Section>

      <Section title="Education">
        {degrees.map((item) => (
          <Entry
            key={item.dates}
            label={item.dates.replace(" - ", " – ")}
            heading={
              <>
                {item.school}
                <span className="font-normal italic">
                  , {item.degree} in {item.field}
                </span>
              </>
            }
          />
        ))}
      </Section>
    </main>
  );
}
