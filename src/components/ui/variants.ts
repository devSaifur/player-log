import { cn, type ClassValue } from 'cn';

type VariantSchema = Record<string, Record<string, ClassValue>>;

type VariantValue<V extends Record<string, ClassValue>> =
  keyof V extends 'true' | 'false' ? boolean : keyof V;

export type VariantProps<S extends VariantSchema> = {
  [K in keyof S]?: VariantValue<S[K]>;
};

export interface VariantsConfig<S extends VariantSchema> {
  base?: ClassValue;
  variants: S;
  defaultVariants?: VariantProps<S>;
}

/**
 * Zero-dependency variant composer built directly on `cn`.
 * Reads only declared variant keys plus `class`, making it safe to pass a
 * Solid 2.0 reactive `props` proxy directly inside JSX.
 */
export function cnVariants<S extends VariantSchema>(config: VariantsConfig<S>) {
  const entries = Object.entries(config.variants) as Array<
    [keyof S, Record<string, ClassValue>]
  >;
  const defaults = config.defaultVariants;

  return (options?: VariantProps<S> & { class?: ClassValue }): string => {
    const parts: ClassValue[] = [config.base];
    for (const [key, map] of entries) {
      const raw = options?.[key] ?? defaults?.[key];
      if (raw !== undefined) parts.push(map[String(raw)]);
    }
    if (options?.class !== undefined) parts.push(options.class);
    return cn(...parts);
  };
}
