import { RESEARCH_SUMMARY, PUBLICATIONS, ADVISORS } from "../data/page-data";

type Publication = (typeof PUBLICATIONS)[number];

const isPublished = (pub: Publication) => pub.venue !== "Under review";

function PublicationItem({ pub }: { pub: Publication }) {
  return (
    <li className="space-y-1">
      <p className="text-lg font-semibold leading-snug">
        {pub.link ? (
          <a
            href={pub.link}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-1 underline-offset-4 transition-opacity hover:opacity-80"
            style={{ textDecorationColor: "var(--accent-3)" }}
          >
            {pub.title}
          </a>
        ) : (
          pub.title
        )}
      </p>
      <p className="text-base leading-relaxed opacity-85">
        {pub.authors.map((author, i) => (
          <span key={author + i}>
            {author.includes("Charles Benello") ? (
              <strong className="font-semibold opacity-100">{author}</strong>
            ) : (
              author
            )}
            {i < pub.authors.length - 1 ? ", " : ""}
          </span>
        ))}
      </p>
      {isPublished(pub) ? (
        <p className="text-sm font-medium uppercase tracking-[0.18em] opacity-75">
          {pub.venue}
          {pub.note ? <span className="normal-case tracking-normal opacity-80"> · {pub.note}</span> : null}
        </p>
      ) : null}
    </li>
  );
}

function PublicationGroup({ label, items, delay }: { label: string; items: Publication[]; delay: string }) {
  return (
    <div className="border-l-2 pl-5 entrance" style={{ borderColor: "var(--accent-2)", animationDelay: delay }}>
      <p className="text-xs sm:text-sm uppercase tracking-[0.32em] opacity-75">{label}</p>
      <ul className="mt-4 space-y-6">
        {items.map((pub) => (
          <PublicationItem key={pub.title} pub={pub} />
        ))}
      </ul>
    </div>
  );
}

export default function ResearchSection() {
  const published = PUBLICATIONS.filter(isPublished);
  const underReview = PUBLICATIONS.filter((pub) => !isPublished(pub));

  return (
    <section className="relative z-0 grid gap-x-10 gap-y-8 lg:grid-cols-12">
      <div className="space-y-3 lg:col-span-12 entrance" style={{ animationDelay: "900ms" }}>
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight">Research</h2>
        <p className="text-lg sm:text-xl leading-relaxed">
          {RESEARCH_SUMMARY} Advised by{" "}
          {ADVISORS.map((advisor, i) => (
            <span key={advisor.name}>
              {advisor.name} <span className="opacity-75">({advisor.lab})</span>
              {i < ADVISORS.length - 1 ? " and " : "."}
            </span>
          ))}
        </p>
      </div>

      <div className="lg:col-span-6">
        <PublicationGroup label="Published" items={published} delay="1200ms" />
      </div>
      <div className="lg:col-span-6">
        <PublicationGroup label="Under review" items={underReview} delay="1400ms" />
      </div>
    </section>
  );
}
