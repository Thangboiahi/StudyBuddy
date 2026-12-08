import { CalendarRange, ClipboardList, RefreshCw } from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Map & Plan',
    subtitle: 'Syllabus to Personal Calendar',
    description:
      'Break any exam or course syllabus into verifiable topics, generate zero-credit AI study drafts if you like, and schedule realistic daily blocks you control.',
    icon: CalendarRange,
    accentClass:
      'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]',
  },
  {
    step: '02',
    title: 'Practice & Test',
    subtitle: 'Timed Mocks & Cohort Assignments',
    description:
      'Take realistic timed exams or complete institutional assignments on fair, locked-in exam papers with transparent scoring and human evaluation authority.',
    icon: ClipboardList,
    accentClass:
      'bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary-ink)]',
  },
  {
    step: '03',
    title: 'Diagnose & Master',
    subtitle: 'Error Notebook to Targeted Revision',
    description:
      'Every wrong answer and weak topic flows straight into your Error Notebook, scheduling focused follow-up practice until mastery sticks.',
    icon: RefreshCw,
    accentClass:
      'bg-[var(--color-brand-accent-subtle)] text-[var(--color-brand-accent-ink)]',
  },
] as const;

export function WorkflowLoopSection() {
  return (
    <section
      id="workflow"
      aria-labelledby="workflow-heading"
      className="border-b border-[var(--color-divider)] bg-[var(--color-surface)] py-14 sm:py-20"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[var(--color-brand-primary-ink)]">
            How Study Buddy works
          </p>
          <h2
            id="workflow-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl"
          >
            One connected loop from first plan to lasting mastery
          </h2>
          <p className="mt-3 text-base leading-7 text-[var(--color-text-muted)]">
            Plans inform practice, tests uncover blind spots, and mistakes feed
            directly back into tomorrow&apos;s revision block.
          </p>
        </div>

        <ol className="relative mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <li
                key={item.step}
                className="relative flex flex-col rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] p-6 shadow-[var(--shadow-sm)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] ${item.accentClass}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-[var(--color-text-muted)]">
                    Step {item.step}
                  </span>
                </div>

                <h3 className="mt-5 text-lg font-bold text-[var(--color-text)]">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                  {item.subtitle}
                </p>
                <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)]">
                  {item.description}
                </p>

                {idx < WORKFLOW_STEPS.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 -right-4 hidden h-0.5 w-4 bg-[var(--color-border)] lg:block"
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
