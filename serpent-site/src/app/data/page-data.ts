export const ABOUT_PARAGRAPHS = [
  "I'm a software engineer and systems researcher at the University of Chicago. I just finished an internship at AWS, where I worked on the Amazon Redshift data-sharing query path.",
  "I build data systems, from parallel external sorting in Rust to GPU query processing in CUDA. I've published at VLDB and CIDR with Prof. Aaron Elmore (ChiData Lab, UChicago), and I researched GPU compression with Prof. Anastasia Ailamaki (DIAS Lab, EPFL).",
];

// Until Dec 31 2026 the first line ended with:
// "I'll join Chicago Trading Company as a software engineering intern in summer 2027."

// Before the Dec 3 2026 rewrite for scanning (fsdatalab "readable text" rules):
// "I'm a software engineer and systems researcher at the University of Chicago. I just finished a Software Development Engineer internship at AWS on Amazon Redshift's data-sharing query path, and I'll join Chicago Trading Company as a Software Engineering Intern in summer 2027."
// "I build large-scale systems, from parallel external sorting in Rust to GPU query processing in CUDA, and I've published in VLDB and CIDR with Prof. Aaron Elmore (UChicago ChiData Lab) and Prof. Anastasia Ailamaki (EPFL DIAS Lab)."
//   (note: that second line wrongly implied a paper with Ailamaki)

// Original, longer About text:
// "I'm a software engineer and systems researcher at the University of Chicago. I recently finished a Software Development Engineer internship at Amazon Web Services in Palo Alto, working on Amazon Redshift's data-sharing query path, and I'll be joining Chicago Trading Company as a Software Engineering Intern in summer 2027. My background spans database internals, high-performance computing, and full-stack development."
// "I design and implement large-scale systems - from parallel sorting algorithms in Rust to GPU-accelerated query processing in CUDA to production AI pipelines in Python. I've published in VLDB and CIDR, working with Professor Aaron Elmore at UChicago's ChiData Lab and Professor Anastasia Ailamaki at EPFL's DIAS Lab."

export const EDUCATION = [
  {
    school: "University of Chicago",
    degree: "MS", // was "Master's degree"
    field: "Financial Mathematics",
    dates: "Jun 2025 - Dec 2027",
    notes: "",
  },
  {
    school: "University of Chicago",
    degree: "BS",
    field:
      "Mathematics and Computer Science (Systems specialization); Minor in Korean",
    dates: "Sep 2021 - Jun 2025",
    notes: "Dean's List",
  },
  {
    school: "St Paul's School",
    degree: "",
    field: "",
    dates: "2015 - 2021",
    notes: "Mathematics A*, Further Mathematics A*, Computer Science D1", // was "Mathematics: A*; Further Mathematics: A*; Computer Science: D1"
  },
];

export const HIGHLIGHTS = [
  "Published CrocSort at VLDB 2026 as first author",
  "Won the 2026 Wayne Booth Prize, UChicago's top graduate teaching award",
  "Submitted three papers now under review: sorting, query rewriting, code generation",
];

// Until Dec 31 2026, first in this list:
// "Joining Chicago Trading Company as a software engineering intern in summer 2027",

// Before the Dec 3 2026 rewrite for scanning (fsdatalab "readable text" rules):
// "Incoming SWE Intern, Chicago Trading Company (summer 2027)",
// "First-author paper at VLDB 2026 (CrocSort)",
// "2026 Wayne Booth Prize, UChicago's top graduate teaching award",
// "Three papers under review: sorting, LLM query rewriting, Rust code-gen benchmarks",

// Original "Current Work" list:
// "Incoming Software Engineering Intern at Chicago Trading Company (summer 2027)",
// "Research: a controlled study of LLM-based SQL query rewriting (under review)",
// "Research: adaptive sort configuration across disaggregated and cloud-native hardware",
// "Research: GPU-accelerated compression for analytical databases",
// "Research: a policy gap in Rust LLM code-generation benchmarks (under review)",
// "CovTSP: near-optimal transit coverage solver using real GTFS network data",

