import { DynamicModule, Module, Provider } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";

import { EnvironmentConfigService } from "./environment-config.service";
import { PropClassType } from "./prop.decorator";

export interface EnvironmentConfigModuleOptions<T> {
  serviceName?: string;
  configClass: T;
}

/**
 * Registers `EnvironmentConfigService` providers for `@Prop` config classes.
 */
@Module({})
export class EnvironmentConfigModule {
  /**
   * @param options - One config class, or several. Each gets its own provider,
   *   injected by `serviceName` when given, else by `EnvironmentConfigService`.
   *   Register at most one class without a `serviceName`.
   */
  static forRoot<T>(
    options:
      | EnvironmentConfigModuleOptions<T>
      | EnvironmentConfigModuleOptions<T>[]
  ): DynamicModule {
    const providers: Provider[] = [].concat(options).map(
      (option: EnvironmentConfigModuleOptions<T>) => ({
        provide: option.serviceName ?? EnvironmentConfigService,
        useFactory: (configService: ConfigService) =>
          new EnvironmentConfigService<T>(
            configService,
            option.configClass as PropClassType<T>
          ),
        inject: [ConfigService],
      })
    );

    return {
      module: EnvironmentConfigModule,
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      providers: [...providers, ConfigService],
      exports: [...providers, ConfigService],
    };
  }
}
