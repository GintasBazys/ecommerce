import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"
import { h } from "vue"

import PasswordInput from "~/components/Forms/PasswordInput.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

describe("PasswordInput", () => {
    afterEach(() => cleanupMountedWrappers())

    it("toggles between hidden and visible text and passes attributes to the input", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(PasswordInput, {
                props: { id: "pw", label: "Password", modelValue: "secret", autocomplete: "new-password", invalid: true },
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
        const wrapper = trackWrapper(await mountSuspended(PasswordInput, { props: { id: "pw", label: "Password", modelValue: "" } }))
        const input = wrapper.get("input")
        // Browser autofill sets the value and fires input, like typing.
        await input.setValue("Gen-erated-Pass1")

        await wrapper.get("button").trigger("click")

        expect(input.attributes("type")).toBe("text")
        expect((input.element as HTMLInputElement).value).toBe("Gen-erated-Pass1")
        expect(input.attributes("passwordrules")).toBeUndefined()
    })

    it("updates the bound value as the user types", async () => {
        const wrapper = trackWrapper(await mountSuspended(PasswordInput, { props: { id: "pw", label: "Password", modelValue: "" } }))

        await wrapper.get("input").setValue("new-value")

        expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual(["new-value"])
    })

    it("labels the input and links the hint and error after the caller's own description", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(PasswordInput, {
                props: { id: "pw", label: "New password", modelValue: "", hint: "At least 8 characters.", error: "Too short." },
                attrs: { "aria-describedby": "shared-note", class: "sm:col-span-2" }
            })
        )
        const input = wrapper.get("input")

        expect(wrapper.get('label[for="pw"]').text()).toBe("New password")
        expect(wrapper.classes()).toContain("sm:col-span-2")
        expect(input.attributes("aria-describedby")).toBe("shared-note pw-hint pw-error")
        expect(input.attributes("aria-invalid")).toBe("true")
        expect(wrapper.get("#pw-hint").text()).toBe("At least 8 characters.")
        expect(wrapper.get("#pw-error").text()).toBe("Too short.")
    })

    it("renders content beside the label", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(PasswordInput, {
                props: { id: "pw", label: "Password", modelValue: "" },
                slots: { "label-action": () => h("a", { href: "/reset" }, "Forgot password?") }
            })
        )

        expect(wrapper.get('a[href="/reset"]').text()).toBe("Forgot password?")
        expect(wrapper.get('label[for="pw"]').text()).toBe("Password")
    })
})
