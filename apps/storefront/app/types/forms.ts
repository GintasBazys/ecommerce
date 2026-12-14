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

// The label, help and error contract shared by FormField and the field components built on it
// (BaseInput, PasswordInput).
export type FieldProps = {
    id: string
    label: string
    // Shown under the control and linked to it; marks the control invalid.
    error?: string
    // Help text shown under the control and linked to it.
    hint?: string
    // Adds a muted "(optional)" to the label.
    optional?: boolean
    // Announces the error as it appears (role="alert"), for errors that arrive after submitting, such as
    // a server response. Validation errors shown while editing stay quiet.
    announceError?: boolean
    // Marks the control invalid without a message of its own, for an error shown elsewhere (pair with
    // aria-describedby pointing at that message).
    invalid?: boolean
}
