[![tests](https://github.com/dev-ashishk/nest-env-config/actions/workflows/test.yml/badge.svg)](https://github.com/dev-ashishk/nest-env-config/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/@nodeflip/nest-env-config.svg)](https://www.npmjs.com/package/@nodeflip/nest-env-config)
[![downloads](https://img.shields.io/npm/dm/@nodeflip/nest-env-config.svg)](https://www.npmjs.com/package/@nodeflip/nest-env-config)

# @nodeflip/nest-env-config

Typed environment configuration for NestJS. Declare a class, mark each property with `@Prop("ENV_NAME", default)`, and inject the resolved values as a plain object.

```typescript
export class AppConfig {
  @Prop("APP_PORT", 3000)
  port: number; // APP_PORT=8080 gives 8080 (a number, not "8080")
}
```

## Installation

```bash
npm install @nodeflip/nest-env-config @nestjs/config
```

`@nestjs/common`, `@nestjs/config` and `reflect-metadata` are peer dependencies. Tested on Nest 7 and Nest 11.

## Usage

### 1. Define a config class

```typescript
import { Prop } from "@nodeflip/nest-env-config";

export class AppConfig {
  @Prop("APP_PORT", 3000)
  port: number;

  @Prop("APP_ENV", "development")
  env: string;

  @Prop("ENABLE_LOGGING", false)
  logging: boolean;

  @Prop("DATABASE_URL")
  databaseUrl: string;
}
```

### 2. Register it

```typescript
import { Module } from "@nestjs/common";
import { EnvironmentConfigModule } from "@nodeflip/nest-env-config";

import { AppConfig } from "./app.config";
import { DBConfig } from "./db.config";

@Module({
  imports: [
    EnvironmentConfigModule.forRoot({ configClass: AppConfig }),
    EnvironmentConfigModule.forRoot({ configClass: DBConfig, serviceName: "DB_CONFIG" }),
  ],
})
export class AppModule {}
```

A class registered without `serviceName` is injected as `EnvironmentConfigService`. Give every other class its own `serviceName`: two classes without one share an injection token, and you get only one of them.

### 3. Inject it

```typescript
import { Inject, Injectable } from "@nestjs/common";
import { EnvironmentConfigService } from "@nodeflip/nest-env-config";

import { AppConfig } from "./app.config";
import { DBConfig } from "./db.config";

@Injectable()
export class AppService {
  constructor(
    private readonly appConfig: EnvironmentConfigService<AppConfig>,
    @Inject("DB_CONFIG") private readonly dbConfig: EnvironmentConfigService<DBConfig>,
  ) {}

  getPort(): number {
    return this.appConfig.config.port;
  }
}
```

## How values are resolved

Values are read through `ConfigService` from `@nestjs/config`, so `.env` files and `process.env` both work. The module calls `ConfigModule.forRoot({ isGlobal: true })` for you.

| Env value | Result |
|---|---|
| unset or empty (`FOO=`) | the default from `@Prop` |
| `"8080"` on a `number` property | `8080` |
| `"0"` on a `number` property | `0`, not the default |
| `"true"` or `"1"` on a `boolean` property | `true` |
| `"false"` or `"0"` on a `boolean` property | `false` |
| `"abc"` on a `number`, `"yes"` on a `boolean` | startup fails with an error naming the variable |
| anything on a `string` property | the raw string |

The property type comes from TypeScript's `emitDecoratorMetadata`, which Nest projects turn on by default. Without it, the type of the default value is used.

Config classes can extend each other. A subclass gets its parent's properties, and the parent is left unchanged.

## Testing

Set env vars before compiling the testing module:

```typescript
import { Test } from "@nestjs/testing";
import { EnvironmentConfigModule, EnvironmentConfigService } from "@nodeflip/nest-env-config";

import { AppConfig } from "./app.config";

it("reads APP_PORT", async () => {
  process.env.APP_PORT = "8080";
  const module = await Test.createTestingModule({
    imports: [EnvironmentConfigModule.forRoot({ configClass: AppConfig })],
  }).compile();

  const { config } = module.get<EnvironmentConfigService<AppConfig>>(EnvironmentConfigService);
  expect(config.port).toBe(8080);
});
```

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md), and run `npm test` before opening a PR.

## License

MIT