// Short versions: one line of context, then 2-3 specifics. The full-length
// text for every entry is kept in the commented archive at the bottom of this
// file (EXPERIENCE_FULL) — copy details back from there when needed.
// The first short version (dates, descriptions, bullets before the Dec 3 2026
// rewrite for scanning) is kept in EXPERIENCE_SHORT_V1, also at the bottom.
//
// The full version shows `highlights`. /job shows `details`: longer, and with the
// key result of each bullet between ** marks, which /job sets in bold.
export const EXPERIENCE = [
  // Until Dec 31 2026, first in this list:
  // {
  //   title: "Software Engineering Intern (Incoming)",
  //   company: "Chicago Trading Company",
  //   dates: "Summer 2027",
  //   logo: "/logos/ctc.png",
  //   description: "Joining the Chicago office as a software engineering intern in summer 2027.",
  //   highlights: [],
  //   skills: [],
  // },
  {
    title: "Software Development Engineer Intern",
    company: "AWS Redshift",
    dates: "Aug – Nov 2026",
    logo: "/logos/aws.svg",
    description:
      "Made Redshift data sharing hold up under concurrency by moving shared-table metadata linking after workload-management admission.",
    highlights: [
      "Cut median planning time more than 10x in a 200-stream TPC-DS benchmark",
      "Shipped the fix as 9 C/C++ changes behind config flags, with zero result differences across 185,000 queries",
      "Designed a link-once follow-up that cut median client latency by a third to a half",
    ],
    details: [
      "**Cut median planning time by over 10x** in a 200-stream TPC-DS benchmark, by planning from published row counts instead of linked shared-table metadata",
      "Moved metadata linking to after workload-management admission, capping how much runs at once; shipped as **9 C/C++ changes** behind config flags",
      "Fixed the correctness bugs the new ordering exposed, then validated it with over 60,000 regression tests and **zero result differences across 185,000 queries**",
      "Designed a follow-up that keeps rerouted and retried queries from linking metadata twice, cutting median client latency **by a third to a half** in benchmarks",
    ],
    skills: ["C++", "Query Optimization", "Distributed Systems", "Concurrency"],
    papers: [
      { label: "An Experimental Study of LLM-Based Query Rewriting - Under review" },
    ],
  },
  {
    title: "Database Research Assistant",
    company: "ChiData Research Lab",
    dates: "Apr 2023 – Present",
    logo: "/logos/chidata.png",
    description:
      "Published two papers (VLDB, CIDR) on external sorting and query execution with Prof. Aaron Elmore, with a third under review.",
    highlights: [
      // In the paper's Figure 15 only DuckDB and ClickHouse run out of memory. PostgreSQL finishes every run, about 2x slower.
      "First author of CrocSort (VLDB 2026), which finishes under memory budgets where DuckDB and ClickHouse abort",
      // Until Jan 1 2027:
      // "First author of CrocSort (VLDB 2026), which finishes under memory budgets where PostgreSQL, DuckDB, and ClickHouse abort",
      "Predicted sort configurations within ~3% of optimal on cloud and disaggregated hardware",
      "Implemented small-string optimization for 3x faster random access and 40% less memory",
    ],
    details: [
      "Co-first author of **CrocSort (VLDB 2026)**, a parallel external merge sort in Rust that finishes under memory budgets where DuckDB and ClickHouse abort",
      // Until Jan 1 2027:
      // "Co-first author of **CrocSort (VLDB 2026)**, a parallel external merge sort in Rust that finishes under memory budgets where PostgreSQL, DuckDB, and ClickHouse abort",
      "Modeled CrocSort's memory and thread settings on cloud and disaggregated hardware, landing **within about 3% of optimal** without brute-force sweeps",
      "Sped up random access **3x** and cut memory use **40%** with small-string optimization, which stores short keys inside nodes instead of on the heap",
    ],
    skills: ["Rust", "Databases", "Parallel Programming", "Performance Modelling"],
    papers: [
      { label: "CrocSort - VLDB 2026", url: "https://www.vldb.org/pvldb/vol19/p2978-otaki.pdf" }, // until Jan 1 2027: https://github.com/rotaki/ES
      { label: "Resource-Adaptive Query Execution - CIDR 2025", url: "https://vldb.org/cidrdb/papers/2025/p2-otaki.pdf" },
      { label: "Getting the Most Out of External Sorting - Under review" },
    ],
  },
  {
    title: "Software Engineering Intern",
    company: "Alter Domus",
    dates: "Mar – Aug 2026",
    logo: "/logos/alterdomus.png",
    description:
      "Made the LLM systems behind a financial asset-management platform more accurate, cheaper, and faster.",
    highlights: [
      "Raised extraction accuracy on 100+ page financial filings from ~50% to 92–97%",
      "Cut inference cost 5x by optimizing context and restructuring the pipeline",
      "Built LLM-as-a-judge benchmarks for faithfulness, numerical accuracy, and completeness",
    ],
    details: [
      "Raised extraction accuracy **from about 50% to 92–97%** on financial filings over 100 pages, using an LLM pipeline with enforced schemas and cross-reference checks",
      "Built an **LLM-as-a-judge benchmark suite** that scores faithfulness, numerical accuracy, and completeness across thousands of financial documents",
      "Cut inference cost **5x** and sped up responses by optimizing context; also personalized the client-facing AI assistant for each client's portfolio",
    ],
    skills: ["Python", "LLM Evaluation", "RAG", "Document Processing"],
  },
  {
    title: "Machine Learning Engineer Intern",
    company: "PayPal",
    dates: "Mar – Jun 2026",
    logo: "/logos/paypal.png",
    description:
      "Built a self-supervised transaction foundation model so one pretrained model could replace per-market fraud models in new markets.",
    highlights: [
      "Reached AUC 0.974 and F1 0.822 on fraud detection at a 0.12% fraud rate",
      "Ran 87 ablations on a SLURM cluster; per-field masking alone added 1.9% AUC and 16.8% F1",
      "Beat the XGBoost baseline on cold start: AUC 0.65 from 50 labeled users, where XGBoost was at chance",
    ],
    details: [
      "Trained a 5M-parameter foundation model on **14.5M unlabeled transactions**, so one model could stand in for separate fraud models in each new market",
      "Reached **AUC 0.974 and F1 0.822** at a 0.12% fraud rate; from just 50 labeled users it still scored AUC 0.65, where XGBoost was at chance",
      "Ran **87 ablations** on a SLURM cluster; per-field masking alone added 16.8% F1",
    ],
    skills: ["PyTorch", "Transformers", "Self-Supervised Learning", "SLURM"],
  },
  // Exponential intentionally omitted (matches resume); full entry is in the archive below.
  {
    title: "Machine Learning Engineer Intern",
    company: "Bank of America",
    dates: "Sep – Dec 2025",
    logo: "/logos/bofa.png",
    description:
      "Built AI infrastructure for managing Bank of America's HQLA (high-quality liquid assets) portfolio.",
    highlights: [
      "Built a multi-agent LLM debate that turns stress-tested macro scenarios into portfolio reallocations",
      "Ingested market, macro, and news data into a daily US Treasury yield-curve pipeline",
      "Exposed the platform through FastAPI, with Next.js, Flask, and React Native front ends",
    ],
    details: [
      "Built a **multi-agent LLM debate** that stress-tests macro scenarios and suggests how to reallocate the bank's high-quality liquid assets",
      "Shipped a daily US Treasury yield-curve pipeline, a FastAPI service, and **Next.js, Flask, and React Native** front ends for scenarios and monitoring",
    ],
    skills: ["LLM Agents", "Python", "Risk Modeling", "Next.js"],
    link: { label: "View Repository", url: "https://github.com/cmbenello/bofa_hqla" },
  },
  {
    title: "GPU Systems Researcher",
    company: "EPFL",
    dates: "Jun – Sep 2025",
    logo: "/logos/epfl.png",
    description:
      "Researched GPU-accelerated compression for analytical databases with Prof. Anastasia Ailamaki at EPFL's DIAS Lab.",
    highlights: [
      "Sped up out-of-memory queries 1.5–3x with macroblock-based GPU decompression",
      "Built cost models across I/O, decompression, and compute that started a new research direction",
    ],
    details: [
      "Made out-of-memory queries **1.5–3x faster** with CUDA decompression that streams compressed macroblocks through GPU memory, not host RAM",
      "Modeled contention between I/O, decompression, and compute on TPC-DS, which **opened a new research direction** in cost-based compression",
    ],
    skills: ["CUDA", "C++", "Python", "GPU Computing"],
  },
  {
    title: "Teaching Assistant",
    company: "UChicago CS & Mathematics",
    dates: "Sep 2022 – Mar 2026",
    logo: "/logos/uchicago-cs.jpg",
    description:
      "Won the 2026 Wayne Booth Prize, UChicago's top graduate teaching award, after TAing 11 CS and math course sections.",
    highlights: [],
    details: [
      "Won the **2026 Wayne Booth Prize**, UChicago's top graduate teaching award",
      "TA'd **11 course sections**, including Database Systems (three times as Head TA), Systems Programming, Intro to CS, Calculus, and Proofs in Analysis",
    ],
    courses: [
      "Database Systems (Head TA, 3x)",
      "Systems Programming I and II",
      "Intro to CS I and II",
      "Intro to Proofs in Analysis (3x)",
      "Calculus I",
    ],
    skills: ["Python", "C", "Databases", "Analysis"],
  },
  {
    title: "Lead Residential Assistant",
    company: "University of Chicago",
    dates: "2022 – 2024",
    logo: "/logos/uchicago.png",
    description:
      "Led 8 RAs over three summers supporting ~1,000 high-school students in UChicago's summer programme.",
    highlights: [
      "Ran staffing, schedules, and on-call crisis response",
      "Designed each summer's events and wellbeing programme",
    ],
    skills: ["Leadership", "Team Management", "Crisis Response"],
  },
  {
    title: "Business Analyst",
    company: "TSM",
    dates: "Jul – Sep 2023",
    logo: "/logos/tsm.png",
    description: "Worked on business strategy at TSM, a leading esports organization.",
    highlights: [
      "Presented a new-title entry strategy to executives as the sole subject-matter expert",
      "Directed three video campaigns at 6.5x the channel's usual viewership (2.3M subscribers)",
    ],
    skills: ["Market Research", "Strategy", "Content Strategy"],
  },
];

