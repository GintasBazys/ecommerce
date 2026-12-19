import {
    AbstractAuthModuleProvider,
    MedusaError,
  } from "@medusajs/framework/utils"
  import type {
    AuthIdentityProviderService,
    AuthenticationInput,
    AuthenticationResponse,
    Logger,
  } from "@medusajs/framework/types"
  
  import crypto from "node:crypto"
  
  type Options = {
    clientId: string
    clientSecret: string
    callbackUrl?: string
    scopes?: string[]
    oauthVersion?: string
    stateTtl?: number
  }
  
  type InjectedDependencies = {
    logger: Logger
  }
  
  type OAuthState = {
    callbackUrl: string
  }
  
  type TokenResponse = {
    access_token?: string
    token_type?: string
    expires_in?: number
  }
  
  type FacebookPicture = { data?: { url?: string } }
  type FacebookProfile =
    | {
        id?: string
        name?: string
        email?: string
        picture?: FacebookPicture
      }
    | {
        error?: { message?: string; type?: string; code?: number }
      }
  
  export default class FacebookAuthProviderService extends AbstractAuthModuleProvider {
    static identifier = "facebook"
    static DISPLAY_NAME = "Facebook"
  
    protected logger_: Logger
    protected options_: Options
    protected oauthVersion_: string
  
    constructor(
      { logger }: InjectedDependencies,
      options: Options
    ) {
      super()
      this.logger_ = logger
      this.options_ = options
      this.oauthVersion_ = options.oauthVersion ?? "v22.0"
    }
  
    static validateOptions(options: unknown) {
      const o = options as Partial<Options> | undefined
      if (!o?.clientId || !o?.clientSecret) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Facebook auth provider requires clientId and clientSecret"
        )
      }
    }
  
    private get authBase() {
      return `https://www.facebook.com/${this.oauthVersion_}/dialog/oauth`
    }
    private get tokenUrl() {
      return `https://graph.facebook.com/${this.oauthVersion_}/oauth/access_token`
    }
    private get meUrl() {
      return `https://graph.facebook.com/${this.oauthVersion_}/me`
    }
  
    async authenticate(
      data: AuthenticationInput,
      authIdentityProviderService: AuthIdentityProviderService
    ): Promise<AuthenticationResponse> {
      const callbackUrl =
        (data.body?.callback_url as string | undefined) || this.options_.callbackUrl
  
      if (!callbackUrl) {
        return { success: false, error: "callback_url is required" }
      }
  
      const scopes = (this.options_.scopes ?? ["email", "public_profile"]).join(",")
      const state = crypto.randomBytes(32).toString("hex")
  
      // The Auth Module keeps OAuth state in the Caching Module, as Medusa's Google provider does.
      await authIdentityProviderService.setState(
        state,
        { callbackUrl } satisfies OAuthState,
        this.options_.stateTtl ?? 600
      )
  
      const params = new URLSearchParams({
        client_id: this.options_.clientId,
        redirect_uri: callbackUrl,
        response_type: "code",
        state,
        scope: scopes,
      })
  
      return {
        success: true,
        location: `${this.authBase}?${params.toString()}`,
      }
    }
  
    async validateCallback(
      data: AuthenticationInput,
      authIdentityProviderService: AuthIdentityProviderService
    ): Promise<AuthenticationResponse> {
      const code = data.query?.code as string | undefined
      const state = data.query?.state as string | undefined
      const providerError = data.query?.error as string | undefined
  
      if (providerError) {
        return { success: false, error: providerError }
      }
      if (!code) {
        return { success: false, error: "Missing OAuth code" }
      }
  
      // getState also deletes the entry, so a callback URL works once. Without a saved state the sign-in
      // was not started here, or it expired: refuse it, so another site cannot complete one for the shopper.
      const saved = state ? ((await authIdentityProviderService.getState(state)) as OAuthState | null) : null
      if (!saved?.callbackUrl) {
        return { success: false, error: "No state provided, or session expired" }
      }
      const callbackUrl = saved.callbackUrl
  
      const tokenParams = new URLSearchParams({
        client_id: this.options_.clientId,
        client_secret: this.options_.clientSecret,
        redirect_uri: callbackUrl,
        code,
      })
  
      const tokenRes = await fetch(`${this.tokenUrl}?${tokenParams.toString()}`)
      if (!tokenRes.ok) {
        const body = await tokenRes.text()
        return { success: false, error: `Token exchange failed: ${body}` }
      }
  
      const tokenJson = (await tokenRes.json()) as TokenResponse
      const accessToken = tokenJson.access_token
      if (!accessToken) {
        return { success: false, error: "No access token returned by Facebook" }
      }
  
      const fields = ["id", "name", "email", "picture"].join(",")
      const meParams = new URLSearchParams({
        access_token: accessToken,
        fields,
      })
      const meRes = await fetch(`${this.meUrl}?${meParams.toString()}`)
      const profile = (await meRes.json()) as FacebookProfile
  
      if ("error" in profile && profile.error) {
        const msg = profile.error?.message ?? "Unknown error fetching Facebook profile"
        return { success: false, error: `Facebook profile error: ${msg}` }
      }
  
      const entityId: string | undefined =
        (profile as Extract<FacebookProfile, { email?: string }>).email ||
        (profile as Extract<FacebookProfile, { id?: string }>).id
  
      if (!entityId) {
        return {
          success: false,
          error: "Could not derive an identifier from Facebook profile",
        }
      }
  
      let authIdentity
      try {
        authIdentity = await authIdentityProviderService.retrieve({
          entity_id: entityId,
        })
      } catch {
        const prof = profile as Extract<
          FacebookProfile,
          { id?: string; email?: string; name?: string; picture?: FacebookPicture }
        >
        authIdentity = await authIdentityProviderService.create({
          entity_id: entityId,
          user_metadata: {
            email: prof.email,
            name: prof.name,
            picture: prof?.picture?.data?.url,
            facebook_id: prof.id,
          },
          provider_metadata: {
            access_token: accessToken,
          },
        })
      }
  
      return { success: true, authIdentity }
    }
  
    async register(): Promise<AuthenticationResponse> {
      return {
        success: false,
        error:
          "Use the OAuth flow: POST /auth/{actor}/facebook, then /auth/{actor}/facebook/callback",
      }
    }
  
    async update(): Promise<AuthenticationResponse> {
      return { success: false, error: "Not implemented for Facebook" }
    }
  }
  