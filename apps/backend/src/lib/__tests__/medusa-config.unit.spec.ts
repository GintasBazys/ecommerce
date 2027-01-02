type Config = {
  projectConfig: { redisUrl?: string; http: { authMethodsPerActor: Record<string, string[]> }; databaseDriverOptions?: { ssl?: unknown } }
  modules: Record<string, { options?: { providers?: { id?: string }[] } }>
}

describe("medusa-config", () => {
  const env = { ...process.env }

  afterEach(() => {
    process.env = { ...env }
  })

  function loadConfig(overrides: Record<string, string>): Config {
    Object.assign(process.env, overrides)
    let config: Config | undefined
    jest.isolateModules(() => {
      // It would put the values of .env.test back over the test's own.
      jest.doMock("@medusajs/framework/utils", () => ({ ...jest.requireActual("@medusajs/framework/utils"), loadEnv: jest.fn() }))
      config = require("../../../medusa-config")
    })
    return config!
  }

  const authProviders = (config: Config) => config.modules.auth?.options?.providers?.map(({ id }) => id)
  const noSocialKeys = { GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "", FACEBOOK_CLIENT_ID: "", FACEBOOK_CLIENT_SECRET: "" }

  it("lets admins log in by password only", () => {
    expect(loadConfig({}).projectConfig.http.authMethodsPerActor.user).toEqual(["emailpass"])
  })

  it("registers only the social sign-ins that have keys", () => {
    expect(authProviders(loadConfig(noSocialKeys))).toEqual(["emailpass"])
    expect(authProviders(loadConfig({ ...noSocialKeys, FACEBOOK_CLIENT_ID: "id" }))).toEqual(["emailpass"])
    expect(authProviders(loadConfig({ ...noSocialKeys, GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" }))).toEqual(["emailpass", "google"])
  })

  it("checks the database's certificate, against the given CA if there is one", () => {
    const ssl = (overrides: Record<string, string>) => loadConfig(overrides).projectConfig.databaseDriverOptions?.ssl

    expect(ssl({ DATABASE_SSL: "true", DATABASE_SSL_CA: "" })).toEqual({ rejectUnauthorized: true, ca: undefined })
    expect(ssl({ DATABASE_SSL: "true", DATABASE_SSL_CA: "-----BEGIN CERTIFICATE-----\\nabc\\n-----END CERTIFICATE-----" })).toEqual({
      rejectUnauthorized: true,
      ca: "-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----",
    })
    expect(ssl({ DATABASE_SSL: "false" })).toBe(false)
  })

  it("keeps sessions out of the cache's Redis when there is another", () => {
    const redisUrl = (events: string) => loadConfig({ CACHE_REDIS_URL: "redis://cache", EVENTS_REDIS_URL: events }).projectConfig.redisUrl

    expect(redisUrl("redis://redis")).toBe("redis://redis")
    expect(redisUrl("")).toBe("redis://cache")
  })
})
