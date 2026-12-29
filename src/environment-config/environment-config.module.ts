import { DynamicModule, Module, Type } from "@nestjs/common";

import { loadConfig } from "./load-config";

export interface EnvironmentConfigModuleOptions {
  /** `@Prop` classes to register. Each one is injectable by its own type. */
  configClasses: Type<unknown>[];
  /** Make the config classes injectable in every module. Default `false`. */
  isGlobal?: boolean;
}

/**
 * Registers `@Prop` config classes as providers.
 *
 * Values come from `process.env` when the app starts. To load a `.env` file,
 * import `ConfigModule.forRoot()` from `@nestjs/config`, use
 * `node --env-file=.env`, or import `dotenv/config` before bootstrapping.
 */
@Module({})
export class EnvironmentConfigModule {
  static forRoot({
    configClasses,
    isGlobal = false,
  }: EnvironmentConfigModuleOptions): DynamicModule {
    return {
      module: EnvironmentConfigModule,
      global: isGlobal,
      providers: configClasses.map((cls) => ({
        provide: cls,
        useFactory: () => loadConfig(cls),
      })),
      exports: configClasses,
    };
  }
}
