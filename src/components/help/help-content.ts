import type { TourId } from '@/components/onboarding/types';

export type HelpCategoryId =
  | 'getting_started'
  | 'external_ai_and_imports'
  | 'planning_and_mastery'
  | 'assessments_and_exams'
  | 'institutions_and_creators';

export interface HelpCategoryOption {
  readonly id: HelpCategoryId;
  readonly label: string;
  readonly description: string;
}

export interface ContextualRouteGuide {
  readonly path: string;
  readonly title: string;
  readonly eyebrow: string;
  readonly summary: string;
  readonly quickSteps: readonly string[];
  readonly keyRule: string;
  readonly relatedTourId?: TourId;
  readonly relatedArticleSlugs: readonly string[];
}

export interface HelpArticleSection {
  readonly heading: string;
  readonly body: string;
  readonly checklist?: readonly string[];
}

export interface HelpArticle {
  readonly slug: string;
  readonly title: string;
  readonly category: HelpCategoryId;
  readonly audienceRoles: readonly string[];
  readonly readMinutes: number;
  readonly summary: string;
  readonly keywords: readonly string[];
  readonly filename: string;
  readonly sections: readonly HelpArticleSection[];
}

export type SampleTemplateKind = 'json' | 'prompt';

export interface SampleTemplate {
  readonly id: string;
  readonly title: string;
  readonly kind: SampleTemplateKind;
  readonly badge: string;
  readonly filename: string;
  readonly mimeType: string;
  readonly summary: string;
  readonly targetHref: string;
  readonly targetLabel: string;
  readonly secondaryHref?: string;
  readonly secondaryLabel?: string;
  readonly keywords: readonly string[];
  readonly content: string;
}

export interface KeyboardShortcutEntry {
  readonly keys: string;
  readonly scope: string;
  readonly action: string;
  readonly note: string;
}

export const HELP_CATEGORIES: readonly HelpCategoryOption[] = [
  {
    id: 'getting_started',
    label: 'Getting Started',
    description: 'Universal accounts, concurrent roles, navigation, and shortcuts.',
  },
  {
    id: 'external_ai_and_imports',
    label: 'External AI & Imports',
    description:
      'Zero-credit Prompt Studio recipes, syllabus verification, book mapping, and JSON staging.',
  },
  {
    id: 'planning_and_mastery',
    label: 'Planning & Mastery',
    description:
      'Living schedules, source update protection, calendar sync, and Error Notebook proposals.',
  },
  {
    id: 'assessments_and_exams',
    label: 'Assessments & Exams',
    description:
      'Question banks, immutable test snapshots, timed exams, and human-first grading.',
  },
  {
    id: 'institutions_and_creators',
    label: 'Institutions & Creators',
    description:
      'Tenant isolation, selective distribution, marketplace bundles, and ADR-0009 entitlements.',
  },
] as const;

