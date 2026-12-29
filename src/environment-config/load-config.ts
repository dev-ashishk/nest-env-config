import { ConfigProp, getConfigProps } from "./prop.decorator";

export type Env = Record<string, string | undefined>;

/**
 * Builds an instance of a `@Prop` class from environment variables.
 *
 * Use it outside Nest's DI, for example in `main.ts` before the app starts.
 * Throws one error listing every missing or invalid variable. Rejected values
 * are not included in the message, since they may be secrets.
 *
 * @param cls - A class whose properties are decorated with `@Prop`.
 * @param env - Where to read values from. Defaults to `process.env`.
 */
export function loadConfig<T>(cls: new () => T, env: Env = process.env): T {
  const instance: any = new cls();
  const errors: string[] = [];

  for (const prop of getConfigProps(cls)) {
    const raw = env[prop.envName];
    if (raw === undefined || raw === "") {
      if (prop.required) errors.push(`${prop.envName} is required`);
      else instance[prop.propertyKey] = prop.defaultValue;
      continue;
    }
    const value = coerce(raw, prop);
    if (value instanceof Error) errors.push(`${prop.envName} ${value.message}`);
    else instance[prop.propertyKey] = value;
  }

  if (errors.length) {
    throw new Error(
      `Invalid environment for ${cls.name}:\n  - ${errors.join("\n  - ")}`
    );
  }
  return instance;
}

function coerce(raw: string, prop: ConfigProp): unknown {
  if (prop.type === Number) {
    const value = Number(raw);
    return Number.isNaN(value) ? new Error("must be a number") : value;
  }
  if (prop.type === Boolean) {
    const value = raw.trim().toLowerCase();
    if (value === "true" || value === "1") return true;
    if (value === "false" || value === "0") return false;
    return new Error("must be true, false, 1 or 0");
  }
  return raw;
}
