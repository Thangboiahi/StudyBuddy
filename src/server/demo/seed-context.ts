import 'server-only';
import type { DemoRepositories } from './store';

export interface DemoSeedContext {
  readonly repos: DemoRepositories;
  readonly nowIso: string;
  readonly todayDate: string;
}
