/** Shape returned by every server action so forms can show field and form-level errors the same way. */
export type ActionResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; message?: string; fieldErrors?: Record<string, string>; retryAfterSec?: number };

export const fail = (message: string, extra: { fieldErrors?: Record<string, string>; retryAfterSec?: number } = {}) =>
  ({ ok: false, message, ...extra }) as const;