export const RESEARCH_SUMMARY =
  "I research database internals, external sorting, and GPU data processing with Prof. Aaron Elmore (ChiData Lab, UChicago). At EPFL, I researched GPU compression with Prof. Anastasia Ailamaki (DIAS Lab).";

// Before the Dec 3 2026 rewrite for scanning (fsdatalab "readable text" rules):
// RESEARCH_SUMMARY = "Database internals, external sorting, and GPU data processing."
// rendered as: "<summary> Advised by Prof. Aaron Elmore (ChiData Lab, UChicago) and Prof. Anastasia Ailamaki (DIAS Lab, EPFL)."
// export const ADVISORS = [
//   { name: "Prof. Aaron Elmore", lab: "ChiData Lab, UChicago" },
//   { name: "Prof. Anastasia Ailamaki", lab: "DIAS Lab, EPFL" },
// ];

// Original Research Focus / Highlights lists (shown in full before Dec 2026):
// Focus: "Large-scale data processing", "Database internals", "High-performance systems", "GPU-accelerated compression"
// Highlights:
// "Predictive modelling for CrocSort configuration on disaggregated and cloud-native hardware - finding diminishing returns in thread counts and near-optimal config selection without brute-force sweeps",
// "Resource-adaptive query execution with paged memory management",
// "GPU-accelerated compression: decompression strategies, workload modelling, and cost-based trade-offs",
// "Policy gap in Rust code generation benchmarks: showing that code passing SWE-bench tests can still violate project-defined safety and style policies",
// "Exploring external sort on GPUs, disaggregated hardware, and cloud-native environments - understanding how storage/compute separation and elastic resources reshape sorting performance",