export const HELP_ARTICLES: readonly HelpArticle[] = [
  {
    slug: 'quick-start-universal-account',
    title: 'Getting Started: One Universal Account & Role Workspaces',
    category: 'getting_started',
    audienceRoles: ['Independent Learner', 'Student', 'Teacher', 'Creator', 'Guardian'],
    readMinutes: 4,
    summary:
      'Understand how Study Buddy unites personal learning tools with optional institution, creator, and operator roles on one universal account.',
    keywords: [
      'universal account',
      'roles',
      'getting started',
      'personal workspace',
      'privacy',
      'wizard',
      'navigation',
    ],
    filename: 'study-buddy-quick-start-universal-account.md',
    sections: [
      {
        heading: 'One Account, Concurrent Roles',
        body: 'You never need separate logins when studying independently, attending a coaching batch, teaching a cohort, or publishing community study packs. Role-adaptive navigation exposes only the workspace groups relevant to your active roles.',
        checklist: [
          'Personal Today Hub, Goals, Notes, Bookmarks, and Study Planner remain owned by your universal account.',
          'Institutional cohorts and academic assignments stay separated by explicit tenant boundaries.',
          'Leaving an institution revokes cohort membership without deleting your personal study history.',
        ],
      },
      {
        heading: 'Fast Orientation Loop',
        body: 'Use the 60-Second Setup Wizard to highlight starter tracks for your primary objective, or launch interactive Spotlight Tours from the topbar Guide (?) menu or Command Palette (Cmd/Ctrl+K).',
        checklist: [
          'Press Cmd+K (Mac) or Ctrl+K (Windows/Linux) to jump to any workspace.',
          'Use Guide -> Page Guide (This Screen) for quick rules specific to the route you have open.',
          'Customise brand colours and dark mode anytime in Theme Studio (/theme).',
        ],
      },
    ],
  },
  {
    slug: 'zero-credit-prompt-studio-workflow',
    title: 'Zero-Credit External-AI Prompt Studio & Batch Generation Guide',
    category: 'external_ai_and_imports',
    audienceRoles: ['Independent Learner', 'Teacher', 'Creator'],
    readMinutes: 5,
    summary:
      'Use your own ChatGPT, Gemini, or Claude workspace to build structured schema v1.0.0 JSON syllabuses, mappings, question batches, and study plans with zero Study Buddy AI credits.',
    keywords: [
      'prompt studio',
      'zero credit',
      'external ai',
      'chatgpt',
      'gemini',
      'claude',
      'batching',
      'continuation',
    ],
    filename: 'study-buddy-zero-credit-prompt-studio-guide.md',
    sections: [
      {
        heading: 'Zero Study Buddy Credits Consumed',
        body: 'External-AI Prompt Studio formats deterministic, schema-constrained instructions that you copy and run inside an external assistant you already have access to. Copying prompts or importing validated JSON never spends metered Study Buddy AI credits.',
        checklist: [
          'Pick a task type in /app/prompt-studio (Syllabus Extraction, Book Mapping, Study Plan Draft, or Batch Continuation).',
          'Paste authentic source notes, table of contents excerpts, or past outlines rather than asking the model to invent official facts.',
          'Copy the generated prompt or download it as UTF-8 text.',
        ],
      },
      {
        heading: 'Batching Large Textbooks Without Duplicates',
        body: 'Large reference books or 6-level syllabuses often hit response truncation in one turn. Split extraction into 10–25 item batches and resume using exact chapter/section markers.',
        checklist: [
          'Specify batchSize (for example 15 or 20 topics) before copying the prompt.',
          'Use continuationHint such as "Resume after Chapter 5 Section 5.2" on follow-up turns.',
          'Validate each batch separately inside /app/imports so duplicate headings are caught cleanly.',
        ],
      },
    ],
  },
  {
    slug: 'syllabus-extraction-and-book-mapping',
    title: 'Syllabus Extraction, Book Editions & Topic Resource Mapping',
    category: 'external_ai_and_imports',
    audienceRoles: ['Independent Learner', 'Student', 'Teacher', 'Creator'],
    readMinutes: 5,
    summary:
      'Build 6-level syllabus trees, pin exact textbook editions without fabricated page numbers, and link one resource across multiple syllabus topics without duplicating files.',
    keywords: [
      'syllabus',
      'book mapping',
      'edition',
      'page reference',
      'principle 15',
      'resources',
      'verification',
    ],
    filename: 'study-buddy-syllabus-extraction-book-mapping.md',
    sections: [
      {
        heading: 'Principle 15: Anti-Fabrication & Provenance',
        body: 'Study Buddy enforces strict provenance on syllabuses and book mappings. AI-generated or manually imported structures start as "ai_generated_unverified" or "imported_unverified" and never claim "officially_verified" without verified non-AI evidence.',
        checklist: [
          'Always record issuer_authority, applicable_year, and source_reference in metadata.',
          'Keep page_reference as null whenever a chapter mapping is inferred without an exact page index.',
          'Review confidence labels ("high", "medium", "low", "uncertain") before adopting topics.',
        ],
      },
      {
        heading: 'Reusable Resource Library Without Duplication',
        body: 'Store a textbook, PDF sheet, or video lecture once inside /app/resources and attach it to multiple syllabus nodes via topic mappings. Resources keep their own explicit visibility and access policy (private by default).',
        checklist: [
          'Reference local filenames with media_filename rather than embedding large base64 blobs in JSON.',
          'Updating notes or tags on a canonical resource updates every linked topic view cleanly.',
        ],
      },
    ],
  },
  {
    slug: 'json-import-validation-and-staging',
    title: 'JSON Import Centre: Validation, Ambiguity Checks & Draft Approval',
    category: 'external_ai_and_imports',
    audienceRoles: ['Independent Learner', 'Teacher', 'Creator'],
    readMinutes: 4,
    summary:
      'See how the 6-stage import validator checks JSON v1.0.0 payloads, preserves unrecognized fields safely, and stages drafts without touching live schedules or tests.',
    keywords: [
      'json',
      'import centre',
      'validation',
      'schema_version',
      'draft',
      'unsupportedFields',
      'materialize',
    ],
    filename: 'study-buddy-json-import-validation-staging.md',
    sections: [
      {
        heading: 'Six-Stage Deterministic Validation Pipeline',
        body: 'Every JSON paste or .json upload in /app/imports passes through Syntax -> Schema Version (1.0.0) -> Required Fields -> Reference & Base64 Safety -> Duplicate Detection -> Business Rules.',
        checklist: [
          'Missing or unsupported schema_version stops staging with actionable line-level messages.',
          'Study plans must include status: "draft" and auto_schedule: false.',
          'Any extra metadata keys appear as warnings under unsupportedFields and are preserved inside rawInputSnapshot rather than silently discarded.',
        ],
      },
      {
        heading: 'Stage, Approve, Materialise',
        body: 'Validating stages a job ("validated_draft" or "rejected_invalid"). Only the owning user (or authorised tenant staff) can explicitly approve and materialise a draft into personal workspace entities.',
      },
    ],
  },
  {
    slug: 'living-study-planner-and-error-notebook',
    title: 'Living Study Planner, Source Updates & Error Notebook Loop',
    category: 'planning_and_mastery',
    audienceRoles: ['Independent Learner', 'Student', 'Teacher'],
    readMinutes: 6,
    summary:
      'Adopt published study plans as personal copies protected against silent overwrites, compare schedule coverage vs. measured mastery, and convert exam mistakes into approval-gated revision blocks.',
    keywords: [
      'planner',
      'schedule',
      'pendingSourceUpdate',
      'calendar sync',
      'error notebook',
      'adaptive proposals',
      'mastery',
    ],
    filename: 'study-buddy-living-planner-error-notebook.md',
    sections: [
      {
        heading: 'Derived Schedules Never Silently Overwrite',
        body: 'A published study plan is a template source. When you adopt a plan in /app/planner, Study Buddy creates your own PersonalPlanInstance. If the author publishes a newer version, you inspect pending diffs and choose "Accept & merge" or "Keep my schedule".',
        checklist: [
          'Completed checkmarks and custom learner edits remain protected.',
          'Study Buddy’s internal calendar stays the single source of truth even when connected to Google Calendar adapters.',
        ],
      },
      {
        heading: 'Coverage vs. Measured Mastery & Error Notebook',
        body: 'Completing scheduled reading increases Schedule Coverage %. Measured Mastery % in /app/progress only moves from released assessment scores. Mistake reflections in the 7-category Error Notebook propose recovery sessions that wait for your explicit approval.',
        checklist: [
          'Topics scoring below 70% surface automatically under Weak Topics (< 70%).',
          'Accepting a proposal schedules a personal revision block without duplicating prior sessions.',
        ],
      },
    ],
  },
  {
    slug: 'question-authoring-and-immutable-tests',
    title: 'Question Authoring, Rubrics, Difficulty & Immutable Exam Snapshots',
    category: 'assessments_and_exams',
    audienceRoles: ['Teacher', 'Evaluator', 'Creator', 'Independent Learner'],
    readMinutes: 6,
    summary:
      'Author questions across 15 supported formats, publish write-once test snapshots that preserve historical integrity, enforce server-authoritative timers, and keep human marks safe from AI overwrite.',
    keywords: [
      'question bank',
      'test builder',
      'immutable snapshot',
      'exam delivery',
      'timer',
      'human marks',
      'rankings',
    ],
    filename: 'study-buddy-question-authoring-immutable-tests.md',
    sections: [
      {
        heading: 'Versioned Questions & Immutable Published Tests',
        body: 'Revising a question in /app/question-bank preserves prior version snapshots. Publishing a test in /app/tests freezes an immutable PublishedTestSnapshot so candidate attempts remain reproducible even if question banks evolve later.',
        checklist: [
          'Use Candidate-Safe Preview in Test Builder to verify keys, rubrics, and explanations remain stripped before start.',
          'Separate discoverability (public, institution, private) from access/entitlement policy.',
        ],
      },
      {
        heading: 'Exam Integrity, Human-First Grading & Rankings',
        body: 'Examination mode in /app/exams runs server-authoritative clocks (without extending deadlines on reconnect) and hides answer keys until release. AI rubric suggestions never overwrite human examiner overrides, and only a candidate’s first eligible attempt governs official rankings.',
      },
    ],
  },
  {
    slug: 'institutional-cohorts-and-privacy',
    title: 'Institutions, Selective Distribution & Personal Data Separation',
    category: 'institutions_and_creators',
    audienceRoles: ['Student', 'Teacher', 'Institution Admin', 'Guardian'],
    readMinutes: 5,
    summary:
      'Manage cohorts, distribute assignments selectively to targets, and enforce strict boundaries between institutional academic records and learners’ private personal notes.',
    keywords: [
      'institution',
      'tenant',
      'cohort',
      'assignment',
      'consent',
      'guardian',
      'privacy',
      'personal notes',
    ],
    filename: 'study-buddy-institutional-cohorts-privacy.md',
    sections: [
      {
        heading: 'Strict Tenant & Role Isolation',
        body: 'Joining an institution does not make a member an admin (`membership !== admin`), and institution staff never gain automatic visibility into learners’ personal Study Notes, Goals, Bookmarks, or Error Notebook reflections.',
        checklist: [
          'Distribute assignments, notices, and live sessions to targeted cohorts or learners rather than indiscriminately broadcasting.',
          'Learners manage explicit, revocable institution sharing consents in /app/institutions.',
        ],
      },
      {
        heading: 'Guardian & Non-Destructive Exit Rules',
        body: 'Class 12 and below guardian supervision (ADR-0008) stays fail-closed without legal sign-off and strictly excludes private notes and unsubmitted practice drafts. Leaving or archiving an institution preserves the learner’s universal account and personal data.',
      },
    ],
  },
  {
    slug: 'creator-marketplace-and-entitlements',
    title: 'Creator Publishing, Bundles & Per-Item Access Entitlements',
    category: 'institutions_and_creators',
    audienceRoles: ['Creator', 'Independent Learner', 'Institution Admin'],
    readMinutes: 5,
    summary:
      'Publish verified study packs, configure free/invite/paid access models cleanly, and understand why ADR-0009 keeps every unlocked resource strictly non-transitive.',
    keywords: [
      'creator',
      'marketplace',
      'discover',
      'checkout',
      'entitlements',
      'adr-0009',
      'payouts',
      'non-transitive',
    ],
    filename: 'study-buddy-creator-marketplace-entitlements.md',
    sections: [
      {
        heading: 'Discoverability Is Separate From Access Entitlement',
        body: 'A listing or bundle visible in /app/discover displays public preview metadata while gating full test attempts, syllabus downloads, or live replays through central EntitlementService (ADR-0009) grants.',
        checklist: [
          'Unlocking a study plan never auto-unlocks a linked paid mock test or paid PDF resource unless explicitly granted.',
          'Verified creator reviews accept submissions only from users holding eligible access.',
        ],
      },
      {
        heading: 'Orders, Refunds & Creator Revenue Ledgers',
        body: 'Purchase orders in /app/checkout create immutable ledger entries and idempotent entitlement grants; refunds immediately revoke linked entitlements. Creators track settlements and coupons in /app/creator/payouts with zero buyer PII exposure.',
      },
    ],
  },
] as const;

