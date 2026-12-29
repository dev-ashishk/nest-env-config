import "reflect-metadata";

const PROPS = Symbol("nest-env-config:props");

export interface ConfigProp {
  propertyKey: string;
  envName: string;
  required: boolean;
  defaultValue?: unknown;
  /** Constructor used to coerce the raw env string (Number, Boolean, String). */
  type?: Function;
}

/**
 * Binds a class property to an environment variable.
 *
 * - `@Prop("DB_URL")`: required. Startup fails if it is unset or empty.
 * - `@Prop("PORT", 3000)`: optional, falls back to `3000`.
 * - `@Prop("SENTRY_DSN", undefined)`: optional, falls back to `undefined`.
 *
 * Values are coerced to the declared property type: `number` via `Number()`,
 * `boolean` from `true`/`false`/`1`/`0`. The type comes from
 * `emitDecoratorMetadata`, or from the default value when that is off.
 *
 * @param envName - Name of the environment variable.
 * @param defaultValue - Value used when the variable is unset or empty.
 *   Omit it to make the variable required.
 */
export function Prop<T>(
  envName: string,
  ...defaultValue: [defaultValue?: T]
): PropertyDecorator {
  return (target, propertyKey) => {
    const ctor = target.constructor;
    // getMetadata walks the prototype chain, so a subclass starts from its
    // parent's props; defineMetadata writes only to the subclass.
    const inherited: ConfigProp[] = Reflect.getMetadata(PROPS, ctor) ?? [];
    Reflect.defineMetadata(
      PROPS,
      [
        ...inherited.filter((p) => p.propertyKey !== propertyKey),
        {
          propertyKey: String(propertyKey),
          envName,
          required: defaultValue.length === 0,
          defaultValue: defaultValue[0],
          type:
            Reflect.getMetadata("design:type", target, propertyKey) ??
            (defaultValue[0] as any)?.constructor,
        },
      ],
      ctor
    );
  };
}

/** The `@Prop` bindings of a class, including inherited ones. */
export const getConfigProps = (cls: Function): ConfigProp[] =>
  Reflect.getMetadata(PROPS, cls) ?? [];
