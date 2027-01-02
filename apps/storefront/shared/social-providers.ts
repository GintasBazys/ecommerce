// The social sign-ins the storefront supports, in the order their buttons are shown. Which of them the shop offers is up
// to Medusa (server/api/social/providers.get.ts).
export const SOCIAL_PROVIDER_NAMES = { google: "Google", facebook: "Facebook" } as const

export type SocialProvider = keyof typeof SOCIAL_PROVIDER_NAMES

export const SOCIAL_PROVIDERS = Object.keys(SOCIAL_PROVIDER_NAMES) as SocialProvider[]

export function isSocialProvider(value: unknown): value is SocialProvider {
    return SOCIAL_PROVIDERS.some((provider) => provider === value)
}
