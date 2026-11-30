// RFC 9457 problem+json handling. The UI shows `problem.<code>` from the spec catalogs, so the
// text follows the selected language whatever the API negotiated (RN-14).
export interface Problem {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
  errors?: { field?: string; pointer?: string; code?: string; message?: string }[];
}

export class ProblemError extends Error {
  constructor(
    readonly problem: Problem,
    readonly response?: Response,
  ) {
    super(problem.detail ?? problem.title);
  }
  get code(): string {
    return this.problem.code;
  }
  get status(): number {
    return this.problem.status;
  }
}

/** A request that never reached the server (offline, reset connection, aborted). */
export class NetworkError extends Error {
  readonly code = 'network';
}

const CODE_RE = /^[a-z][a-z0-9-]+$/;

// openapi-fetch reads error bodies itself, so apiFetch keeps a copy of each error body here and
// toProblem works whoever consumed the response first.
const errorBodies = new WeakMap<Response, string>();

/** Buffers an error response's body; returns an equivalent response that can still be read. */
export async function rememberErrorBody(res: Response): Promise<Response> {
  const text = await res.text();
  const copy = new Response(text, { status: res.status, statusText: res.statusText, headers: res.headers });
  errorBodies.set(copy, text);
  return copy;
}

export async function toProblem(res: Response): Promise<ProblemError> {
  let body: unknown = null;
  try {
    const text = errorBodies.get(res) ?? (await res.clone().text());
    body = JSON.parse(text);
  } catch {
    /* not JSON, or already consumed without a remembered copy */
  }
  const b = body as Partial<Problem> | null;
  if (b && typeof b.code === 'string' && CODE_RE.test(b.code))
    return new ProblemError(
      {
        type: b.type ?? 'about:blank',
        title: b.title ?? '',
        status: b.status ?? res.status,
        code: b.code,
        ...(b.detail ? { detail: b.detail } : {}),
        ...(b.errors ? { errors: b.errors } : {}),
      },
      res,
    );
  const code =
    res.status === 404
      ? 'not-found'
      : res.status === 403
        ? 'forbidden'
        : res.status === 401
          ? 'unauthorized'
          : res.status >= 500
            ? 'internal-error'
            : 'generic';
  return new ProblemError({ type: 'about:blank', title: res.statusText, status: res.status, code }, res);
}

/** Problem code to show for any error thrown by the client. */
export function errorCode(e: unknown): string {
  if (e instanceof ProblemError) return e.code;
  if (e instanceof NetworkError) return 'network';
  return 'generic';
}
