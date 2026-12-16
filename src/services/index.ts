import { GitHubIssuesProvider } from '@/services/adapters/github-issues';
import { SupabaseProvider } from '@/services/adapters/supabase';
import type { DataProvider, ProviderKind } from '@/services/provider';

export function createDataProvider(kind?: ProviderKind): DataProvider {
  const selected = kind ?? import.meta.env.PUBLIC_DATA_PROVIDER ?? 'supabase';

  if (selected === 'github-issues') {
    return new GitHubIssuesProvider({
      owner: import.meta.env.PUBLIC_GITHUB_OWNER ?? '',
      repo: import.meta.env.PUBLIC_GITHUB_REPO ?? '',
    });
  }

  return new SupabaseProvider({
    url: import.meta.env.PUBLIC_SUPABASE_URL ?? '',
    publishableKey:
      import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      import.meta.env.PUBLIC_SUPABASE_ANON_KEY ||
      '',
  });
}

export const dataProvider: DataProvider = createDataProvider();
