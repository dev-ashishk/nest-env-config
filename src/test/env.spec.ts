import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

import { Injectable, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { Test } from "@nestjs/testing";

import { EnvironmentConfigModule, loadConfig, Prop } from "../index";

class BaseConfig {
  @Prop("T_NAME", "base")
  name: string;
}

class AppConfig extends BaseConfig {
  @Prop("T_PORT", 3000)
  port: number;

  @Prop("T_DEBUG", true)
  debug: boolean;

  @Prop("T_SENTRY_DSN", undefined)
  sentryDsn?: string;

  get url(): string {
    return `http://localhost:${this.port}`;
  }
}

class DbConfig {
  @Prop("T_DB_URL")
  url: string;

  @Prop("T_DB_POOL", 10)
  pool: number;
}

describe("loadConfig", () => {
  it("coerces numbers and booleans from env strings", () => {
    const config = loadConfig(AppConfig, { T_PORT: "8080", T_DEBUG: "false" });
    expect(config.port).toBe(8080);
    expect(config.debug).toBe(false);
  });

  it("keeps explicit falsy values instead of falling back to defaults", () => {
    expect(loadConfig(AppConfig, { T_PORT: "0" }).port).toBe(0);
  });

  it("uses the default when the variable is unset or empty", () => {
    const config = loadConfig(AppConfig, { T_NAME: "" });
    expect(config.name).toBe("base");
    expect(config.port).toBe(3000);
  });

  it("treats an explicit undefined default as optional", () => {
    expect(loadConfig(AppConfig, {}).sentryDsn).toBeUndefined();
  });

  it("returns an instance, so getters work", () => {
    const config = loadConfig(AppConfig, { T_PORT: "8080" });
    expect(config).toBeInstanceOf(AppConfig);
    expect(config.url).toBe("http://localhost:8080");
  });

  it("reports every missing or invalid variable in one error", () => {
    expect(() => loadConfig(DbConfig, { T_DB_POOL: "lots" })).toThrow(
      /DbConfig[\s\S]*T_DB_URL is required[\s\S]*T_DB_POOL/
    );
  });

  it("does not echo the rejected value, which may be a secret", () => {
    expect(() =>
      loadConfig(DbConfig, { T_DB_URL: "x", T_DB_POOL: "hunter2" })
    ).toThrow(expect.objectContaining({ message: expect.not.stringContaining("hunter2") }));
  });

  it("inherits parent props without leaking child props into the parent", () => {
    expect(Object.keys(loadConfig(AppConfig, {})).sort()).toEqual(
      ["debug", "name", "port", "sentryDsn"]
    );
    expect({ ...loadConfig(BaseConfig, {}) }).toEqual({ name: "base" });
  });
});

describe("EnvironmentConfigModule", () => {
  afterEach(() => {
    delete process.env.T_PORT;
    delete process.env.T_DB_URL;
  });

  @Injectable()
  class Consumer {
    constructor(readonly app: AppConfig, readonly db: DbConfig) {}
  }

  it("injects each config class by its own type", async () => {
    process.env.T_PORT = "8080";
    process.env.T_DB_URL = "postgres://localhost/app";
    const module = await Test.createTestingModule({
      imports: [EnvironmentConfigModule.forRoot({ configClasses: [AppConfig, DbConfig] })],
      providers: [Consumer],
    }).compile();

    const consumer = module.get(Consumer);
    expect(consumer.app.port).toBe(8080);
    expect(consumer.db.url).toBe("postgres://localhost/app");
  });

  it("makes config injectable everywhere when isGlobal is set", async () => {
    @Module({ providers: [Consumer], exports: [Consumer] })
    class FeatureModule {}

    process.env.T_DB_URL = "postgres://localhost/app";
    const module = await Test.createTestingModule({
      imports: [
        EnvironmentConfigModule.forRoot({ configClasses: [AppConfig, DbConfig], isGlobal: true }),
        FeatureModule,
      ],
    }).compile();

    expect(module.get(Consumer).app.port).toBe(3000);
  });

  it("fails at startup when a required variable is missing", async () => {
    await expect(
      Test.createTestingModule({
        imports: [EnvironmentConfigModule.forRoot({ configClasses: [DbConfig] })],
      }).compile()
    ).rejects.toThrow("T_DB_URL is required");
  });

  it("reads a .env file loaded by the app's own ConfigModule.forRoot", async () => {
    const dir = mkdtempSync(join(tmpdir(), "nest-env-config-"));
    writeFileSync(join(dir, ".env"), "T_DB_URL=postgres://from-dotenv/app\n");

    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ envFilePath: join(dir, ".env") }),
        EnvironmentConfigModule.forRoot({ configClasses: [DbConfig] }),
      ],
    }).compile();

    expect(module.get(DbConfig).url).toBe("postgres://from-dotenv/app");
  });
});
