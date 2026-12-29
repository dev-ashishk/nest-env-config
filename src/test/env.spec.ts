import { Test } from "@nestjs/testing";

import { EnvironmentConfigModule } from "../environment-config/environment-config.module";
import { EnvironmentConfigService } from "../environment-config/environment-config.service";
import { Prop } from "../environment-config/prop.decorator";

class BaseConfig {
  @Prop("T_NAME", "base")
  name: string;
}

class ChildConfig extends BaseConfig {
  @Prop("T_PORT", 3000)
  port: number;

  @Prop("T_DEBUG", true)
  debug: boolean;
}

const load = async <T>(configClass: new () => T) => {
  const module = await Test.createTestingModule({
    imports: [EnvironmentConfigModule.forRoot({ configClass })],
  }).compile();
  return module.get<EnvironmentConfigService<T>>(EnvironmentConfigService)
    .config;
};

describe("values from the environment", () => {
  afterEach(() => {
    delete process.env.T_NAME;
    delete process.env.T_PORT;
    delete process.env.T_DEBUG;
  });

  it("coerces numbers and booleans from env strings", async () => {
    process.env.T_PORT = "8080";
    process.env.T_DEBUG = "false";
    const config = await load(ChildConfig);
    expect(config.port).toBe(8080);
    expect(config.debug).toBe(false);
  });

  it("keeps explicit falsy values instead of falling back to defaults", async () => {
    process.env.T_PORT = "0";
    const config = await load(ChildConfig);
    expect(config.port).toBe(0);
  });

  it("fails at boot on a value that cannot be coerced", async () => {
    process.env.T_PORT = "eighty";
    await expect(load(ChildConfig)).rejects.toThrow('env "T_PORT"');
  });

  it("falls back to the default when the env var is empty", async () => {
    process.env.T_NAME = "";
    expect((await load(ChildConfig)).name).toBe("base");
  });

  it("inherits parent props without leaking child props into the parent", async () => {
    expect(await load(ChildConfig)).toEqual({
      name: "base",
      port: 3000,
      debug: true,
    });
    expect(await load(BaseConfig)).toEqual({ name: "base" });
  });
});