export const CONTEXTUAL_ROUTE_GUIDES: readonly ContextualRouteGuide[] = [
  {
    path: '/app',
    title: 'Today Hub & Personal Overview Guide',
    eyebrow: 'My Learning · Personal Workspace',
    summary:
      'Your daily command center combining scheduled focus blocks, personal goals, upcoming deadlines, and private notes in one calm surface.',
    quickSteps: [
      'Check planned focus blocks vs. completed sessions at the top KPI strip.',
      'Use Quick Actions to jump straight into Study Planner, Progress & Mastery, Prompt Studio, or Exams.',
      'Capture personal goals or private notes — institutions and guardians never see personal scratchpads.',
    ],
    keyRule:
      'Universal account ownership: your personal goals, notes, bookmarks, and history belong solely to you and survive leaving any institution.',
    relatedTourId: 'today_hub',
    relatedArticleSlugs: [
      'quick-start-universal-account',
      'living-study-planner-and-error-notebook',
    ],
  },
  {
    path: '/app/planner',
    title: 'Living Study Planner Guide',
    eyebrow: 'My Learning · Schedule & Error Loop',
    summary:
      'Organise personal or adopted study plans, log session completion, review pending source updates, sync calendars, and act on Error Notebook proposals.',
    quickSteps: [
      'Compare Schedule Coverage % against Measured Mastery % before adding hours.',
      'Use New Study Plan or Add Task drawers for focused authoring without scrolling walls of forms.',
      'Open Source Updates or Error Notebook & Proposals to explicitly accept/reject changes.',
    ],
    keyRule:
      'Zero silent overwrites: author updates to adopted study plans always wait in review until you choose Accept & merge or Keep my schedule.',
    relatedTourId: 'study_planner',
    relatedArticleSlugs: [
      'living-study-planner-and-error-notebook',
      'json-import-validation-and-staging',
    ],
  },
  {
    path: '/app/progress',
    title: 'Progress & Learning Loop Guide',
    eyebrow: 'Assessments & Mastery · Diagnostics',
    summary:
      'Track the gap between planned study coverage and verified exam performance across Practice and Examination modes.',
    quickSteps: [
      'Compare Dual Rings side-by-side: Schedule Coverage vs. Released Assessment Mastery.',
      'Filter Topic Mastery below the 70% threshold to isolate weak areas.',
      'Sync newly released evaluations to generate Error Notebook links and approval-gated revision blocks.',
    ],
    keyRule:
      'Assessment integrity: Measured Mastery never reads unreleased exam keys and keeps self-reported study completion strictly separate.',
    relatedTourId: 'assessment_mastery',
    relatedArticleSlugs: [
      'living-study-planner-and-error-notebook',
      'question-authoring-and-immutable-tests',
    ],
  },
  {
    path: '/app/syllabus',
    title: 'Syllabus Tree & Provenance Guide',
    eyebrow: 'My Learning · Curriculum Structure',
    summary:
      'Create, version, search, and audit 6-level syllabuses with transparent verification provenance across subjects, units, topics, and objectives.',
    quickSteps: [
      'Browse Subject -> Unit -> Topic -> Subtopic hierarchy in the master-detail tree.',
      'Filter by keyword across titles, codes, or objectives and use Reset filters anytime.',
      'Import AI-extracted syllabuses as unverified drafts and upgrade status only with verified evidence.',
    ],
    keyRule:
      'Principle 15 verification guard: imported or AI-generated syllabuses stay marked unverified until official source evidence is verified.',
    relatedArticleSlugs: [
      'syllabus-extraction-and-book-mapping',
      'zero-credit-prompt-studio-workflow',
    ],
  },
  {
    path: '/app/resources',
    title: 'Resource Library & Topic Mapping Guide',
    eyebrow: 'My Learning · Study Materials',
    summary:
      'Maintain one canonical library of books, PDFs, links, and videos mapped across multiple syllabus topics without duplicate uploads.',
    quickSteps: [
      'Filter materials by keyword, media kind, or syllabus topic chips.',
      'Attach one canonical resource to multiple topics or subtopics via topic mappings.',
      'Keep private materials restricted unless you deliberately grant access or publish via Creator Studio.',
    ],
    keyRule:
      'Non-transitive ADR-0009 access: referencing a paid resource in a public syllabus never automatically unlocks the file for unlicensed users.',
    relatedArticleSlugs: [
      'syllabus-extraction-and-book-mapping',
      'creator-marketplace-and-entitlements',
    ],
  },
  {
    path: '/app/prompt-studio',
    title: 'Zero-Credit Prompt Studio Guide',
    eyebrow: 'External AI · 0 Study Buddy Credits',
    summary:
      'Generate strict schema v1.0.0 prompts to run inside your own ChatGPT, Gemini, or Claude sessions without spending metered platform credits.',
    quickSteps: [
      'Pick a task kind (Syllabus, Book Mapping, Study Plan Draft, or Batch Continuation).',
      'Fill subject, edition, batch size, or continuation hints and paste your source text.',
      'Copy or download the prompt, run it externally, then validate the JSON result in /app/imports.',
    ],
    keyRule:
      'Zero credits consumed: copying external prompts and importing validated JSON drafts never deducts Study Buddy AI inference credits.',
    relatedTourId: 'prompt_studio',
    relatedArticleSlugs: [
      'zero-credit-prompt-studio-workflow',
      'json-import-validation-and-staging',
    ],
  },
  {
    path: '/app/imports',
    title: 'JSON Import Centre Guide',
    eyebrow: 'External AI · Schema Validation & Staging',
    summary:
      'Validate JSON v1.0.0 artifacts across 6 safety stages, inspect preserved unsupported fields, approve valid jobs, and materialise personal drafts.',
    quickSteps: [
      'Paste JSON or upload a .json file (or grab a starter template from /app/help?tab=templates).',
      'Inspect stage-by-stage validation issues and preserved unsupportedFields warnings.',
      'Approve valid drafts, then click Materialise into Drafts without auto-publishing or auto-scheduling.',
    ],
    keyRule:
      'Draft-only safety: imported study plans require status="draft" and auto_schedule=false, and unknown keys stay preserved in raw snapshots.',
    relatedArticleSlugs: [
      'json-import-validation-and-staging',
      'zero-credit-prompt-studio-workflow',
    ],
  },
  {
    path: '/app/exams',
    title: 'Exams, Practice & Revision Runner Guide',
    eyebrow: 'Assessments · Delivery Engine',
    summary:
      'Enter waiting lobbies, complete timed examinations backed by server-authoritative clocks, or drill topics with immediate explanations in Practice mode.',
    quickSteps: [
      'Check attempt mode before starting: Examination vs. Practice vs. Revision.',
      'Respect sectional lock-on-exit rules and use the Question Palette to jump across items.',
      'Save answers incrementally; submit explicitly or let the server grace timer close expired runs cleanly.',
    ],
    keyRule:
      'First-attempt ranking governance & zero leakage: answer keys remain sealed during timed exams, and disconnecting never extends official deadlines.',
    relatedTourId: 'assessment_mastery',
    relatedArticleSlugs: [
      'question-authoring-and-immutable-tests',
      'living-study-planner-and-error-notebook',
    ],
  },
  {
    path: '/app/results',
    title: 'Results, Examiner Review & Rankings Guide',
    eyebrow: 'Assessments · Evaluation & Analytics',
    summary:
      'Inspect released scorecards, AI vs. human rubric evaluations, recalculation history, and first-eligible-attempt official rankings.',
    quickSteps: [
      'View topic breakdowns and response review only after official evaluation release.',
      'Authorized examiners record human overrides without AI suggestions ever overwriting them.',
      'Explore Official Rankings where visibility and minimum participant thresholds are satisfied.',
    ],
    keyRule:
      'Human-first evaluation: AI rubric output is advisory only and can never silently overwrite a human examiner’s score or feedback.',
    relatedArticleSlugs: [
      'question-authoring-and-immutable-tests',
      'living-study-planner-and-error-notebook',
    ],
  },
  {
    path: '/app/question-bank',
    title: 'Question Bank Authoring Guide',
    eyebrow: 'Assessments · Reusable Item Engine',
    summary:
      'Author questions across 15 objective, descriptive, case-study, and media formats, stage Prompt Studio question batches, and track immutable revisions.',
    quickSteps: [
      'Select or create a scoped bank (Personal, Institution, Community, or Verified).',
      'Author items with structured options, numerical tolerances, or descriptive rubrics.',
      'Revising a published question spawns a new snapshot version so live tests never break.',
    ],
    keyRule:
      'Write-once item versioning: editing a question never mutates snapshots already frozen inside published tests.',
    relatedArticleSlugs: [
      'question-authoring-and-immutable-tests',
      'json-import-validation-and-staging',
    ],
  },
  {
    path: '/app/tests',
    title: 'Test Builder & Snapshot Publishing Guide',
    eyebrow: 'Assessments · Test Configuration',
    summary:
      'Assemble sections, configure overall or sectional timing, run Candidate-Safe Preview, and publish immutable test snapshots.',
    quickSteps: [
      'Add sections and map approved Question Bank items with per-test mark overrides.',
      'Open Candidate-Safe Preview to confirm keys, rubrics, and explanations are stripped.',
      'Publish a version snapshot cleanly separating discoverability from entitlement policy.',
    ],
    keyRule:
      'Immutable test snapshots: publishing writes a frozen snapshot; candidate previews never expose answer keys or rubrics.',
    relatedArticleSlugs: [
      'question-authoring-and-immutable-tests',
      'creator-marketplace-and-entitlements',
    ],
  },
  {
    path: '/app/discover',
    title: 'Community & Marketplace Discovery Guide',
    eyebrow: 'Marketplace · Storefront & Reviews',
    summary:
      'Browse public, unlisted, invite-only, or institutional study packs, check verified creator badges, and read eligible-user reviews.',
    quickSteps: [
      'Filter listings by visibility, category, and access model before opening previews.',
      'Claim free/invite study packs directly or route paid bundles through /app/checkout.',
      'Submit reviews only after holding verified access to the package.',
    ],
    keyRule:
      'Entitlement & preview isolation: unlisted tokens stay private to owners, and reviews require verified access.',
    relatedArticleSlugs: [
      'creator-marketplace-and-entitlements',
      'syllabus-extraction-and-book-mapping',
    ],
  },
  {
    path: '/app/checkout',
    title: 'Checkout, Subscriptions & Ledger Guide',
    eyebrow: 'Commerce · Entitlements & Billing',
    summary:
      'Complete bundle checkouts, apply creator coupons, manage subscription plans, and verify ledger status and ADR-0009 entitlements.',
    quickSteps: [
      'Verify line items, coupon discounts, and gateway readiness before confirming checkout.',
      'Note that content entitlements, subscription AI credits, and zero-credit Prompt Studio stay decoupled.',
      'Refunds or chargebacks are idempotent and revoke linked resource access immediately.',
    ],
    keyRule:
      'ADR-0010 financial & entitlement boundary: payment gateways fail closed when unconfigured; refunds immediately revoke granted entitlements.',
    relatedArticleSlugs: [
      'creator-marketplace-and-entitlements',
      'zero-credit-prompt-studio-workflow',
    ],
  },
  {
    path: '/app/creator',
    title: 'Creator Studio Publishing Guide',
    eyebrow: 'Marketplace · Authoring & Analytics',
    summary:
      'Manage your public creator profile, publish syllabuses/tests/revision bundles, inspect zero-PII metrics, and handle access invites.',
    quickSteps: [
      'Maintain your creator profile handle and clear non-misleading Principle 15 descriptions.',
      'Set visibility independently from pricing/access mode via Progressive Drawers.',
      'Inspect aggregated enrolment and completion analytics with zero learner PII exposure.',
    ],
    keyRule:
      'Owner-only zero-PII analytics: creators see aggregate performance and revenue metrics without exposing individual learners’ private study data.',
    relatedArticleSlugs: [
      'creator-marketplace-and-entitlements',
      'question-authoring-and-immutable-tests',
    ],
  },
  {
    path: '/app/creator/payouts',
    title: 'Creator Payouts & Revenue Ledger Guide',
    eyebrow: 'Commerce · Settlements & Coupons',
    summary:
      'Review gross vs. net INR settlement balances, create promotional coupons, and request idempotent payouts.',
    quickSteps: [
      'Check Available Balance against Pending Hold before initiating a payout request.',
      'Track double-entry ledger settlements, platform fees, and coupon usage cleanly.',
      'Ensure payment adapter readiness before live production disbursements.',
    ],
    keyRule:
      'Append-only financial ledger: payout balances reconcile every order, fee, coupon discount, and refund without discrepancies.',
    relatedArticleSlugs: ['creator-marketplace-and-entitlements'],
  },
  {
    path: '/app/institutions',
    title: 'Institutions, Cohorts & Consent Guide',
    eyebrow: 'Institution & Live · Tenant Separation',
    summary:
      'Manage scoped institutional memberships, cohort rosters, selective distributions, and explicit learner data-sharing consents.',
    quickSteps: [
      'Switch between authorized institution tenants using the workspace context selector.',
      'Publish assignments or notices selectively to target cohorts rather than all users.',
      'Learners control explicit consent toggles and retain full personal data upon leaving.',
    ],
    keyRule:
      'Strict tenant & privacy separation: institutional membership never grants admin privileges or access to learners’ personal Study Notes.',
    relatedArticleSlugs: [
      'institutional-cohorts-and-privacy',
      'quick-start-universal-account',
    ],
  },
  {
    path: '/app/assignments',
    title: 'Academic Assignments & Grading Guide',
    eyebrow: 'Institution & Live · Cohort Delivery',
    summary:
      'Distribute targeted assignments to cohorts, accept multi-modal submissions, and record transparent faculty evaluations.',
    quickSteps: [
      'Teachers target specific cohorts and due windows without mutating students’ personal plans.',
      'Students submit text, file, or test-linked responses within authorized tenant boundaries.',
      'Grades and feedback stay scoped to the institution cohort.',
    ],
    keyRule:
      'Non-destructive schedule protection: cohort assignments never overwrite a student’s personal Study Planner schedule.',
    relatedArticleSlugs: [
      'institutional-cohorts-and-privacy',
      'living-study-planner-and-error-notebook',
    ],
  },
  {
    path: '/app/live',
    title: 'Live Learning Sessions & Recordings Guide',
    eyebrow: 'Institution & Live · ADR-0012',
    summary:
      'Join authorized live cohort sessions, record attendance, share attachments, and access entitlement-gated session recordings.',
    quickSteps: [
      'Verify targeting and ADR-0009 entitlement eligibility before generating a live join link.',
      'Hosts manage session lifecycle transitions, capacity limits, and revocable recording links.',
      'External join/recording URLs enforce strict HTTPS and SSRF safeguards.',
    ],
    keyRule:
      'ADR-0012 provider & entitlement boundary: directory views never leak private join/recording URLs to unauthorized callers.',
    relatedArticleSlugs: [
      'institutional-cohorts-and-privacy',
      'creator-marketplace-and-entitlements',
    ],
  },
  {
    path: '/app/developers',
    title: 'Developer Portal, OAuth PKCE & Webhooks Guide',
    eyebrow: 'Platform & API · ADR-0011',
    summary:
      'Register developer applications, rotate hashed API credentials, configure OAuth 2.0 PKCE (S256), and inspect signed webhook deliveries.',
    quickSteps: [
      'Create apps scoped strictly within the 13 allowed non-admin public API scopes.',
      'Copy one-time client secrets or API keys immediately at creation time (stored hashed).',
      'Verify HMAC-SHA256 signatures and monitor rate limits / monthly usage quotas.',
    ],
    keyRule:
      'Zero-plaintext storage: secrets and tokens are SHA-256 hashed server-side; admin/operator privileges are never exposed via public OAuth scopes.',
    relatedArticleSlugs: ['quick-start-universal-account'],
  },
  {
    path: '/app/integrations',
    title: 'DD-oodle & Partner Integrations Guide',
    eyebrow: 'Platform & API · Coaching Ecosystem',
    summary:
      'Connect institution tenants with DD-oodle and external coaching portals using single-use hashed SSO handshakes and consent-intersected reporting.',
    quickSteps: [
      'Require both active institution_admin authority and pilot consent before binding.',
      'Link external users to existing universal accounts without creating duplicate user IDs.',
      'Audit selective dispatches and webhook health events without exposing private learner notes.',
    ],
    keyRule:
      'Consent-intersected reporting: partner integrations can only read data explicitly shared by both tenant policy and learner consent.',
    relatedArticleSlugs: ['institutional-cohorts-and-privacy'],
  },
  {
    path: '/app/platform-ops',
    title: 'Platform Ops, SLOs & Privacy Lifecycle Guide',
    eyebrow: 'Platform Operations · ADR-0013',
    summary:
      'Monitor platform health, request self-service personal data exports or erasure jobs, and verify operator-gated SLOs, feature flags, and release gates.',
    quickSteps: [
      'All learners can inspect safe runtimeMode status and submit personal privacy lifecycle requests.',
      'Operator governance actions (kill switches, incident timelines, DR drills) stay hidden and 403-blocked for non-operators.',
      'Release readiness evaluates all 8 fail-closed gates before authorizing production launch.',
    ],
    keyRule:
      'Fail-closed ADR-0013 governance: non-operators never receive internal operator arrays, secrets, or release-gate override capability.',
    relatedArticleSlugs: [
      'quick-start-universal-account',
      'institutional-cohorts-and-privacy',
    ],
  },
  {
    path: '/app/account',
    title: 'Account, Roles & Security Preferences Guide',
    eyebrow: 'Platform & Account · Universal Identity',
    summary:
      'Review concurrent roles, synchronise personal theme preferences across sessions, inspect guardian supervision posture, and manage active sign-in.',
    quickSteps: [
      'Update display name, locale, and timezone stored on your universal account profile.',
      'Verify active scoped roles (independent learner, student, teacher, creator, operator).',
      'Inspect fail-closed Class 12 & below guardian supervision notice and session controls.',
    ],
    keyRule:
      'Client claims are untrusted: displayed role badges reflect server-verified session grants and memberships only.',
    relatedArticleSlugs: [
      'quick-start-universal-account',
      'institutional-cohorts-and-privacy',
    ],
  },
  {
    path: '/app/help',
    title: 'In-App Help Center & Templates Hub Guide',
    eyebrow: 'Help & Tutorials · Guides & Starters',
    summary:
      'Search Blueprint guides, open distraction-free readers with Markdown download/print controls, copy JSON v1.0.0 starters, and replay interactive tours.',
    quickSteps: [
      'Filter guides by keyword or category on Tutorials & Guides, then Download .md or Print.',
      'Switch to Sample Templates to copy or download schema-valid JSON & 0-credit Prompt recipes.',
      'Check Keyboard Shortcuts for Cmd/Ctrl+K navigation and reduced-motion accessibility links.',
    ],
    keyRule:
      'All sample templates obey schema_version 1.0.0, Principle 15 verification defaults, and draft-only non-auto-scheduling safeguards.',
    relatedArticleSlugs: [
      'quick-start-universal-account',
      'zero-credit-prompt-studio-workflow',
      'json-import-validation-and-staging',
    ],
  },
  {
    path: '/app/goals',
    title: 'Personal Goals Guide',
    eyebrow: 'My Learning · Targets & Milestones',
    summary:
      'Set personal learning targets, adjust target dates, and track milestone completion strictly within your private learner space.',
    quickSteps: [
      'Add personal study goals tailored to exams, syllabuses, or skill tracks.',
      'Adjust status and progress percentages directly without affecting institution rosters.',
    ],
    keyRule:
      'Personal goals are 100% private to your universal account and remain intact across institutional transitions.',
    relatedArticleSlugs: ['quick-start-universal-account'],
  },
  {
    path: '/app/notes',
    title: 'Private Study Notes Guide',
    eyebrow: 'My Learning · Personal Reflections',
    summary:
      'Author personal revision summaries and reflections linked to topics without exposing them to teachers, institutions, or guardians.',
    quickSteps: [
      'Search notes by keyword or topic tag.',
      'Capture formulas, mistakes, and short recall summaries safely.',
    ],
    keyRule:
      'Private by design: Study Notes are strictly excluded from institutional reports and guardian supervision views (ADR-0008).',
    relatedArticleSlugs: ['institutional-cohorts-and-privacy'],
  },
  {
    path: '/app/bookmarks',
    title: 'Bookmarks & Saved References Guide',
    eyebrow: 'My Learning · Quick Recall',
    summary:
      'Save fast pointers to syllabuses, topics, resources, and community packs for daily revision.',
    quickSteps: [
      'Pin high-priority topics or study packs you revisit weekly.',
      'Remove outdated bookmarks anytime without deleting underlying materials.',
    ],
    keyRule:
      'Bookmarking a resource stores a personal reference only and obeys central ADR-0009 access checks on open.',
    relatedArticleSlugs: ['quick-start-universal-account'],
  },
  {
    path: '/app/history',
    title: 'Practice History & Study Log Guide',
    eyebrow: 'My Learning · Activity Ledger',
    summary:
      'Review personal practice sessions, time spent, and study streak continuity over time.',
    quickSteps: [
      'Audit historical study sessions alongside recent exam practice.',
      'Cross-check completed practice duration against Progress & Loop mastery.',
    ],
    keyRule:
      'Your personal practice log remains yours permanently even after leaving an institution or finishing a cohort.',
    relatedArticleSlugs: ['living-study-planner-and-error-notebook'],
  },
] as const;