export const PUBLICATIONS = [
  {
    title: "CrocSort: Resource-Efficient, Skew-Resilient Parallel External Merge Sort",
    authors: ["Riki Otaki*", "Charles Benello*", "Fuheng Zhao", "Aaron J. Elmore", "Goetz Graefe"],
    venue: "VLDB 2026",
    note: "* Equal contribution",
    link: "https://www.vldb.org/pvldb/vol19/p2978-otaki.pdf", // until Jan 1 2027: https://github.com/rotaki/ES
  },
  {
    title: "Getting the Most Out of External Sorting in Cloud and Disaggregated Environments",
    authors: ["Charles Benello", "Riki Otaki", "Aaron J. Elmore", "Goetz Graefe"],
    venue: "Under review",
    note: "",
    link: "",
  },
  {
    title: "An Experimental Study of LLM-Based Query Rewriting",
    authors: ["Hanwen Liu", "Charles Benello", "Magnus Mueller", "Ritu Pathak", "Mohammed Alkateb", "Jialin Ding"],
    venue: "Under review",
    note: "",
    link: "",
  },
  {
    title: "Benchmarks Pass, Policies Fail: A Policy Gap in Rust Code Generation Evaluation",
    authors: ["Matt Gaughan", "Charles Benello", "Kexin Pei"],
    venue: "Under review",
    note: "",
    link: "",
  },
  {
    title: "Resource-Adaptive Query Execution with Paged Memory Management",
    authors: ["Riki Otaki", "Jun Hyuk Chang", "Charles Benello", "Aaron J. Elmore", "Goetz Graefe"],
    venue: "CIDR 2025",
    note: "",
    link: "https://vldb.org/cidrdb/papers/2025/p2-otaki.pdf",
  },
];

export const formatMetaLine = (parts: Array<string | undefined>) =>
  parts.filter((part) => part && part.trim().length > 0).join(" / ");

