import type { Metadata } from 'next';
import {
  CapabilitiesBentoSection,
  FinalCtaSection,
  HeroSection,
  OwnershipTrustSection,
  RoleShowcaseSection,
  WorkflowLoopSection,
} from '@/components/public';

export const metadata: Metadata = {
  title: 'Study Buddy by DD oodle — Structured Learning, Independent Ownership',
  description:
    'Plan syllabuses, build living study schedules, run zero-credit AI prompt workflows, and deliver realistic timed assessments under one universal learner account.',
};

export default function PublicLandingPage() {
  return (
    <main>
      <HeroSection />
      <RoleShowcaseSection />
      <CapabilitiesBentoSection />
      <WorkflowLoopSection />
      <OwnershipTrustSection />
      <FinalCtaSection />
    </main>
  );
}
