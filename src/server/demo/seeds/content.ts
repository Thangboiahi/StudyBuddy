import 'server-only';
import { DEMO_INSTITUTION_ID } from '../personas';
import type { DemoSeedContext } from '../seed-context';

export async function seedContentAndLearning(
  ctx: DemoSeedContext,
): Promise<void> {
  const { repos, nowIso, todayDate } = ctx;
  const nowMs = Date.parse(nowIso);
  const dateAtOffset = (days: number) =>
    new Date(nowMs + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const isoAtOffset = (days: number) =>
    new Date(nowMs + days * 24 * 60 * 60 * 1000).toISOString();

  // 1. Learner Workspace (Maya Sen, Arjun Verma, Dr. Kavita Rao, Sunita Verma)
  repos.learnerWorkspace.seedUserWorkspace('demo_maya_sen', {
    isStarterTemplate: false,
    goals: [
      {
        id: 'goal_maya_polity',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        title: 'Complete Indian Polity & Constitutional Amendments',
        targetLabel: '12 chapters + 3 full mocks',
        progressPercent: 72,
        status: 'active',
        updatedAt: nowIso,
      },
      {
        id: 'goal_maya_cs_algo',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        title: 'Master Graph Algorithms & Dynamic Programming',
        targetLabel: '40 timed problems',
        progressPercent: 55,
        status: 'active',
        updatedAt: nowIso,
      },
    ],
    todayFocus: [
      {
        id: 'focus_maya_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        title: 'Revise Fundamental Rights & Directive Principles comparisons',
        topicTag: 'Constitutional Polity',
        scheduledWindow: 'Morning · 07:30',
        estimatedMinutes: 45,
        completed: true,
      },
      {
        id: 'focus_maya_2',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        title: 'Solve 15 UPSC CSAT Quantitative Reasoning questions',
        topicTag: 'CSAT Reasoning',
        scheduledWindow: 'Afternoon · 15:00',
        estimatedMinutes: 40,
        completed: false,
      },
      {
        id: 'focus_maya_3',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        title: 'Review Error Notebook items from Mock #1',
        topicTag: 'Error Review',
        scheduledWindow: 'Evening · 20:00',
        estimatedMinutes: 25,
        completed: false,
      },
    ],
    deadlines: [
      {
        id: 'dl_maya_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        title: 'UPSC CSAT Timed Mock #2',
        dueLabel: 'Tomorrow · 18:00',
        kind: 'self_assessment',
      },
      {
        id: 'dl_maya_2',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        title: 'Spaced Revision: Shortest Path & DP Memoisation',
        dueLabel: 'In 3 days',
        kind: 'revision',
      },
    ],
    recentActivity: [
      {
        id: 'act_maya_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        summary: 'Completed UPSC Prelims GS & CSAT Mock #1 (14.5 / 20).',
        recordedAt: isoAtOffset(-1),
        category: 'practice',
      },
      {
        id: 'act_maya_2',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        summary: 'Adopted Devika Nair UPSC Polity 30-Day Sprint plan.',
        recordedAt: isoAtOffset(-4),
        category: 'plan',
      },
    ],
    bookmarks: [
      {
        id: 'bm_maya_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        title: 'Article 32 vs Article 226 Writ Jurisdiction Matrix',
        topicTag: 'Constitutional Polity',
        resourceKind: 'topic',
        note: 'High-frequency UPSC Prelims distinction.',
        createdAt: isoAtOffset(-3),
      },
    ],
    practiceHistory: [
      {
        id: 'ph_maya_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        topicTag: 'Constitutional Polity',
        mode: 'practice',
        scoreSummary: '9 / 10 correct',
        completedAt: isoAtOffset(-2),
        durationMinutes: 22,
      },
    ],
    notes: [
      {
        id: 'note_maya_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_maya_sen',
        title: 'Parliamentary Committees Quick Mnemonic',
        topicTag: 'Constitutional Polity',
        body: 'Public Accounts Committee: 22 members (15 Lok Sabha + 7 Rajya Sabha), no minister may be a member.',
        updatedAt: isoAtOffset(-1),
      },
    ],
  });

  // Arjun Verma: student at Apex Academy PLUS strictly private personal notes
  // invisible to Apex Academy and guardian Sunita Verma.
  repos.learnerWorkspace.seedUserWorkspace('demo_arjun_verma', {
    isStarterTemplate: false,
    goals: [
      {
        id: 'goal_arjun_physics',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_arjun_verma',
        title: 'Score 95%+ in Class 12 Physics Electrostatics & Optics',
        targetLabel: 'Finish derivation notebook + 3 practice sets',
        progressPercent: 64,
        status: 'active',
        updatedAt: nowIso,
      },
    ],
    todayFocus: [
      {
        id: 'focus_arjun_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_arjun_verma',
        title: 'Complete Wave Optics Interference Derivation Sheet',
        topicTag: 'Wave Optics',
        scheduledWindow: 'Evening · 18:00',
        estimatedMinutes: 45,
        completed: false,
      },
      {
        id: 'focus_arjun_2',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_arjun_verma',
        title: 'Join Apex Academy Live Doubt-Clearing Session',
        topicTag: 'Electrostatics',
        scheduledWindow: 'Tonight · 20:00',
        estimatedMinutes: 50,
        completed: false,
      },
    ],
    deadlines: [
      {
        id: 'dl_arjun_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_arjun_verma',
        title: 'Apex Academy: Wave Optics Derivation Sheet',
        dueLabel: 'In 6 days',
        kind: 'goal_checkpoint',
      },
    ],
    recentActivity: [
      {
        id: 'act_arjun_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_arjun_verma',
        summary: 'Submitted Electrostatics & Gauss Law Midterm to Apex Academy.',
        recordedAt: isoAtOffset(-1),
        category: 'practice',
      },
    ],
    bookmarks: [
      {
        id: 'bm_arjun_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_arjun_verma',
        title: 'Gauss Law Symmetry Checklist',
        topicTag: 'Electrostatics',
        resourceKind: 'guide',
        createdAt: isoAtOffset(-2),
      },
    ],
    practiceHistory: [
      {
        id: 'ph_arjun_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_arjun_verma',
        topicTag: 'Electrostatics',
        mode: 'revision',
        scoreSummary: '8 / 10 correct',
        completedAt: isoAtOffset(-3),
        durationMinutes: 20,
      },
    ],
    notes: [
      {
        id: 'note_arjun_private_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_arjun_verma',
        title: 'Personal Reflection: Sign-error habit on Gaussian flux',
        topicTag: 'Electrostatics',
        body: 'PRIVATE NOTE: Keep checking inward vs outward normal vector signs before applying Gauss Law.',
        updatedAt: isoAtOffset(-1),
      },
    ],
  });

  // Sunita Verma (Guardian Observer): has her own separate personal workspace;
  // NEVER shares Arjun's private personal notes.
  repos.learnerWorkspace.seedUserWorkspace('demo_sunita_verma', {
    isStarterTemplate: false,
    goals: [
      {
        id: 'goal_sunita_support',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_sunita_verma',
        title: 'Track Arjun Class 12 weekly institutional milestones',
        targetLabel: 'Weekly Sunday check-in',
        progressPercent: 80,
        status: 'active',
        updatedAt: nowIso,
      },
    ],
    todayFocus: [
      {
        id: 'focus_sunita_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_sunita_verma',
        title: 'Review Arjun upcoming Physics midterm & live session schedule',
        topicTag: 'Guardian Overview',
        scheduledWindow: 'Morning · 09:00',
        estimatedMinutes: 15,
        completed: false,
      },
    ],
    deadlines: [
      {
        id: 'dl_sunita_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_sunita_verma',
        title: 'Arjun — Wave Optics Derivation Sheet Due (Institutional)',
        dueLabel: 'In 6 days',
        kind: 'goal_checkpoint',
      },
    ],
    recentActivity: [
      {
        id: 'act_sunita_1',
        schemaVersion: 1,
        workspaceScope: 'personal',
        ownerUserId: 'demo_sunita_verma',
        summary: 'Verified active ADR-0008 guardian link for Arjun Verma.',
        recordedAt: isoAtOffset(-2),
        category: 'account',
      },
    ],
    bookmarks: [],
    practiceHistory: [],
    notes: [],
  });

  // 2. Syllabuses (Subjects -> Units -> Topics -> Subtopics -> Objectives) & Resources
  await repos.syllabusResources.createSyllabus({
    id: 'syl_upsc_polity_cs',
    title: 'UPSC CSE Prelims & CS Foundations',
    versionLabel: '2026.1',
    ownerUserId: 'demo_maya_sen',
    tenantId: null,
    workspaceScope: 'personal',
    issuerAuthority: 'Self-curated from UPSC Notification & Standard Texts',
    sourceKind: 'imported',
    sourceReference: 'upsc-cse-2026-notification-draft.json',
    applicableYear: '2026',
    verificationStatus: 'imported_unverified',
    isImported: true,
    hasOfficialEvidence: false,
    licenceNote: 'Personal study copy',
    subjects: [
      {
        id: 'subj_polity',
        code: 'GS-II',
        name: 'Indian Polity & Governance',
        order: 1,
        units: [
          {
            id: 'unit_constitution',
            title: 'Constitutional Framework',
            order: 1,
            topics: [
              {
                id: 'topic_fundamental_rights',
                title: 'Fundamental Rights & Writs (Articles 12–35)',
                order: 1,
                subtopics: [
                  {
                    id: 'sub_writs',
                    title: 'Writ Jurisdiction (Art 32 & Art 226)',
                    order: 1,
                    objectives: [
                      {
                        id: 'obj_writs_1',
                        code: 'POL-1.1',
                        title:
                          'Distinguish Habeas Corpus, Mandamus, Prohibition, Certiorari, and Quo Warranto.',
                      },
                    ],
                  },
                ],
                objectives: [
                  {
                    id: 'obj_fr_1',
                    code: 'POL-1.0',
                    title: 'Apply reasonable restrictions and basic structure doctrine.',
                  },
                ],
              },
              {
                id: 'topic_parliament',
                title: 'Parliament & Standing Committees',
                order: 2,
                subtopics: [],
                objectives: [
                  {
                    id: 'obj_parl_1',
                    code: 'POL-2.1',
                    title: 'Compare Financial Committees (PAC, Estimates, Public Undertakings).',
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'subj_cs_algo',
        code: 'CS-101',
        name: 'Algorithms & Problem Solving',
        order: 2,
        units: [
          {
            id: 'unit_graphs',
            title: 'Graph Algorithms & DP',
            order: 1,
            topics: [
              {
                id: 'topic_shortest_paths',
                title: 'Dijkstra, Bellman-Ford & DAG Shortest Paths',
                order: 1,
                subtopics: [],
                objectives: [
                  {
                    id: 'obj_sp_1',
                    code: 'CS-1.1',
                    title: 'Identify negative-weight edge constraints.',
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });

  await repos.syllabusResources.createSyllabus({
    id: 'syl_apex_physics_12',
    title: 'Class 12 Physics — CBSE & Competitive Honours',
    versionLabel: '2026-27-v1',
    ownerUserId: 'demo_kavita_rao',
    tenantId: DEMO_INSTITUTION_ID,
    workspaceScope: 'institution',
    issuerAuthority: 'Apex Academy Academic Board / NCERT',
    sourceKind: 'institution',
    sourceReference: 'https://ncert.nic.in/textbook.php',
    applicableYear: '2026-2027',
    verificationStatus: 'officially_verified',
    hasOfficialEvidence: true,
    lastVerifiedAt: isoAtOffset(-10),
    licenceNote: 'Apex Academy institutional syllabus distribution',
    subjects: [
      {
        id: 'subj_phy_em',
        code: 'PHY-12',
        name: 'Electromagnetism & Optics',
        order: 1,
        units: [
          {
            id: 'unit_electrostatics',
            title: 'Electrostatics & Capacitance',
            order: 1,
            topics: [
              {
                id: 'topic_gauss_law',
                title: 'Electric Flux & Gauss Law Applications',
                order: 1,
                subtopics: [
                  {
                    id: 'sub_gauss_cyl',
                    title: 'Cylindrical & Spherical Gaussian Surfaces',
                    order: 1,
                    objectives: [
                      {
                        id: 'obj_gauss_1',
                        code: 'PHY-E1',
                        title: 'Derive electric field near infinite line and sheet of charge.',
                      },
                    ],
                  },
                ],
                objectives: [],
              },
            ],
          },
          {
            id: 'unit_wave_optics',
            title: 'Wave Optics',
            order: 2,
            topics: [
              {
                id: 'topic_interference',
                title: 'Young Double-Slit Interference & Fringe Width',
                order: 1,
                subtopics: [],
                objectives: [],
              },
            ],
          },
        ],
      },
    ],
  });

  await repos.syllabusResources.createSyllabus({
    id: 'syl_devika_upsc_master',
    title: 'UPSC Prelims High-Yield Polity & Economy',
    versionLabel: '2026.2-creator',
    ownerUserId: 'demo_devika_nair',
    tenantId: null,
    workspaceScope: 'public',
    issuerAuthority: 'Devika Nair Editorial Studio (Community Reviewed)',
    sourceKind: 'community',
    sourceReference: 'devika-upsc-curated-2026',
    applicableYear: '2026',
    verificationStatus: 'community_reviewed',
    lastVerifiedAt: isoAtOffset(-7),
    licenceNote: 'CC-BY-4.0 Creator Reference',
    subjects: [
      {
        id: 'subj_devika_polity',
        code: 'UPSC-POL',
        name: 'Constitutional Polity',
        order: 1,
        units: [
          {
            id: 'unit_devika_rights',
            title: 'Rights, Writs & Federalism',
            order: 1,
            topics: [
              {
                id: 'topic_devika_writs',
                title: 'Constitutional Remedies & Federal Balance',
                order: 1,
                subtopics: [],
                objectives: [],
              },
            ],
          },
        ],
      },
    ],
  });

  // Reusable Topic-Mapped Resources
  await repos.syllabusResources.createResource({
    id: 'res_maya_polity_notes',
    ownerUserId: 'demo_maya_sen',
    title: 'Indian Polity Writ Matrix & Case-Law Summary',
    resourceKind: 'guide',
    visibility: 'private',
    summary: 'Personal revision table covering Art 32, Art 226, and landmark SC rulings.',
    workspaceScope: 'personal',
    editionOrVersion: 'v1.2',
    provenanceNote: 'Compiled by Maya Sen from NCERT & bare act.',
    syllabusMappings: [
      {
        syllabusId: 'syl_upsc_polity_cs',
        subjectId: 'subj_polity',
        unitId: 'unit_constitution',
        topicId: 'topic_fundamental_rights',
      },
    ],
  });

  await repos.syllabusResources.createResource({
    id: 'res_apex_gauss_notes',
    ownerUserId: 'demo_kavita_rao',
    tenantId: DEMO_INSTITUTION_ID,
    workspaceScope: 'institution',
    title: 'Electrostatics Gauss Law & Symmetry Compendium',
    resourceKind: 'document',
    visibility: 'institution_restricted',
    summary: 'Annotated derivation guide for Class 12 Physics Batch A.',
    editionOrVersion: '2026 Term 2',
    provenanceNote: 'Authored by Dr. Kavita Rao for Apex Academy.',
    licenceNote: 'Institutional educational use only',
    syllabusMappings: [
      {
        syllabusId: 'syl_apex_physics_12',
        subjectId: 'subj_phy_em',
        unitId: 'unit_electrostatics',
        topicId: 'topic_gauss_law',
      },
    ],
  });

  await repos.syllabusResources.createResource({
    id: 'res_devika_polity_handbook',
    ownerUserId: 'demo_devika_nair',
    workspaceScope: 'public',
    title: 'UPSC Polity & CSAT Formula Handbook (Creator Bundle)',
    resourceKind: 'book_reference',
    visibility: 'public_paid',
    summary: 'Concise constitutional comparison charts and CSAT speed heuristics.',
    editionOrVersion: '2026.2',
    provenanceNote: 'Published by Devika Nair; unlocked via complimentary/order grant.',
    licenceNote: 'Personal use only — redistribution prohibited',
    syllabusMappings: [
      {
        syllabusId: 'syl_devika_upsc_master',
        subjectId: 'subj_devika_polity',
        unitId: 'unit_devika_rights',
        topicId: 'topic_devika_writs',
      },
    ],
  });

  await repos.syllabusResources.createResource({
    id: 'res_devika_locked_pack',
    ownerUserId: 'demo_devika_nair',
    workspaceScope: 'public',
    title: 'UPSC Mains Ethics & Essay Annotated Vault (Locked Paid)',
    resourceKind: 'guide',
    visibility: 'public_paid',
    summary: 'Premium model essays and case-study frameworks (requires purchase entitlement).',
    editionOrVersion: '2026.2',
    provenanceNote: 'Published by Devika Nair; locked without ADR-0009 entitlement.',
    licenceNote: 'All rights reserved',
    syllabusMappings: [
      {
        syllabusId: 'syl_devika_upsc_master',
        subjectId: 'subj_devika_polity',
      },
    ],
  });

  // 3. Prompt Studio & JSON Import History (zero-credit external AI workflow)
  const importJobApproved = await repos.promptStudio.createJob({
    id: 'imp_maya_polity_syllabus',
    workspaceScope: 'personal',
    ownerUserId: 'demo_maya_sen',
    tenantId: null,
    artifactKind: 'syllabus',
    sourceSchemaVersion: '1.0.0',
    status: 'validated_draft',
    report: {
      valid: true,
      artifactKind: 'syllabus',
      schemaVersion: '1.0.0',
      issues: [],
      warningsCount: 0,
      errorsCount: 0,
      unsupportedFields: [],
      previewSummary: {
        title: 'UPSC CSE Prelims & CS Foundations',
        itemCount: 3,
        draftOnly: true,
        requiresApproval: true,
      },
    },
    rawInputSnapshot: JSON.stringify({
      schemaVersion: '1.0.0',
      title: 'UPSC CSE Prelims & CS Foundations',
      subjects: ['Indian Polity & Governance', 'Algorithms & Problem Solving'],
    }),
    idempotencyKey: 'demo_import_maya_1',
  });

  await repos.promptStudio.updateJob(importJobApproved.id, {
    status: 'approved_imported',
    approvedByUserId: 'demo_maya_sen',
    approvedAt: isoAtOffset(-6),
    materializedTargetType: 'syllabus_draft',
    materializedTargetIds: ['syl_upsc_polity_cs'],
    materializedAt: isoAtOffset(-6),
    materializedSummary: 'Imported 2 subjects into personal syllabus draft (0 Study Buddy AI credits consumed).',
  });

  await repos.promptStudio.createJob({
    id: 'imp_maya_pending_plan',
    workspaceScope: 'personal',
    ownerUserId: 'demo_maya_sen',
    tenantId: null,
    artifactKind: 'study_plan',
    sourceSchemaVersion: '1.0.0',
    status: 'validated_draft',
    report: {
      valid: true,
      artifactKind: 'study_plan',
      schemaVersion: '1.0.0',
      issues: [
        {
          severity: 'warning',
          stage: 'business_rules',
          path: 'items[1].durationMinutes',
          code: 'LONG_SESSION_WARNING',
          message: 'Session exceeds 90 minutes; consider splitting for spaced recall.',
        },
      ],
      warningsCount: 1,
      errorsCount: 0,
      unsupportedFields: [],
      previewSummary: {
        title: 'CS Graph & DP 14-Day Intensive (External AI Draft)',
        itemCount: 4,
        draftOnly: true,
        requiresApproval: true,
      },
    },
    rawInputSnapshot: JSON.stringify({
      schemaVersion: '1.0.0',
      title: 'CS Graph & DP 14-Day Intensive',
      dailyTargetMinutes: 90,
    }),
    idempotencyKey: 'demo_import_maya_2',
  });

  // 4. Learning Planner: Source Plans & Derived Personal Instances
  const mayaSourcePlan = await repos.learningPlanner.createStudyPlanSource({
    id: 'plan_devika_upsc_sprint',
    ownerUserId: 'demo_devika_nair',
    workspaceScope: 'public',
    tenantId: null,
    title: 'UPSC Polity & CSAT 30-Day Mastery Sprint',
    description: 'Structured daily plan pairing Constitutional Polity drills with timed CSAT mocks.',
    objective: 'Achieve 80%+ accuracy across Prelims Polity and CSAT Quantitative topics.',
    syllabusId: 'syl_devika_upsc_master',
    visibility: 'public_paid',
    startDate: dateAtOffset(-7),
    endDate: dateAtOffset(23),
    dailyTargetMinutes: 90,
    changeSummary: 'Added Art 32 vs Art 226 comparative drill and Mock #2.',
    sourceItems: [
      {
        itemId: 'src_item_1',
        title: 'Fundamental Rights & Writ Jurisdiction Deep-Dive',
        syllabusId: 'syl_devika_upsc_master',
        subjectId: 'subj_devika_polity',
        topicId: 'topic_devika_writs',
        scheduledDate: dateAtOffset(-2),
        durationMinutes: 60,
        recurrence: 'none',
        notes: 'Use Writ Matrix summary before practice.',
      },
      {
        itemId: 'src_item_2',
        title: 'UPSC CSAT Quantitative & Polity Timed Drill',
        syllabusId: 'syl_upsc_polity_cs',
        subjectId: 'subj_polity',
        topicId: 'topic_fundamental_rights',
        scheduledDate: todayDate,
        durationMinutes: 45,
        recurrence: 'daily',
      },
      {
        itemId: 'src_item_3',
        title: 'UPSC CSAT Timed Mock #2 & Error Review',
        syllabusId: 'syl_upsc_polity_cs',
        subjectId: 'subj_polity',
        topicId: 'topic_parliament',
        scheduledDate: dateAtOffset(2),
        durationMinutes: 60,
        recurrence: 'weekly',
      },
    ],
  });

  await repos.learningPlanner.createPersonalPlanInstance({
    id: 'pplan_maya_upsc',
    ownerUserId: 'demo_maya_sen',
    sourcePlanId: mayaSourcePlan.id,
    sourceVersionNumber: 1,
    pendingSourceUpdate: null,
    title: 'Maya UPSC Polity & CSAT Personal Schedule',
    objective: 'Balance Polity retention with daily CSAT problem sets.',
    startDate: dateAtOffset(-7),
    endDate: dateAtOffset(23),
    masteryPercent: 68,
    items: [
      {
        id: 'sch_maya_past_1',
        itemId: 'src_item_1',
        title: 'Fundamental Rights & Writ Jurisdiction Deep-Dive',
        syllabusId: 'syl_upsc_polity_cs',
        subjectId: 'subj_polity',
        topicId: 'topic_fundamental_rights',
        scheduledDate: dateAtOffset(-2),
        durationMinutes: 60,
        recurrence: 'none',
        status: 'completed',
        completionPercent: 100,
        actualMinutesSpent: 55,
        confidenceScore: 84,
        notes: 'Reviewed Art 32 vs 226 territorial & discretionary differences.',
      },
      {
        id: 'sch_maya_today_1',
        itemId: 'src_item_2',
        title: 'UPSC CSAT Quantitative & Polity Timed Drill',
        syllabusId: 'syl_upsc_polity_cs',
        subjectId: 'subj_polity',
        topicId: 'topic_fundamental_rights',
        scheduledDate: todayDate,
        durationMinutes: 45,
        recurrence: 'daily',
        status: 'in_progress',
        completionPercent: 50,
        actualMinutesSpent: 20,
        confidenceScore: 74,
        customizedByLearner: true,
      },
      {
        id: 'sch_maya_future_1',
        itemId: 'src_item_3',
        title: 'UPSC CSAT Timed Mock #2 & Error Review',
        syllabusId: 'syl_upsc_polity_cs',
        subjectId: 'subj_polity',
        topicId: 'topic_parliament',
        scheduledDate: dateAtOffset(2),
        durationMinutes: 60,
        recurrence: 'weekly',
        status: 'not_started',
        completionPercent: 0,
        actualMinutesSpent: 0,
        confidenceScore: null,
      },
    ],
  });

  await repos.learningPlanner.createPersonalPlanInstance({
    id: 'pplan_arjun_personal',
    ownerUserId: 'demo_arjun_verma',
    sourcePlanId: null,
    sourceVersionNumber: null,
    pendingSourceUpdate: null,
    title: 'Arjun Self-Paced Physics & JEE Revision Plan',
    objective: 'Personal revision schedule (independent from Apex Academy timetable).',
    startDate: dateAtOffset(-5),
    endDate: dateAtOffset(14),
    masteryPercent: 72,
    items: [
      {
        id: 'sch_arjun_past_1',
        itemId: 'arjun_item_1',
        title: 'Gauss Law Symmetry Numericals (Personal Practice)',
        syllabusId: 'syl_apex_physics_12',
        subjectId: 'subj_phy_em',
        topicId: 'topic_gauss_law',
        scheduledDate: dateAtOffset(-1),
        durationMinutes: 45,
        recurrence: 'none',
        status: 'completed',
        completionPercent: 100,
        actualMinutesSpent: 50,
        confidenceScore: 80,
      },
      {
        id: 'sch_arjun_today_1',
        itemId: 'arjun_item_2',
        title: 'Wave Optics Phase Difference Revision',
        syllabusId: 'syl_apex_physics_12',
        subjectId: 'subj_phy_em',
        topicId: 'topic_interference',
        scheduledDate: todayDate,
        durationMinutes: 40,
        recurrence: 'none',
        status: 'not_started',
        completionPercent: 0,
        actualMinutesSpent: 0,
        confidenceScore: null,
      },
    ],
  });

  // 5. Calendar Sync Binding (Internal Study Buddy schedule remains source of truth)
  await repos.calendarSync.saveBinding({
    id: 'calbind_maya_1',
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: 'demo_maya_sen',
    provider: 'google_calendar',
    internalItemId: 'sch_maya_today_1',
    externalEventId: 'gcal_evt_maya_csat_01',
    externalCalendarId: 'primary',
    lastSyncedAt: isoAtOffset(-1),
    syncStatus: 'none',
    lastError: null,
  });

  // 6. Error Notebook & Approval-Gated Adaptive Planning Proposals
  await repos.adaptivePlanning.createErrorEntry({
    id: 'err_maya_writ_scope',
    ownerUserId: 'demo_maya_sen',
    topicTag: 'Constitutional Polity',
    syllabusId: 'syl_upsc_polity_cs',
    category: 'conceptual',
    promptSummary:
      'Confused High Court Art 226 writ scope (legal + fundamental rights) with Supreme Court Art 32 scope.',
    takeaway:
      'Art 226 is wider in subject scope (fundamental + ordinary legal rights); Art 32 is itself a fundamental right.',
    nextReviewDate: dateAtOffset(1),
    resolved: false,
  });

  await repos.adaptivePlanning.createErrorEntry({
    id: 'err_maya_csat_ratio',
    ownerUserId: 'demo_maya_sen',
    topicTag: 'CSAT Reasoning',
    syllabusId: 'syl_upsc_polity_cs',
    category: 'time_management',
    promptSummary:
      'Spent 4.5 minutes on mixture-ratio question during Mock #1 without substituting options.',
    takeaway:
      'Cap ratio-word problems at 90 seconds; mark for review and test middle option first.',
    nextReviewDate: dateAtOffset(2),
    resolved: false,
  });

  await repos.adaptivePlanning.createProposal({
    id: 'prop_maya_recovery_1',
    ownerUserId: 'demo_maya_sen',
    instanceId: 'pplan_maya_upsc',
    kind: 'weak_topic_recovery',
    rationale:
      'Mock #1 showed 60% accuracy in CSAT Quantitative Reasoning; add a 30-minute timed drill before Mock #2.',
    suggestedItem: {
      title: 'CSAT Timed Elimination & Ratio Speed Drill',
      topicId: 'topic_fundamental_rights',
      scheduledDate: dateAtOffset(1),
      durationMinutes: 30,
      targetItemId: 'sch_maya_future_1',
    },
  });

  // 7. AI Companion Starter State & Context-Grounded Welcome Exchanges (Phase 24)
  await repos.companion.saveUserState({
    userId: 'demo_maya_sen',
    schemaVersion: 1,
    integratedAiAccepted: true,
    consentPolicyVersion: '2026-12-01',
    consentAcceptedAt: isoAtOffset(-1),
    quotaMonthlyLimit: 40,
    quotaUsedThisPeriod: 1,
    updatedAt: nowIso,
  });

  await repos.companion.appendMessage({
    id: 'cmp_seed_maya_u1',
    schemaVersion: 1,
    ownerUserId: 'demo_maya_sen',
    role: 'user',
    mode: 'integrated_tutor',
    intent: 'weak_topic_drill',
    content: 'Help me tighten my Art 32 vs Art 226 writ distinction and CSAT pacing before Mock #2.',
    citations: [],
    suggestedPlanAction: null,
    creditsConsumed: 0,
    providerLabel: 'Study Buddy Demo Tutor (Deterministic)',
    createdAt: isoAtOffset(-1),
  });

  await repos.companion.appendMessage({
    id: 'cmp_seed_maya_a1',
    schemaVersion: 1,
    ownerUserId: 'demo_maya_sen',
    role: 'assistant',
    mode: 'integrated_tutor',
    intent: 'weak_topic_drill',
    content:
      'Based on your Constitutional Polity Error Notebook entry and CSAT Reasoning mastery, remember: Article 226 covers both fundamental and ordinary legal rights (discretionary), whereas Article 32 itself is a fundamental right. Pair that with a 90-second option-elimination cap on mixture ratios.',
    citations: [
      {
        kind: 'error_notebook',
        refId: 'err_maya_writ_scope',
        label: 'conceptual: Art 226 vs Art 32 writ scope',
      },
      {
        kind: 'syllabus',
        refId: 'syl_upsc_polity_cs',
        label: 'UPSC CSE Prelims & CS Foundations',
      },
    ],
    suggestedPlanAction: {
      title: 'Focused 30-min Drill: CSAT Reasoning & Writ Jurisdiction',
      durationMinutes: 30,
      targetTopicLabel: 'CSAT Reasoning',
      requiresApproval: true,
    },
    creditsConsumed: 1,
    providerLabel: 'Study Buddy Demo Tutor (Deterministic)',
    createdAt: nowIso,
  });

  await repos.companion.saveUserState({
    userId: 'demo_arjun_verma',
    schemaVersion: 1,
    integratedAiAccepted: true,
    consentPolicyVersion: '2026-12-01',
    consentAcceptedAt: isoAtOffset(-1),
    quotaMonthlyLimit: 40,
    quotaUsedThisPeriod: 1,
    updatedAt: nowIso,
  });

  await repos.companion.appendMessage({
    id: 'cmp_seed_arjun_u1',
    schemaVersion: 1,
    ownerUserId: 'demo_arjun_verma',
    role: 'user',
    mode: 'integrated_tutor',
    intent: 'concept_summary',
    content: 'Quick checklist for Gauss Law symmetry & Wave Optics phase difference?',
    citations: [],
    suggestedPlanAction: null,
    creditsConsumed: 0,
    providerLabel: 'Study Buddy Demo Tutor (Deterministic)',
    createdAt: isoAtOffset(-1),
  });

  await repos.companion.appendMessage({
    id: 'cmp_seed_arjun_a1',
    schemaVersion: 1,
    ownerUserId: 'demo_arjun_verma',
    role: 'assistant',
    mode: 'integrated_tutor',
    intent: 'concept_summary',
    content:
      'For your personal Wave Optics Phase Difference Revision block: map path difference delta_x to phase difference (2*pi / lambda) * delta_x, and on Gauss Law always verify the outward normal angle before simplifying surface flux.',
    citations: [
      {
        kind: 'plan_task',
        refId: 'arjun_item_2',
        label: 'Wave Optics Phase Difference Revision',
      },
    ],
    suggestedPlanAction: null,
    creditsConsumed: 1,
    providerLabel: 'Study Buddy Demo Tutor (Deterministic)',
    createdAt: nowIso,
  });
}