// ── EXPERIENCE_SHORT_V1 (archive, not rendered) ────────────────────────────
// Before the Dec 3 2026 rewrite for scanning (fsdatalab "readable text" rules). Fields not listed (title, company, logo, skills,
// papers, courses, link) were unchanged.
//
// CTC:          dates "Summer 2027"
//   description "Incoming software engineering intern in Chicago."
// AWS Redshift: dates "Aug 2026 - Nov 2026"
//   description "Made Redshift data sharing hold up under concurrency by moving shared-table metadata linking to after workload-management admission."
//   - "Over 10x lower median planning time in a 200-stream TPC-DS benchmark"
//   - "Shipped as a 9-change C/C++ stack behind config flags, with zero result differences across a 185,000-query cross-cluster comparison"
//   - "Link-once follow-up cut median client latency by roughly a third to a half"
// ChiData:      dates "Apr 2023 - Present"
//   description "External sorting and query execution research with Prof. Aaron Elmore: two published papers (VLDB, CIDR) and one under review."
//   - "First author of CrocSort (VLDB 2026): finishes under memory budgets where PostgreSQL, DuckDB, and ClickHouse abort"
//   - "Predicting near-optimal sort configurations on cloud and disaggregated hardware, within ~3% of optimal"
//   - "Small String Optimization: 3x faster random access and 40% less memory"
// Alter Domus:  dates "Mar - Aug 2026"
//   - "Extraction accuracy on 100+ page financial filings from ~50% to 92-97%"
//   - "5x lower inference cost through context optimization and pipeline restructuring"
//   - "LLM-as-a-judge benchmarks for faithfulness, numerical accuracy, and completeness"
// PayPal:       dates "Mar - Jun 2026"
//   - "AUC 0.974 / F1 0.822 on downstream fraud detection at a 0.12% fraud rate"
//   - "87 ablations on a SLURM cluster; per-field masking alone added +1.9% AUC and +16.8% F1"
//   - "Cold start: AUC 0.65 from just 50 labeled users, where the XGBoost baseline was at chance"
// Bank of America: dates "Sept - Dec 2025"
//   - "Multi-agent LLM debate that generates and stress-tests macro scenarios into portfolio reallocations"
//   - "Daily US Treasury yield-curve pipeline from market, macro, and news data"
//   - "FastAPI service with Next.js, Flask, and React Native front ends"
// EPFL:         dates "Jun - Sep 2025"
//   description "GPU-accelerated compression for analytical databases at EPFL's DIAS Lab with Prof. Anastasia Ailamaki."
//   - "Macroblock-based GPU decompression made out-of-memory queries 1.5-3x faster"
//   - "Cost models across I/O, decompression, and compute that started a new research direction"
// Teaching Assistant: dates "Sep 2022 - March 2026"
//   description "Won the 2026 Wayne Booth Prize, UChicago's top graduate teaching award, after TAing 11 CS and math course-sections."
// Lead RA:      dates "2022 -2024"
// TSM:          dates "Jul - Sep 2023"
//   description "Business strategy internship at a leading esports organization."
//   - "Sole subject-matter expert on a new-title entry strategy, presented to executives"

