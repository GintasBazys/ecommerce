// Each tone has its own announcement prefix, `snackbar.<tone>` in i18n/locales.
export const SNACKBAR_TONES = ["success", "error", "info"] as const
export type SnackbarTone = (typeof SNACKBAR_TONES)[number]

type SnackbarState = {
    visible: boolean
    message: string
    tone: SnackbarTone
    // How long it stays open, in ms; AppSnackbar's side bar drains over this time.
    duration: number
    // Changes with every showSnackbar call, so the bar restarts when a new message replaces the current one.
    key: number
}

let snackbarTimer: ReturnType<typeof setTimeout> | null = null

export function useSnackbar() {
    const snackbar = useState<SnackbarState>("app-snackbar", () => ({
        visible: false,
        message: "",
        tone: "info",
        duration: 0,
        key: 0
    }))

    function closeSnackbar(): void {
        snackbar.value.visible = false

        if (snackbarTimer) {
            clearTimeout(snackbarTimer)
            snackbarTimer = null
        }
    }

    function showSnackbar(message: string, tone: SnackbarTone = "info", duration = 4500): void {
        snackbar.value = {
            visible: true,
            message,
            tone,
            duration,
            key: snackbar.value.key + 1
        }

        if (snackbarTimer) {
            clearTimeout(snackbarTimer)
        }

        snackbarTimer = setTimeout(() => {
            snackbar.value.visible = false
            snackbarTimer = null
        }, duration)
    }

    return {
        snackbar,
        showSnackbar,
        closeSnackbar
    }
}