export const DEFAULT_CONTEXTUAL_GUIDE: ContextualRouteGuide = {
  path: '/app',
  title: 'Study Buddy Workspace Guide',
  eyebrow: 'Universal Learning Platform',
  summary:
    'Navigate across your personal learner tools, assessments, marketplace bundles, and institutional cohorts using one unified shell.',
  quickSteps: [
    'Use the grouped sidebar (or More drawer on mobile) to switch workspaces cleanly.',
    'Press Cmd/Ctrl+K anywhere to search routes, launch the Setup Wizard, or open this Page Guide.',
    'Visit /app/help anytime for downloadable Markdown guides and sample JSON v1.0.0 starters.',
  ],
  keyRule:
    'Your personal goals, notes, study plans, and history always stay separated from institution-owned records and private by default.',
  relatedTourId: 'today_hub',
  relatedArticleSlugs: [
    'quick-start-universal-account',
    'zero-credit-prompt-studio-workflow',
  ],
};

const ROUTE_GUIDE_BY_PATH: ReadonlyMap<string, ContextualRouteGuide> = new Map(
  CONTEXTUAL_ROUTE_GUIDES.map((guide) => [guide.path, guide]),
);

const SAMPLE_SYLLABUS_OBJECT = {
  schema_version: '1.0.0',
  artifact_type: 'syllabus',
  title: 'Class 12 Physics — Core Mechanics & Electromagnetism',
  version_label: 'v1.0-draft',
  metadata: {
    examination: 'Senior Secondary & Competitive Core',
    subject: 'Physics',
    issuer_authority: 'User-Supplied Course Notes',
    applicable_year: '2026',
    source_reference: 'Starter template exported from Study Buddy Help Center',
    ai_generated: true,
    official_evidence_verified: false,
    verification_status: 'ai_generated_unverified',
  },
  subjects: [
    {
      code: 'PHY-12',
      name: 'Physics',
      order: 1,
      units: [
        {
          title: 'Unit 1: Electrostatics & Gauss Law',
          order: 1,
          topics: [
            {
              title: 'Electric Charges, Coulomb Force & Superposition',
              order: 1,
              subtopics: [
                {
                  title: 'Point charges and permittivity in media',
                  order: 1,
                  objectives: [
                    {
                      code: 'PHY-1.1',
                      title: 'Compute vector electrostatic force for multi-charge systems',
                      summary: 'Apply superposition principle with unit vectors.',
                    },
                  ],
                },
              ],
            },
            {
              title: 'Electric Flux & Gauss Law Applications',
              order: 2,
              objectives: [
                {
                  code: 'PHY-1.2',
                  title: 'Derive electric field due to uniform spherical and planar shells',
                },
              ],
            },
          ],
        },
        {
          title: 'Unit 2: Magnetic Effects of Current & Induction',
          order: 2,
          topics: [
            {
              title: 'Biot-Savart Law & Ampere Circuital Law',
              order: 1,
              objectives: [
                {
                  code: 'PHY-2.1',
                  title: 'Determine magnetic field inside a long solenoid and toroid',
                },
              ],
            },
          ],
        },
      ],
    },
  ],
} as const;

