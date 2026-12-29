import "reflect-metadata";

export interface ConfigProp {
  propertyKey: string;
  envName: string;
  defaultValue: any;
  /** Constructor used to coerce the raw env string (Number, Boolean, String). */
  type?: Function;
}

export type PropClassType<T> = T & { __configProps: ConfigProp[] };

/**
 * Binds a class property to an environment variable.
 *
 * Env values are strings, so they are coerced to the property's declared
 * type: `number` via `Number()`, `boolean` from `true`/`false`/`1`/`0`.
 * The type comes from `emitDecoratorMetadata`, or from the default value
 * when metadata is unavailable. Unset or empty variables use `defaultValue`.
 *
 * @param envName - Name of the environment variable.
 * @param defaultValue - Value used when the variable is unset or empty.
 *
 * @example
 * class AppConfig {
 *   @Prop("PORT", 3000)
 *   port: number;
 * }
 */
export const Prop = <T>(envName: string, defaultValue?: T) => {
  return (target: any, propertyKey: string) => {
    const ctor = target.constructor;
    // Copy instead of push: a subclass must not mutate its parent's list.
    const inherited: ConfigProp[] = ctor.__configProps ?? [];
    ctor.__configProps = [
      ...inherited.filter((p) => p.propertyKey !== propertyKey),
      {
        propertyKey,
        envName,
        defaultValue,
        type:
          Reflect.getMetadata("design:type", target, propertyKey) ??
          (defaultValue as any)?.constructor,
      },
    ];
  };
};
