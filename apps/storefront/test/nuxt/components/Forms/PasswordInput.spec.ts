import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import PasswordInput from "~/components/Forms/PasswordInput.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

describe("PasswordInput", () => {
    afterEach(() => cleanupMountedWrappers())

    it("toggles between hidden and visible text and passes attributes to the input", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(PasswordInput, {
                props: { id: "pw", modelValue: "secret", autocomplete: "new-password", invalid: true },
                attrs: { name: "password", "aria-describedby": "pw-hint" }
            })
        )
        const input = wrapper.get("input")
        const toggle = wrapper.get('button[aria-controls="pw"]')

        expect(input.attributes("type")).toBe("password")
        expect(input.attributes("name")).toBe("password")
        expect(input.attributes("aria-describedby")).toBe("pw-hint")
        expect(input.attributes("aria-invalid")).toBe("true")
        expect(input.attributes("autocomplete")).toBe("new-password")
        expect(input.attributes("passwordrules")).toContain("required: upper")
        expect(toggle.text()).toBe("Show password")

        await toggle.trigger("click")

        expect(input.attributes("type")).toBe("text")
        expect(toggle.text()).toBe("Hide password")
    })

    it("keeps the value when revealing a password the browser filled in", async () => {
        const wrapper = trackWrapper(await mountSuspended(PasswordInput, { props: { id: "pw", modelValue: "" } }))
        const input = wrapper.get("input")
        // Browser autofill sets the value and fires input, like typing.
        await input.setValue("Gen-erated-Pass1")

        await wrapper.get("button").trigger("click")

        expect(input.attributes("type")).toBe("text")
        expect((input.element as HTMLInputElement).value).toBe("Gen-erated-Pass1")
        expect(input.attributes("passwordrules")).toBeUndefined()
    })

    it("updates the bound value as the user types", async () => {
        const wrapper = trackWrapper(await mountSuspended(PasswordInput, { props: { id: "pw", modelValue: "" } }))

        await wrapper.get("input").setValue("new-value")

        expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual(["new-value"])
    })
})