const SAMPLE_STUDY_PLAN_OBJECT = {
  schema_version: '1.0.0',
  artifact_type: 'study_plan',
  title: '14-Day Focused Revision Sprint',
  status: 'draft',
  auto_schedule: false,
  metadata: {
    examination: 'Term Mock & Concept Consolidation',
    subject: 'Physics & Calculus Core',
    target_window: '14 days',
    daily_study_minutes: 90,
    source_reference: 'Starter 14-day draft schedule template',
    verification_status: 'draft',
  },
  sessions: [
    {
      title: 'Electrostatics Formula Consolidation & Concept Check',
      syllabus_topic: 'Unit 1: Electrostatics & Gauss Law',
      day_offset: 0,
      estimated_minutes: 60,
      activity_kind: 'revision',
      notes: 'Focus on symmetry conditions in Gauss Law problems.',
    },
    {
      title: 'Timed Numerical Drill — Gauss Law & Flux',
      syllabus_topic: 'Electric Flux & Gauss Law Applications',
      day_offset: 1,
      estimated_minutes: 45,
      activity_kind: 'practice',
      notes: 'Log conceptual errors directly into Error Notebook.',
    },
    {
      title: 'Ampere Circuital Law & Solenoid Derivation Review',
      syllabus_topic: 'Biot-Savart Law & Ampere Circuital Law',
      day_offset: 3,
      estimated_minutes: 60,
      activity_kind: 'study',
      notes: 'Annotate sign conventions for line integrals.',
    },
    {
      title: 'Checkpoint Mini-Assessment & Weak-Topic Triage',
      syllabus_topic: 'Core Mechanics & Electromagnetism',
      day_offset: 6,
      estimated_minutes: 75,
      activity_kind: 'assessment',
      notes: 'Review released scorecard and accept targeted recovery blocks.',
    },
  ],
} as const;