// ── Full-length experience text (archive, not rendered) ─────────────────────
// The complete descriptions and bullets as they were before the Dec 2026
// shortening. Kept as comments for reference; uncomment pieces as needed.
//
// const EXPERIENCE_FULL = [
//   {
//     title: "Software Engineering Intern (Incoming)",
//     company: "Chicago Trading Company",
//     dates: "Summer 2027",
//     logo: "/logos/ctc.png",
//     description: "Incoming software engineering intern in Chicago.",
//     highlights: [],
//     skills: [],
//   },
//   {
//     title: "Software Development Engineer Intern",
//     company: "AWS Redshift",
//     dates: "Aug 2026 - Nov 2026",
//     logo: "/logos/aws.png",
//     description:
//       "Worked on Amazon Redshift data sharing in Palo Alto: the path a query takes when it reads tables shared from another cluster.",
//     highlights: [
//       "Redesigned shared-table metadata linking to run after workload-management (WLM) admission instead of at parse time, so the WLM slot count caps concurrent linking rather than the query arrival rate; delivered as a 9-change C/C++ stack behind config flags",
//       "Cut median planning time by more than 10x in a 200-stream TPC-DS concurrency benchmark by removing the planner's dependency on linked metadata, using version-stamped row counts published by the producer with a safe-plan fallback when counts are stale",
//       "Designed a link-once follow-up so queries routed to concurrency-scaling clusters or retried after eviction are not linked twice, cutting median client latency by roughly a third to a half in benchmarks, and measured where it regresses so rollout can be scoped",
//       "Fixed correctness defects the new ordering exposed and validated on over 60,000 regression tests, a 185,000-query cross-cluster comparison with zero result differences, 228 new or extended integration tests, and a 155-test unit suite",
//       "Co-authored a controlled study of LLM-based SQL query rewriters (under review): extended and ran the evaluation harness on PostgreSQL (TPC-DS, SQLStorm), showing that execution-based selection on a small sample beats LLM self-judgment for every model",
//     ],
//     skills: ["Query Optimization", "Distributed Systems", "Concurrency", "Performance Engineering", "C++", "LLM Evaluation"],
//     papers: [
//       { label: "An Experimental Study of LLM-Based Query Rewriting - Under review" },
//     ],
//   },
//   {
//     title: "Database Research Assistant",
//     company: "ChiData Research Lab",
//     dates: "Apr 2023 - Present",
//     logo: "/logos/chidata.png",
//     description:
//       "Two published papers (VLDB, CIDR) and ongoing research on external sort - building predictive models for sort configuration on disaggregated and cloud-native hardware, with prior work on resource-adaptive query execution and engine internals.",
//     highlights: [
//       "First-authored CrocSort (VLDB 2026): a parallel external merge sort that completes under tight memory budgets where PostgreSQL, DuckDB, and ClickHouse abort, by jointly planning memory and phase-specific thread counts",
//       "Co-authored Resource-Adaptive Query Execution with Paged Memory Management (CIDR 2025): enabling query execution to adapt to available memory at runtime",
//       "Building a predictive model for CrocSort's configuration knobs on disaggregated and cloud-native hardware - recommending near-optimal (memory, threads) configs without brute-force sweeps, with small-scale calibration transferring to production within ~3% of optimal",
//       "Implemented Small String Optimization for more compact string storage, reducing memory usage by 40% and improving query speeds",
//     ],
//     skills: ["Rust", "DuckDB", "Query Optimization", "Parallel Programming", "Performance Modelling"],
//     papers: [
//       { label: "CrocSort - VLDB 2026", url: "https://github.com/rotaki/ES" },
//       { label: "Resource-Adaptive Query Execution - CIDR 2025", url: "https://vldb.org/cidrdb/papers/2025/p2-otaki.pdf" },
//       { label: "Getting the Most Out of External Sorting - Under review" },
//     ],
//   },
//   {
//     title: "Software Engineering Intern",
//     company: "Alter Domus",
//     dates: "Mar - Aug 2026",
//     logo: "/logos/alterdomus.png",
//     description:
//       "Improved internal and client-facing AI systems for a financial asset management platform: reducing hallucinations, adding personalization, cutting LLM inference costs, and increasing extraction accuracy and response speed.",
//     highlights: [
//       "Built an LLM-as-a-Judge evaluation framework with automated benchmarks for faithfulness, numerical accuracy, and completeness, creating a benchmark suite to evaluate extraction quality across document types",
//       "Architected a multi-stage extraction pipeline for 100+ page financial documents (prospectuses, capital calls, regulatory filings), lifting accuracy from ~50% baseline to 92-97% through schema-enforced output and cross-reference verification",
//       "Reduced LLM inference costs and improved response speed through context optimization and pipeline restructuring",
//       "Added personalization capabilities to the client-facing AI assistant for tailored portfolio insights",
//     ],
//     skills: ["Python", "LLM Evaluation", "RAG", "Document Processing", "System Design"],
//   },
//   {
//     title: "Machine Learning Engineer Intern",
//     company: "PayPal",
//     dates: "Mar - Jun 2026",
//     logo: "/logos/paypal.png",
//     description:
//       "Built a self-supervised transaction foundation model (TabBERT-style hierarchical 2-level transformer, ~5M params) pre-trained on 73M unlabeled MBD transactions (Sber AI, 200K users) and fine-tuned cross-dataset to IBM TabFormer (24M txns, 20K users, 0.12% fraud rate). The cold-start problem: replace PayPal's hundreds of per-market siloed fraud models with a single pretrained model that transfers to new markets without labels.",
//     highlights: [
//       "Final headline metrics on the 1,948-user TabFormer test split: 0.83 recall / 0.75 precision @ 1% FPR, AUC 0.94, KS 0.67 - vs. 0.24 recall / 0.31 precision / AUC 0.78 for the XGBoost hand-engineered baseline",
//       "Cross-domain transfer (MBD → TabFormer): partial fine-tuning of just the last transformer layer + head reached AUC 0.9997 / F1 0.97 with 265K trainable params, matching full fine-tuning at 36% the parameters - a LoRA replacement that doesn't suffer val→test threshold drift on 0.12% fraud rate",
//       "Ran 91 experiment configs across 5 phases on UChicago's Midway3 SLURM cluster: architecture (BERT vs. GPT), tokenization, time encoding, depth, RoPE/CLS/span variants, plus PANTHER (NeurIPS 2025, WeChat Pay) and PRAGMA (Revolut GTC 2026) features - per-field masking alone yielded +1.9% AUC and +16.8% F1 at zero extra parameters",
//       "Few-shot transfer curve (the cold-start value prop): at N=50 labeled users the XGB baseline is at chance (AUC 0.46) while the pretrained FM reaches AUC 0.65; at N=500, late-fusion of FM + XGB reaches AUC 0.81 - +21pp over XGB alone",
//       "Discovered merchant_name, merchant_city, and zip were sitting unused in the original pipeline; added BPE for city text (500 vocab, 4 subwords), top-1000+UNK for names, and zip-3 area-level encoding - lifted F1 to 0.822 on the merchant-augmented config",
//       "Built 22 fusion variants of XGB + FM scores; late fusion with isotonic calibration wins (FM contribution 6x XGB in the LR meta-classifier - complementary, not redundant). Production path: cache FM scores per user daily, serve late fusion at 0.02-0.26 ms/request",
//       "kNN cold-start eval: at K=10 first transactions, Hamming-retrieve 10 nearest training users on static profile (zip3 + MCC + state + chip) and average their full-history scores - beats vanilla forward by ~5pp AUC at K<=20",
//     ],
//     skills: ["PyTorch", "Transformers", "Self-Supervised Learning", "SLURM", "BPE Tokenization", "XGBoost", "LoRA", "Cross-Domain Transfer"],
//   },
//   // NOTE: Exponential entry commented out 2026-08-10 to match resume (role intentionally
//   // omitted from resume/interviews — having it public here contradicts that). Uncomment to restore.
//   /*
//   {
//     title: "Quantitative Research Intern",
//     company: "Exponential",
//     dates: "Jun 2026 - Present",
//     logo: "/logos/exponential.png",
//     description:
//       "Researching whether signed options order flow predicts equity returns at a quantitative-analytics data vendor. Built the full research stack in Python on a shared 128-core / 503GB cluster - a multi-terabyte OPRA-derived options-flow data pipeline, a signal library, and a leakage-guarded evaluation harness - and used it to test a delta-weighted signed option-imbalance signal grounded in the dealer-hedging mechanism (Hu 2014).",
//     highlights: [
//       "Built an installable Python research package (data loaders, signal library, evaluation, backtesting) with 29 unit tests and explicit look-ahead and in/out-of-sample guards",
//       "Engineered a memory-bounded, resumable pipeline pulling multi-terabyte 1-minute OPRA-derived options-flow data into partitioned Parquet, with RAM guards for a shared 128-core / 503GB Linux cluster",
//       "Implemented a rigorous evaluation stack: information coefficients by horizon (Newey-West), decile long-short portfolios, Fama-MacBeth regressions with date-clustered standard errors, transaction-cost modeling, and a purged out-of-sample split",
//       "Backtested the signal over 18 months of real data and documented an honest, cost-aware, significance-tested null result - diagnosing exactly why it did not work (thin cross-section, post-2020 regime decay, high signal turnover)",
//     ],
//     skills: ["Python", "Polars", "Parquet", "Options Microstructure", "Fama-MacBeth", "Newey-West", "Backtesting", "Statistical Inference"],
//     link: { label: "Company LinkedIn", url: "https://www.linkedin.com/company/exponential-inc/" },
//   },
//   */
//   {
//     title: "Machine Learning Engineer Intern",
//     company: "Bank of America",
//     dates: "Sept - Dec 2025",
//     logo: "/logos/bofa.png",
//     description:
//       "Built AI-powered infrastructure for optimizing Bank of America's HQLA (High Quality Liquid Assets) portfolio - generating forward-looking risk scenarios, modeling macro shocks, and surfacing reallocation suggestions through agentic pipelines.",
//     highlights: [
//       "Engineered a multi-agent debate (MAD) system where competing LLM agents generate and challenge macro stress scenarios, producing probability-weighted portfolio reallocation recommendations",
//       "Built a daily UST yield curve ingestion pipeline pulling real-time market, macro, and news data into structured curve snapshots used as model inputs",
//       "Prototyped liquidity coverage and profitability risk metrics, and developed a FastAPI service exposing the optimizer to downstream dashboards",
//       "Shipped full-stack interfaces: a Next.js scenario explorer, a Flask yield curve dashboard, and a React Native mobile app for on-the-go portfolio monitoring",
//     ],
//     skills: ["LLM Agents", "Python", "Quantitative Finance", "Risk Modeling", "Next.js", "React Native"],
//     link: { label: "View Repository", url: "https://github.com/cmbenello/bofa_hqla" },
//   },
//   {
//     title: "GPU Systems Researcher",
//     company: "EPFL",
//     dates: "Jun - Sep 2025",
//     logo: "/logos/epfl.png",
//     description:
//       "Researched GPU-accelerated compression for large-scale analytical databases at EPFL's DIAS Lab under Professor Anastasia Ailamaki - focusing on decompression strategies, workload modelling, and cost-based performance trade-offs.",
//     highlights: [
//       "Engineered a macroblock-based GPU decompression strategy cutting out-of-memory query times by 50–200%",
//       "Built simulation models to predict query performance across workload complexities, enabling adaptive decompression strategies",
//       "Designed join patterns for TPC-DS benchmarks with resource contention models across I/O, decompression, and compute",
//       "Benchmarked GPU compression trade-offs, shaping a new cost-based research direction and contributing to a forthcoming publication",
//     ],
//     skills: ["CUDA", "C++", "Python", "GPU Computing"],
//   },
//   {
//     title: "Teaching Assistant",
//     company: "UChicago CS & Mathematics",
//     dates: "Sep 2022 - March 2026",
//     logo: "/logos/uchicago-cs.jpg",
//     description:
//       "Awarded the 2026 Wayne Booth Graduate Student Teaching Prize - UChicago's top graduate teaching award. TAed 11 course-sections across CS and math over 3+ years, consistently earning some of the highest discussion scores in my sections.",
//     highlights: [],
//     courses: [
//       "Winter 2026 · CMSC 235 - Database Systems",
//       "Fall 2025 · CMSC 141 - Intro to CS I",
//       "Spring 2025 · CMSC 235 - Database Systems",
//       "Winter 2025 · CMSC 142 - Intro to CS II",
//       "Fall 2024 · CMSC 144 - Systems Programming II",
//       "Spring 2024 · CMSC 235 - Database Systems",
//       "Fall 2023 · CMSC 143 - Systems Programming I",
//       "Fall 2023 · Math 131 - Calculus I",
//       "Spring 2023 · Math 159 - Intro to Proofs in Analysis",
//       "Winter 2023 · Math 159 - Intro to Proofs in Analysis",
//       "Fall 2022 · Math 159 - Intro to Proofs in Analysis",
//     ],
//     skills: ["Python", "C", "Analysis", "Calculus"],
//   },
//   {
//     title: "Lead Residential Assistant",
//     company: "University of Chicago",
//     dates: "2022 -2024",
//     logo: "/logos/uchicago.png",
//     description:
//       "Led a staff of 8 RAs across three summers supporting ~1,000 high school students in UChicago's collegiate summer programme - students simultaneously taking university courses, holding part-time jobs, and conducting research.",
//     highlights: [
//       "Managed a team of 8 residential assistants: coordinating schedules, staff development, and on-call crisis response across a large residential community",
//       "Designed and ran a full programme of activities, events, and community initiatives to support student wellbeing throughout each summer term",
//       "Acted as primary point of contact for student welfare, mediating conflicts and escalating where appropriate",
//       "Returned for three consecutive summers, taking on increasing leadership responsibility each year",
//     ],
//     skills: ["Leadership", "Team Management", "Event Planning", "Crisis Response"],
//   },
//   {
//     title: "Business Analyst",
//     company: "TSM",
//     dates: "Jul - Sep 2023",
//     logo: "/logos/tsm.png",
//     description:
//       "Business strategy internship at a leading esports organization, spanning market entry research, competitive intelligence, and content development.",
//     highlights: [
//       "Sole subject-matter expert on a new title entry strategy - conducted market research and product analysis, and presented findings and opportunity predictions directly to executives",
//       "Audited a competitor's digital map product and pricing, sourcing intelligence from 40+ companies to model build costs, platform strategy, and expansion potential into emerging virtual platforms",
//       "Directed production of three video campaigns, writing the storyboards - achieving 6.5× the channel's typical viewership on a platform with 2.3M subscribers",
//     ],
//     skills: ["Market Research", "Competitive Intelligence", "Strategy", "Content Strategy"],
//   },
// ];
