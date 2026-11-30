// Maps any thrown error to what the UI shows: the problem code, its copy key and per-field keys.
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { errorCode, ProblemError } from '../lib/problems';

export interface ShownProblem {
  code: string;
  key: string;
  status: number | null;
  fields: Record<string, string>;
}

export function useProblem(error: MaybeRefOrGetter<unknown>) {
  return computed<ShownProblem | null>(() => {
    const e = toValue(error);
    if (e === null || e === undefined) return null;
    const code = errorCode(e);
    const key = `problem.${code}`;
    const fields: Record<string, string> = {};
    if (e instanceof ProblemError)
      for (const f of e.problem.errors ?? []) {
        const name = f.field ?? f.pointer?.split('/').filter(Boolean)[0];
        if (name) fields[name] = key;
      }
    return { code, key, status: e instanceof ProblemError ? e.status : null, fields };
  });
}