const SAMPLE_QUESTION_BANK_OBJECT = {
  schema_version: '1.0.0',
  source_attribution: 'Study Buddy Help Center Starter Batch',
  questions: [
    {
      question_type: 'single_choice_mcq',
      stem_rich_text:
        'Which physical law relates the closed-loop line integral of magnetic field to the enclosed steady electric current?',
      options: [
        { id: 'opt-a', label: 'A', text: "Ampere's Circuital Law", isCorrect: true },
        { id: 'opt-b', label: 'B', text: "Faraday's Law of Induction", isCorrect: false },
        { id: 'opt-c', label: 'C', text: "Gauss's Law for Magnetism", isCorrect: false },
        { id: 'opt-d', label: 'D', text: 'Coulomb Electrostatic Law', isCorrect: false },
      ],
      answer_key_summary: "A (Ampere's Circuital Law)",
      explanation_rich_text:
        "Ampere's Circuital Law states that the line integral of B·dl around a closed Amperian loop equals mu_0 times enclosed current.",
      marks: 4,
      negative_marks: 1,
      difficulty: 'medium',
      tags: ['electromagnetism', 'ampere-law'],
    },
    {
      question_type: 'numerical',
      stem_rich_text:
        'A capacitor of 4 microfarads is charged to 250 V. Calculate the electrostatic energy stored in millijoules (mJ).',
      answer_key_summary: '125',
      explanation_rich_text:
        'Stored energy U = 0.5 * C * V^2 = 0.5 * 4e-6 * 250^2 = 0.125 J = 125 mJ.',
      marks: 4,
      negative_marks: 0,
      difficulty: 'medium',
      tags: ['capacitance', 'numerical'],
    },
    {
      question_type: 'short_answer',
      stem_rich_text:
        'State the two essential conditions required for total internal reflection at a boundary between two optical media.',
      rubric_text:
        '1 mark: light travels from optically denser medium to optically rarer medium; 1 mark: angle of incidence exceeds critical angle.',
      marks: 2,
      difficulty: 'easy',
      tags: ['optics', 'rubric-sample'],
    },
  ],
} as const;

