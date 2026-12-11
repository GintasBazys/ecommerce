export type OptionValue = string | number

export type SelectOption = {
    value?: OptionValue
    label?: string
    text?: string
    title?: string
    disabled?: boolean
}

export type NormalizedSelectOption = {
    key: string
    value: OptionValue | ""
    label: string
    disabled: boolean
}

// What TurnstileChallenge exposes to the form that contains it.
export type TurnstileChallengeInstance = {
    getToken: () => Promise<string | null>
    reset: () => void
    showVerificationFailed: () => void
}
