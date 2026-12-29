import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { ConfigProp, PropClassType } from "./prop.decorator";

/**
 * Holds the resolved configuration for one or more `@Prop` classes.
 *
 * @typeParam T - Shape of the configuration object.
 */
@Injectable()
export class EnvironmentConfigService<T> {
  /** Configuration values, resolved once at construction. */
  public readonly config: T;

  /**
   * @param configService - Source of the raw environment values.
   * @param configClass - A `@Prop` class, or several merged in order (later classes win).
   */
  constructor(
    private readonly configService: ConfigService,
    configClass: PropClassType<T> | PropClassType<T>[]
  ) {
    const classes = Array.isArray(configClass) ? configClass : [configClass];
    this.config = Object.assign(
      {},
      ...classes.map((cls) => this.getConfigObject(cls))
    );
  }

  private getConfigObject(cls: PropClassType<T>): T {
    const configObject: any = {};
    for (const prop of cls.__configProps ?? []) {
      const raw = this.configService.get<unknown>(prop.envName);
      configObject[prop.propertyKey] =
        raw === undefined || raw === "" ? prop.defaultValue : coerce(raw, prop);
    }
    return configObject;
  }
}

function coerce(raw: unknown, prop: ConfigProp): unknown {
  // ConfigService can return non-strings (custom `load` factories): pass them through.
  if (typeof raw !== "string") return raw;

  if (prop.type === Number) {
    const value = Number(raw);
    if (Number.isNaN(value)) throw invalid(prop, raw, "a number");
    return value;
  }
  if (prop.type === Boolean) {
    const value = raw.trim().toLowerCase();
    if (value === "true" || value === "1") return true;
    if (value === "false" || value === "0") return false;
    throw invalid(prop, raw, "true/false/1/0");
  }
  return raw;
}

function invalid(prop: ConfigProp, raw: string, expected: string): Error {
  return new Error(
    `Invalid value for env "${prop.envName}" (${prop.propertyKey}): "${raw}", expected ${expected}`
  );
}
