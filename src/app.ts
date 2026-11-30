// The app's plugins in one place, shared by main.ts and the tests: Pinia (session and preferences
// only), the router, vue-i18n, TanStack Query and the v-testid directive.
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import type { App, Plugin } from 'vue';
import type { Router } from 'vue-router';
import { vTestid } from './directives/testid';
import { makeI18n, type Locale } from './i18n';
import { ProblemError } from './lib/problems';
import { pinia } from './stores/pinia';

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5_000,
        // Problems (4xx) are answers, not glitches: never retry them.
        retry: (count, error) => !(error instanceof ProblemError && error.status < 500) && count < 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

const directives: Plugin = {
  install(app: App) {
    app.directive('testid', vTestid);
  },
};

/** Plugins for one app instance; `locale` overrides the saved or browser language. */
export function appPlugins(router: Router, locale?: Locale): (Plugin | [Plugin, ...unknown[]])[] {
  return [pinia, router, makeI18n(locale), [VueQueryPlugin, { queryClient: makeQueryClient() }], directives];
}
