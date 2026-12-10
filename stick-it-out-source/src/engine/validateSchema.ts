// Small helpers for checking untrusted JSON. Each check records a readable
// error with a path (e.g. "events.json › burst_pipe › choices[2].effects.mood")
// and returns the value narrowed to the expected type, or null on failure.
// Errors are collected, not thrown, so one run reports every problem.

export type Obj = Record<string, unknown>;

export interface NumberRules {
  min?: number;
  max?: number;
  integer?: boolean;
}

export class Checker {
  readonly errors: string[] = [];

  constructor(readonly file: string) {}

  fail(path: string, message: string): null {
    this.errors.push(path ? `${this.file} › ${path}: ${message}` : `${this.file}: ${message}`);
    return null;
  }

  obj(v: unknown, path: string): Obj | null {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) {
      return this.fail(path, `expected an object, got ${describe(v)}`);
    }
    return v as Obj;
  }

  arr(v: unknown, path: string, minLength = 0, maxLength = Infinity): unknown[] | null {
    if (!Array.isArray(v)) return this.fail(path, `expected an array, got ${describe(v)}`);
    if (v.length < minLength || v.length > maxLength) {
      const bounds = maxLength === Infinity ? `at least ${minLength}` : `${minLength}–${maxLength}`;
      return this.fail(path, `expected ${bounds} items, got ${v.length}`);
    }
    return v;
  }

  str(v: unknown, path: string): string | null {
    if (typeof v !== 'string') return this.fail(path, `expected a string, got ${describe(v)}`);
    if (v.trim() === '') return this.fail(path, 'must not be empty');
    return v;
  }

  num(v: unknown, path: string, rules: NumberRules = {}): number | null {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      return this.fail(path, `expected a number, got ${describe(v)}`);
    }
    if (rules.integer && !Number.isInteger(v)) return this.fail(path, `expected a whole number, got ${v}`);
    if (rules.min !== undefined && v < rules.min) return this.fail(path, `${v} is below the minimum ${rules.min}`);
    if (rules.max !== undefined && v > rules.max) return this.fail(path, `${v} is above the maximum ${rules.max}`);
    return v;
  }

  bool(v: unknown, path: string): boolean | null {
    if (typeof v !== 'boolean') return this.fail(path, `expected true or false, got ${describe(v)}`);
    return v;
  }

  /** A { min, max } object with min <= max, both within rules. */
  range(v: unknown, path: string, rules: NumberRules = {}): { min: number; max: number } | null {
    const o = this.obj(v, path);
    if (!o) return null;
    const min = this.num(o.min, join(path, 'min'), rules);
    const max = this.num(o.max, join(path, 'max'), rules);
    if (min === null || max === null) return null;
    if (min > max) return this.fail(path, `min (${min}) is greater than max (${max})`);
    return { min, max };
  }

  /** A string that must be one of the allowed values. */
  oneOf<T extends string>(v: unknown, path: string, allowed: readonly T[], what: string): T | null {
    const s = this.str(v, path);
    if (s === null) return null;
    if (!(allowed as readonly string[]).includes(s)) {
      return this.fail(path, `unknown ${what} "${s}" (known: ${allowed.join(', ')})`);
    }
    return s as T;
  }

  /** Reports keys of o that are not in allowed. */
  onlyKeys(o: Obj, path: string, allowed: readonly string[], what: string): void {
    for (const key of Object.keys(o)) {
      if (!allowed.includes(key)) {
        this.fail(join(path, key), `unknown ${what} "${key}" (known: ${allowed.join(', ')})`);
      }
    }
  }

  /** Checks each item's "id" is a unique non-empty string; returns the ids found. */
  ids(items: unknown[], path = ''): string[] {
    const seen = new Set<string>();
    items.forEach((item, i) => {
      const o = typeof item === 'object' && item !== null ? (item as Obj) : {};
      const id = this.str(o.id, join(path, `[${i}].id`));
      if (id === null) return;
      if (seen.has(id)) this.fail(join(path, `[${i}].id`), `duplicate id "${id}"`);
      seen.add(id);
    });
    return [...seen];
  }
}

/** Joins path segments: join("a", "b") → "a.b", join("a", "[0]") → "a[0]". */
export function join(path: string, key: string): string {
  if (!path) return key;
  return key.startsWith('[') ? `${path}${key}` : `${path}.${key}`;
}

/** Path label for an array item: its id if it has one, else its index. */
export function itemLabel(item: unknown, index: number, path = ''): string {
  const id = typeof item === 'object' && item !== null ? (item as Obj).id : undefined;
  const base = typeof id === 'string' && id ? id : `[${index}]`;
  return path ? `${path} › ${base}` : base;
}

function describe(v: unknown): string {
  if (v === undefined) return 'nothing (missing)';
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'an array';
  return typeof v === 'string' ? `"${v}"` : typeof v;
}
