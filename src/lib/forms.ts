// VeeValidate typed schema over the spec's precompiled JSON Schema validators (ADR-0006): the
// client rejects exactly what the API would reject with `validation-failed`.
import type { TypedSchema } from 'vee-validate';
import type { AjvError, Validator } from './validators.gen';

function fieldOf(e: AjvError): string {
  if (e.keyword === 'required' && typeof e.params.missingProperty === 'string')
    return e.params.missingProperty;
  return e.instancePath.split('/').filter(Boolean)[0] ?? 'root';
}

/** Maps Ajv errors to one i18n key per field: required, or invalid. */
export function toFieldErrors(
  errors: readonly AjvError[],
): Record<string, 'app.required' | 'problem.validation-failed'> {
  const out: Record<string, 'app.required' | 'problem.validation-failed'> = {};
  for (const e of errors) {
    const f = fieldOf(e);
    if (out[f] === 'app.required') continue;
    out[f] =
      e.keyword === 'required' || (e.keyword === 'minLength' && e.params.limit === 1)
        ? 'app.required'
        : 'problem.validation-failed';
  }
  return out;
}

/** A validator fetched on first use, so first-paint pages do not ship Ajv. */
export interface LazyValidator {
  load: () => Promise<Validator>;
}
export function lazyValidator(load: () => Promise<Validator>): LazyValidator {
  let cached: Promise<Validator> | null = null;
  return { load: () => (cached ??= load()) };
}

/**
 * VeeValidate schema that transforms the form values (e.g. local time → UTC), validates the result
 * with a spec validator and reports i18n keys under the form's own field names.
 */
export function specSchema<T extends object, B>(
  validator: Validator | LazyValidator,
  toBody: (v: T) => B,
  fieldMap: Record<string, keyof T & string> = {},
): TypedSchema<T, T> {
  return {
    __type: 'VVTypedSchema',
    async parse(values) {
      const validate = 'load' in validator ? await validator.load() : validator;
      const v = (values ?? {}) as T;
      if (validate(toBody(v))) return { value: v, errors: [] };
      const errs = toFieldErrors(validate.errors ?? []);
      return {
        errors: Object.entries(errs).map(([field, key]) => ({
          path: fieldMap[field] ?? field,
          errors: [key],
        })),
      };
    },
  };
}
