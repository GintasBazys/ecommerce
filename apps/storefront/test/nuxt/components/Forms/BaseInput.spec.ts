import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { useNuxtApp } from '#app'
import BaseInput from '~/components/Forms/BaseInput.vue'

function mountInput(props: Record<string, unknown> = {}) {
    return mount(BaseInput, {
        props: { id: 'contact-email', label: 'Email', modelValue: '', ...props },
        // Mounted outside the Nuxt app, so the label's "(optional)" uses the app's translator directly.
        global: { mocks: { $t: useNuxtApp().$i18n.t } }
    })
}

describe('BaseInput', () => {
    it('labels the input and passes native attributes through', () => {
        const wrapper = mountInput({ type: 'email', name: 'email', required: true })
        const input = wrapper.get('input')

        expect(wrapper.get('label').attributes('for')).toBe('contact-email')
        expect(input.attributes('id')).toBe('contact-email')
        expect(input.attributes('type')).toBe('email')
        expect(input.attributes('name')).toBe('email')
        expect(input.attributes('required')).toBeDefined()
        expect(input.classes()).toContain('ui-field')
        expect(input.attributes('aria-invalid')).toBeUndefined()
        expect(input.attributes('aria-describedby')).toBeUndefined()
    })

    it('links the error to the input, keeps the caller description and marks it invalid', () => {
        const wrapper = mountInput({ error: 'Email is required.', 'aria-describedby': 'contact-help' })
        const input = wrapper.get('input')

        expect(input.attributes('aria-invalid')).toBe('true')
        expect(input.attributes('aria-describedby')).toBe('contact-help contact-email-error')
        expect(wrapper.get('#contact-email-error').text()).toBe('Email is required.')
    })

    it('marks optional fields in the label', () => {
        expect(mountInput({ optional: true }).get('label').text()).toBe('Email (optional)')
    })

    it('puts class on the wrapper so callers can place the field in a grid', () => {
        const wrapper = mountInput({ class: 'md:col-span-2' })

        expect(wrapper.classes()).toContain('md:col-span-2')
        expect(wrapper.get('input').classes()).not.toContain('md:col-span-2')
    })

    it('renders a textarea when multiline', () => {
        const wrapper = mountInput({ multiline: true, rows: '6' })

        expect(wrapper.find('input').exists()).toBe(false)
        expect(wrapper.get('textarea').attributes('rows')).toBe('6')
    })

    it('emits typed values and trims them with the trim modifier without rewriting the field', async () => {
        const plain = mountInput()
        await plain.get('input').setValue('  name@example.com ')
        expect(plain.emitted('update:modelValue')?.at(-1)).toEqual(['  name@example.com '])

        const trimmed = mountInput({ modelModifiers: { trim: true } })
        const input = trimmed.get('input')
        await input.setValue('Jane ')
        expect(trimmed.emitted('update:modelValue')?.at(-1)).toEqual(['Jane'])
        expect((input.element as HTMLInputElement).value).toBe('Jane ')
    })
})