const SAMPLE_EXTERNAL_PROMPT_TEXT = `You are helping a learner prepare a clean Study Buddy v1.0.0 structured JSON payload (Zero Study Buddy AI credits used).

TASK:
1) Map the supplied textbook chapters to the learner's syllabus topics.
2) Suggest up to 4 draft revision sessions targeting weak topics.

STRICT ACCURACY & SAFETY RULES:
- Output ONLY valid JSON (schema_version: "1.0.0").
- Do NOT invent official board/exam syllabus points beyond the source notes pasted below.
- Keep "verification_status": "ai_generated_unverified" and "official_evidence_verified": false.
- If exact textbook page numbers are NOT explicitly given in the excerpt, set "page_reference": null.
- For study plan drafts, ALWAYS set "status": "draft" and "auto_schedule": false.

REQUIRED BOOK-MAPPING ENVELOPE:
{
  "schema_version": "1.0.0",
  "artifact_type": "book_syllabus_mapping",
  "metadata": {
    "book_title": "<Exact Book Title>",
    "book_edition": "<Edition / Year>",
    "verification_status": "requires_review"
  },
  "mappings": [
    {
      "chapter_title": "<Chapter>",
      "section_title": "<Section or null>",
      "page_reference": null,
      "syllabus_topic": "<Matching Topic>",
      "confidence": "high | medium | low | uncertain"
    }
  ]
}

[PASTE YOUR SOURCE SYLLABUS EXCERPT & BOOK TABLE OF CONTENTS HERE]`;

