import { startSocialSignIn } from "#server/utils/social-state"

export default defineEventHandler((event) => startSocialSignIn(event, "facebook"))
