'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface FaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

const PRICING_FAQS: readonly FaqItem[] = [
  {
    id: 'zero-credit-ai',
    question: 'Does using ChatGPT, Gemini, or Claude with Prompt Studio cost credits?',
    answer:
      'No. Generating structured prompts for external AI tools and validating or importing JSON responses into Study Buddy is a core workflow and consumes zero Study Buddy AI credits.',
  },
  {
    id: 'leave-institution',
    question: 'What happens to my personal study plans if I leave a school or coaching institute?',
    answer:
      'Your universal learner account, personal goals, notes, study schedules, bookmarks, and practice history remain yours permanently. Leaving an institution only revokes institutional cohort access.',
  },
  {
    id: 'credits-vs-entitlements',
    question: 'Why are AI credits separated from creator marketplace bundles?',
    answer:
      'Purchasing a creator syllabus or mock test series grants an access entitlement to that specific item. It never drains AI credits, and optional metered AI credits never unlock paid marketplace content without explicit purchase or grant.',
  },
  {
    id: 'launch-pricing',
    question: 'When will final regional subscription prices be published?',
    answer:
      'This page presents the validated launch packaging structure. Final regional pricing tiers, currency localization, and institutional billing details will be published at general availability.',
  },
  {
    id: 'sandbox-explore',
    question: 'Can I explore learner, teacher, institution, and creator workspaces right now?',
    answer:
      'Yes — whenever Interactive Demo Mode is enabled, you can launch any of the 8 role personas in one click with seeded data and switch roles directly from the top bar.',
  },
] as const;

export function PricingFaqAccordion() {
  const [openId, setOpenId] = useState<string | null>(PRICING_FAQS[0]?.id ?? null);

  return (
    <div className="divide-y divide-[var(--color-divider)] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
      {PRICING_FAQS.map((item) => {
        const isOpen = openId === item.id;
        const panelId = `pricing-faq-panel-${item.id}`;
        const triggerId = `pricing-faq-trigger-${item.id}`;
        return (
          <div key={item.id}>
            <h3>
              <button
                id={triggerId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="flex min-h-12 w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-focus)] sm:px-6 sm:text-base motion-reduce:transition-none"
              >
                <span>{item.question}</span>
                {isOpen ? (
                  <ChevronUp
                    className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]"
                    aria-hidden="true"
                  />
                ) : (
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            </h3>
            {isOpen ? (
              <div
                id={panelId}
                role="region"
                aria-labelledby={triggerId}
                className="border-t border-[var(--color-divider)] bg-[var(--color-bg)] px-5 py-4 text-sm leading-6 text-[var(--color-text-muted)] sm:px-6"
              >
                {item.answer}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
