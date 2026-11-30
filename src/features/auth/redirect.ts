/** Same-origin path only: `//host`, `/\host` and absolute URLs would be open redirects. */
export const isLocalPath = (p: string) => /^\/(?![/\\])/.test(p);
