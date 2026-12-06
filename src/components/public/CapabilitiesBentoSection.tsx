import {
  BookMarked,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  FileJson2,
  Lock,
  Radio,
  ShoppingBag,
  Unlock,
} from 'lucide-react';

const SYLLABUS_ITEMS = [
  { name: 'Unit 1 · Constitutional Framework', pct: '100%' },
  { name: 'Unit 2 · Parliament & Federalism', pct: '74%' },
  { name: 'Unit 3 · Judiciary & Review', pct: '45%' },
] as const;

const MARKETPLACE_BUNDLES = [
  {
    title: 'UPSC Prelims Polity Sprint',
    author: 'Devika Nair · Verified Creator',
    access: 'Unlocked',
    unlocked: true,
  },
  {
    title: 'Full-Length CS Algorithms Pack',
    author: 'Apex Content Lab',
    access: 'Locked until enrolled',
    unlocked: false,
  },
] as const;

export function CapabilitiesBentoSection() {
  return (
    <section
      id="capabilities"
      aria-labelledby="capabilities-heading"
      className="border-b border-[var(--color-divider)] bg-[var(--color-bg)] py-14 sm:py-20"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[var(--color-brand-secondary-ink)]">
            Core capabilities
          </p>
          <h2
            id="capabilities-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl"
          >
            Everything required to plan, practice, teach, and publish
          </h2>
          <p className="mt-3 text-base leading-7 text-[var(--color-text-muted)]">
            Every module works on its own and connects cleanly into your daily
            study rhythm without locking your data behind one institution.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* 1. Wide Card: Syllabus & Living Study Planner */}
          <article className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] md:col-span-7">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]">
                <CalendarDays className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--color-text)]">
                Syllabus &amp; Living Study Planner
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--color-text-muted)]">
                Turn hierarchical syllabuses into a personal daily calendar.
                When an educator or creator updates a source plan, you receive
                a clean diff — your personal schedule is never silently
                overwritten.
              </p>
            </div>

            <div className="mt-6 rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-bg)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--color-text-muted)]">
                <span>Derived Personal Instance</span>
                <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-2 py-0.5 text-[var(--color-brand-secondary-ink)]">
                  Source updates wait for your approval
                </span>
              </div>
              <ul className="mt-3 space-y-2">
                {SYLLABUS_ITEMS.map((item) => (
                  <li
                    key={item.name}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-[var(--color-text)]">
                      {item.name}
                    </span>
                    <span className="shrink-0 font-mono font-semibold text-[var(--color-brand-primary-ink)]">
                      {item.pct}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </article>

          {/* 2. Zero-Credit AI Prompt Studio */}
          <article className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] md:col-span-5">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-accent-subtle)] text-[var(--color-brand-accent-ink)]">
                <FileJson2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--color-text)]">
                Zero-Credit AI Prompt Studio
              </h3>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                Use ChatGPT, Gemini, or Claude free with structured prompts
                tailored to your syllabus, then validate and stage JSON imports
                before anything enters your workspace.
              </p>
            </div>

            <div className="mt-6 space-y-2 rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-bg)] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--color-text)]">
                  External Prompt Export
                </span>
                <span className="font-mono text-[var(--color-success-ink)]">
                  0 credits
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-[var(--color-success-ink)]"
                  aria-hidden="true"
                />
                <span>Validates syntax, schema version, and topic IDs</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-[var(--color-success-ink)]"
                  aria-hidden="true"
                />
                <span>Stages a reviewable draft prior to import</span>
              </div>
            </div>
          </article>

          {/* 3. Exam Engine & Error Notebook */}
          <article className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] md:col-span-5">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary-ink)]">
                <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--color-text)]">
                Exam Engine &amp; Error Notebook
              </h3>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                Locked exam snapshots prevent mid-test changes. Objective
                grading, human-first descriptive marking, and automatic mistake
                capture feed directly into spaced revision.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <div className="rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-bg)] p-3">
                <p className="text-xs font-semibold text-[var(--color-text)]">
                  Locked Snapshots
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Answer keys stay sealed until policy release.
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-bg)] p-3">
                <p className="text-xs font-semibold text-[var(--color-text)]">
                  Mistake Loop
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Wrong answers turn into revision prompts.
                </p>
              </div>
            </div>
          </article>

          {/* 4. Wide Card: Creator Marketplace & Bundles */}
          <article className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] md:col-span-7">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]">
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--color-text)]">
                Creator Marketplace &amp; Bundles
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--color-text-muted)]">
                Discover verified syllabuses, mock series, and structured note
                packs from independent educators — with strict per-item access
                control and transparent creator payouts.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {MARKETPLACE_BUNDLES.map((bundle) => (
                <div
                  key={bundle.title}
                  className="rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-bg)] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <BookMarked
                      className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                      aria-hidden="true"
                    />
                    <span
                      className={
                        bundle.unlocked
                          ? 'inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-success-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--color-success-ink)]'
                          : 'inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]'
                      }
                    >
                      {bundle.unlocked ? (
                        <Unlock className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{bundle.access}</span>
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm font-semibold text-[var(--color-text)]">
                    {bundle.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                    {bundle.author}
                  </p>
                </div>
              ))}
            </div>
          </article>

          {/* 5. Live Learning & Cohorts */}
          <article className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] md:col-span-6">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary-ink)]">
                <Radio className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--color-text)]">
                Live Learning &amp; Cohorts
              </h3>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                Schedule live classes, capture verified attendance, and share
                recordings only with authorised learners and cohort members.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-bg)] px-4 py-3 text-xs">
              <span className="font-semibold text-[var(--color-text)]">
                Wave Optics Doubt Clinic · Cohort XII-A
              </span>
              <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-2 py-0.5 font-medium text-[var(--color-brand-secondary-ink)]">
                Join &amp; recording gated
              </span>
            </div>
          </article>

          {/* 6. Open Developer API & Webhooks */}
          <article className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] md:col-span-6">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-accent-subtle)] text-[var(--color-brand-accent-ink)]">
                <Code2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--color-text)]">
                Open Developer API &amp; Webhooks
              </h3>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                Connect DD-oodle apps, coaching portals, and custom workflows
                using versioned REST APIs, typed SDKs, and signed webhooks.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-bg)] px-4 py-3 font-mono text-xs">
              <span className="text-[var(--color-text)]">
                GET /api/v1/learners/me/progress
              </span>
              <span className="text-[var(--color-brand-accent-ink)]">
                HMAC-SHA256 verified
              </span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
