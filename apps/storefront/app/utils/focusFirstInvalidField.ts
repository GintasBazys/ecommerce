// After a failed submit, moves focus to the first field marked aria-invalid, so keyboard and screen reader
// users land on the problem instead of staying on the submit button. Pass the form (the submit event's
// currentTarget, read before any await); the error markers render on the next tick.
export async function focusFirstInvalidField(form: EventTarget | null): Promise<void> {
    await nextTick()

    if (form instanceof HTMLElement) {
        form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    }
}
