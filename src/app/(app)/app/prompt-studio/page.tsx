import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { PromptStudioView } from '@/components/workspace/PromptStudioView';
import { PROMPT_STUDIO_GUIDANCE_LIBRARY } from '@/components/workspace/promptStudioClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { buildExternalAiPrompt } from '@/server/prompt-studio/prompt-builder';

export const dynamic = 'force-dynamic';

export default async function PromptStudioPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/prompt-studio',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Prompt Studio"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const initialPromptSpec = buildExternalAiPrompt({
    taskKind: 'syllabus_extraction',
  });

  return (
    <AppShell
      contextLabel="Personal Learner"
      navLabel="Learner workspace navigation"
      workspaceMode="learner"
      sessionNav={{
        roles: access.session.roles,
        memberships: access.session.memberships,
      }}
      activePath="/app/prompt-studio"
      headerActions={<SignOutButton />}
    >
      <PromptStudioView
        initialPromptSpec={initialPromptSpec}
        guidanceGuides={PROMPT_STUDIO_GUIDANCE_LIBRARY}
      />
    </AppShell>
  );
}
