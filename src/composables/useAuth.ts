// Signed-in user, memberships and the current organization (R1, R2). Server state comes from
// TanStack Query; the session and the chosen org come from the two Pinia stores.
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed } from 'vue';
import { api, rawRefresh, unwrap } from '../lib/api/client';
import type { components } from '../lib/api/schema';
import { clearMirror } from '../lib/session-persist';
import { usePreferencesStore } from '../stores/preferences';
import { session, useSessionStore, type TokenPair } from '../stores/session';

export type Me = components['schemas']['Me'];
export type Organization = components['schemas']['Organization'];
export type Role = components['schemas']['Role'];

export const isStaff = (r: Role | undefined) => r === 'staff' || r === 'owner';
export const isOwner = (r: Role | undefined) => r === 'owner';

export function useAuth() {
  const store = useSessionStore();
  const prefs = usePreferencesStore();
  const qc = useQueryClient();
  const signedIn = computed(() => store.signedIn);
  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => unwrap(api.GET('/api/v1/me')),
    enabled: signedIn,
    staleTime: 60_000,
  });
  const orgsQuery = useQuery({
    queryKey: ['orgs'],
    queryFn: () => unwrap(api.GET('/api/v1/orgs', { params: { query: { limit: 100 } } })),
    enabled: signedIn,
    staleTime: 60_000,
  });
  const me = computed(() => meQuery.data.value);
  const orgs = computed(() => orgsQuery.data.value?.data ?? []);
  const org = computed(
    () =>
      orgs.value.find((o) => o.slug === prefs.orgSlug) ??
      orgs.value.find((o) => o.id === me.value?.memberships[0]?.orgId) ??
      orgs.value[0],
  );
  const role = computed(() => me.value?.memberships.find((m) => m.orgId === org.value?.id)?.role);
  const loading = computed(() => signedIn.value && (meQuery.isPending.value || orgsQuery.isPending.value));

  function signIn(pair: TokenPair) {
    qc.removeQueries({ type: 'inactive' });
    session.set(pair);
    // Mounted observers (the shell's me and orgs) keep a removed query's data and never refetch it,
    // so a sign-in over a resumed session would still show the previous user: reset and refetch.
    void qc.resetQueries();
  }
  async function signOut() {
    // With an expired access token the logout answers 401. Rotate, then revoke the token we hold
    // after the rotation (replaying the old body would leave the new refresh token valid).
    const revoke = async (refreshToken: string) =>
      (await api.POST('/api/v1/auth/logout', { body: { refreshToken } })).response.status;
    // Forget the tab mirror first: a reload while the revoke is in flight must not resume the session.
    clearMirror();
    try {
      if (session.refreshToken && (await revoke(session.refreshToken)) === 401) {
        if ((await session.refresh(rawRefresh)) && session.refreshToken) await revoke(session.refreshToken);
      }
    } catch {
      /* offline: the tokens die with the session; the server expires them */
    }
    session.clear();
    qc.removeQueries();
  }
  /** Switches org and drops every cached query of the old one (R2: keys start ['org', id]). */
  function setOrg(slug: string) {
    const old = org.value?.id;
    prefs.setOrg(slug);
    if (old && old !== org.value?.id) qc.removeQueries({ queryKey: ['org', old] });
  }
  return { signedIn, me, orgs, org, role, loading, setOrg, signIn, signOut };
}

/** The current org id for query keys and requests; undefined until the org list loads. */
export function useOrgId() {
  const { org } = useAuth();
  return computed(() => org.value?.id);
}