export const SAMPLE_TEMPLATES: readonly SampleTemplate[] = [
  {
    id: 'sample-syllabus-json',
    title: 'Sample Syllabus JSON (Class 12 Physics Core)',
    kind: 'json',
    badge: 'JSON v1.0.0',
    filename: 'sample-syllabus-v1.json',
    mimeType: 'application/json',
    summary:
      'Schema-valid syllabus tree with subjects, units, topics, subtopics, objectives, and Principle 15 unverified provenance defaults ready to stage in Import Centre.',
    targetHref: '/app/imports',
    targetLabel: 'Open in Import Centre',
    keywords: ['syllabus', 'json', 'v1.0.0', 'physics', 'import', 'principle 15'],
    content: JSON.stringify(SAMPLE_SYLLABUS_OBJECT, null, 2),
  },
  {
    id: 'sample-study-plan-json',
    title: 'Sample Study Plan JSON (14-Day Revision Sprint)',
    kind: 'json',
    badge: 'JSON v1.0.0',
    filename: 'sample-study-plan-v1.json',
    mimeType: 'application/json',
    summary:
      'Draft-only 14-day study schedule enforcing status="draft" and auto_schedule=false with realistic session durations across revision, practice, and assessments.',
    targetHref: '/app/imports',
    targetLabel: 'Open in Import Centre',
    keywords: ['study plan', 'schedule', 'json', 'draft', 'revision', 'sprint'],
    content: JSON.stringify(SAMPLE_STUDY_PLAN_OBJECT, null, 2),
  },
  {
    id: 'sample-question-bank-json',
    title: 'Sample Question Bank Batch JSON (MCQ + Numerical + Rubric)',
    kind: 'json',
    badge: 'Question Batch JSON',
    filename: 'sample-question-bank-batch-v1.json',
    mimeType: 'application/json',
    summary:
      'Three-question mixed batch combining single-choice MCQ, tolerance-ready numerical, and short-answer with marking rubric ready to stage inside Question Bank.',
    targetHref: '/app/question-bank',
    targetLabel: 'Open in Question Bank',
    secondaryHref: '/app/imports',
    secondaryLabel: 'Visit Import Centre',
    keywords: ['question bank', 'mcq', 'numerical', 'rubric', 'json', 'batch'],
    content: JSON.stringify(SAMPLE_QUESTION_BANK_OBJECT, null, 2),
  },
  {
    id: 'sample-external-ai-prompt-recipe',
    title: 'External-AI Zero-Credit Prompt Recipe (Book Mapping)',
    kind: 'prompt',
    badge: '0-Credit Prompt',
    filename: 'external-ai-zero-credit-prompt-recipe.txt',
    mimeType: 'text/plain',
    summary:
      'Copy-ready prompt template for ChatGPT, Gemini, or Claude enforcing null unknown page numbers, Principle 15 flags, and draft-only safeguards at 0 Study Buddy credits.',
    targetHref: '/app/prompt-studio',
    targetLabel: 'Open in Prompt Studio',
    keywords: ['prompt', 'external ai', 'zero credit', 'book mapping', 'chatgpt', 'gemini', 'claude'],
    content: SAMPLE_EXTERNAL_PROMPT_TEXT,
  },
] as const;

export const KEYBOARD_SHORTCUTS: readonly KeyboardShortcutEntry[] = [
  {
    keys: 'Cmd / Ctrl + K',
    scope: 'Any workspace screen',
    action: 'Open or close Global Command Palette',
    note: 'Jump to routes, switch Light/Dark mode, launch Setup Wizard, or open Page Guide.',
  },
  {
    keys: 'Tab',
    scope: 'Top of page & open dialogs',
    action: 'Skip to main content / cycle focusable controls',
    note: 'Active modals, drawers, and spotlight tours trap Tab cleanly and restore focus on close.',
  },
  {
    keys: 'ArrowLeft / ArrowRight',
    scope: 'Spotlight Tour & Tablists',
    action: 'Move to previous/next tour step or switch workspace tabs',
    note: 'Roving tabindex keeps tabbars single-stop accessible.',
  },
  {
    keys: 'ArrowUp / ArrowDown',
    scope: 'Command Palette & Guide Menu',
    action: 'Move selection across matching commands or menu items',
    note: 'Press Enter to activate the highlighted command or route.',
  },
  {
    keys: 'Escape',
    scope: 'Modals, Drawers, Menus & Tours',
    action: 'Close active overlay and restore focus to trigger control',
    note: 'Non-destructive dismissal never clears unsaved form drafts prematurely.',
  },
] as const;

const ARTICLE_BY_SLUG: ReadonlyMap<string, HelpArticle> = new Map(
  HELP_ARTICLES.map((article) => [article.slug, article]),
);

function normalizeRoutePath(pathname: string | null | undefined): string {
  if (!pathname) {
    return '/app';
  }
  const withoutQuery = (pathname.split('?')[0] ?? pathname).split('#')[0] ?? pathname;
  const trimmed = withoutQuery.trim();
  if (!trimmed || trimmed === '/') {
    return '/app';
  }
  return trimmed.endsWith('/') && trimmed.length > 1
    ? trimmed.slice(0, -1)
    : trimmed;
}

export function getContextualGuideForPath(
  pathname: string | null | undefined,
): ContextualRouteGuide {
  const clean = normalizeRoutePath(pathname);
  const exact = ROUTE_GUIDE_BY_PATH.get(clean);
  if (exact) {
    return exact;
  }

  // Match longest non-root sub-path prefix (e.g., /app/creator/payouts/*) without colliding with /app
  let bestMatch: ContextualRouteGuide | null = null;
  for (const guide of CONTEXTUAL_ROUTE_GUIDES) {
    if (guide.path === '/app') {
      continue;
    }
    if (
      clean.startsWith(`${guide.path}/`) &&
      (!bestMatch || guide.path.length > bestMatch.path.length)
    ) {
      bestMatch = guide;
    }
  }

  return bestMatch ?? DEFAULT_CONTEXTUAL_GUIDE;
}

export function getHelpArticleBySlug(
  slug: string | null | undefined,
): HelpArticle | null {
  if (!slug) {
    return null;
  }
  return ARTICLE_BY_SLUG.get(slug.trim()) ?? null;
}

export function getHelpCategoryLabel(categoryId: HelpCategoryId): string {
  const match = HELP_CATEGORIES.find((cat) => cat.id === categoryId);
  return match?.label ?? categoryId;
}

export function buildArticleMarkdown(article: HelpArticle): string {
  const lines: string[] = [
    `# ${article.title}`,
    '',
    `> Category: ${getHelpCategoryLabel(article.category)} · Read time: ~${article.readMinutes} min`,
    `> Audience: ${article.audienceRoles.join(', ')}`,
    '',
    article.summary,
    '',
  ];

  for (const section of article.sections) {
    lines.push(`## ${section.heading}`);
    lines.push('');
    lines.push(section.body);
    lines.push('');
    if (section.checklist && section.checklist.length > 0) {
      for (const item of section.checklist) {
        lines.push(`- [ ] ${item}`);
      }
      lines.push('');
    }
  }

  lines.push('---');
  lines.push('Exported from Study Buddy (by DD oodle) In-App Help Center (`/app/help`).');

  return lines.join('\n');
}

export function filterHelpArticles(
  rawQuery: string,
  category: HelpCategoryId | 'all' = 'all',
): readonly HelpArticle[] {
  const query = rawQuery.trim().toLowerCase();
  const tokens = query ? query.split(/\s+/).filter(Boolean) : [];

  return HELP_ARTICLES.filter((article) => {
    if (category !== 'all' && article.category !== category) {
      return false;
    }
    if (tokens.length === 0) {
      return true;
    }

    const haystack = [
      article.title,
      article.summary,
      article.category,
      getHelpCategoryLabel(article.category),
      ...article.audienceRoles,
      ...article.keywords,
      ...article.sections.flatMap((section) => [
        section.heading,
        section.body,
        ...(section.checklist ?? []),
      ]),
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}

export function filterSampleTemplates(
  rawQuery: string,
): readonly SampleTemplate[] {
  const query = rawQuery.trim().toLowerCase();
  const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
  if (tokens.length === 0) {
    return SAMPLE_TEMPLATES;
  }

  return SAMPLE_TEMPLATES.filter((template) => {
    const haystack = [
      template.title,
      template.summary,
      template.badge,
      template.filename,
      template.targetLabel,
      ...template.keywords,
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}
