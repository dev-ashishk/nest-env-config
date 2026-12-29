[![tests](https://github.com/dev-ashishk/nest-env-config/actions/workflows/test.yml/badge.svg)](https://github.com/dev-ashishk/nest-env-config/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/@nodeflip/nest-env-config.svg)](https://www.npmjs.com/package/@nodeflip/nest-env-config)
[![downloads](https://img.shields.io/npm/dm/@nodeflip/nest-env-config.svg)](https://www.npmjs.com/package/@nodeflip/nest-env-config)

# @nodeflip/nest-env-config

Typed environment config for NestJS with one decorator and no runtime dependencies. Mark properties with `@Prop`, register the class, and inject it like any other provider. A missing or malformed variable stops the app at startup, before it serves a request.

```typescript
export class AppConfig {
  @Prop("DATABASE_URL")
  databaseUrl: string; // required

  @Prop("PORT", 3000)
  port: number; // PORT=8080 gives the number 8080
}
```

## Installation

```bash
npm install @nodeflip/nest-env-config
```

`@nestjs/common` and `reflect-metadata` are peer dependencies, already present in any Nest app. Tested on Nest 7 and Nest 11.

## Usage

### 1. Define a config class

```typescript
import { Prop } from "@nodeflip/nest-env-config";

export class AppConfig {
  @Prop("DATABASE_URL")
  databaseUrl: string;

  @Prop("PORT", 3000)
  port: number;

  @Prop("ENABLE_LOGGING", false)
  logging: boolean;

  @Prop("SENTRY_DSN", undefined)
  sentryDsn?: string;

  get baseUrl(): string {
    return `http://localhost:${this.port}`;
  }
}
```

The second argument decides whether a variable is required:

| Declaration | When the variable is unset or empty |
|---|---|
| `@Prop("DATABASE_URL")` | startup fails |
| `@Prop("PORT", 3000)` | `3000` |
| `@Prop("SENTRY_DSN", undefined)` | `undefined` |

The injected value is an instance of your class, not a plain object, so getters and methods work.

### 2. Register it

```typescript
import { Module } from "@nestjs/common";
import { EnvironmentConfigModule } from "@nodeflip/nest-env-config";

import { AppConfig } from "./app.config";
import { DbConfig } from "./db.config";

@Module({
  imports: [
    EnvironmentConfigModule.forRoot({
      configClasses: [AppConfig, DbConfig],
      isGlobal: true,
    }),
  ],
})
export class AppModule {}
```

With `isGlobal: true`, every module can inject the classes. Without it, only modules that import this one can.

### 3. Inject it

```typescript
import { Injectable } from "@nestjs/common";

import { AppConfig } from "./app.config";

@Injectable()
export class AppService {
  constructor(private readonly config: AppConfig) {}

  getPort(): number {
    return this.config.port;
  }
}
```

You don't need a string token or `@Inject`, because the class itself is the injection token.

### Outside dependency injection

`loadConfig` builds the same object without Nest. It's useful in `main.ts`, scripts and unit tests:

```typescript
import { loadConfig } from "@nodeflip/nest-env-config";

const { port } = loadConfig(AppConfig);
await app.listen(port);

// In a test, pass the variables instead of touching process.env:
const config = loadConfig(AppConfig, { DATABASE_URL: "postgres://localhost/test" });
```

## How values are resolved

Values are read from `process.env` when the app starts. This package does not load `.env` files. Use one of these:

- `ConfigModule.forRoot()` from `@nestjs/config`, imported anywhere in your app
- `node --env-file=.env` on Node 20.6 or later
- `import "dotenv/config"` at the top of `main.ts`

Each value is converted to the property's declared type:

| Env value | Result |
|---|---|
| `"8080"` on a `number` | `8080` |
| `"0"` on a `number` | `0`, not the default |
| `"true"` or `"1"` on a `boolean` | `true` |
| `"false"` or `"0"` on a `boolean` | `false` |
| `"abc"` on a `number`, `"yes"` on a `boolean` | startup fails |
| anything on a `string` | the raw string |

The type comes from TypeScript's `emitDecoratorMetadata`, which Nest projects turn on by default. Without it, the type of the default value is used.

When validation fails, one error lists every problem:

```
Error: Invalid environment for AppConfig:
  - DATABASE_URL is required
  - PORT must be a number
```

Rejected values are left out of the message on purpose, because they may be secrets that would otherwise end up in your logs.

Config classes can extend each other. A subclass gets its parent's properties, and the parent is left unchanged.

## Migrating from 1.x

1. Register classes in one call. `forRoot({ configClass: A, serviceName: "X" })` becomes `forRoot({ configClasses: [A] })`.
2. Inject the class. `EnvironmentConfigService<A>` and `@Inject("X")` become `constructor(private readonly config: A)`. Replace `service.config.port` with `config.port`.
3. Check every `@Prop` without a default. Those are now required. Add `undefined` as the default for any that should stay optional.
4. Load `.env` yourself. 1.x called `ConfigModule.forRoot()` for you; 2.0 does not. If you relied on that, add one of the options above.
5. Check your number and boolean values. 1.x returned every value as a string, so `"false"` was truthy. 2.0 returns real numbers and booleans, and stops at startup on values it cannot convert.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md), and run `npm test` before opening a PR.

## License

MIT
