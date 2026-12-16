import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import { useNuxtApp } from '#app'
import FormField from '~/components/Forms/FormField.vue'

type SlotProps = { id: string; describedBy: string | undefined; invalid: true | undefined }

function mountField(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    return mount(FormField, {
        props: { id: 'country', label: 'Country', ...props },
        // Mounted outside the Nuxt app, so the label's "(optional)" uses the app's translator directly.
        global: { mocks: { $t: useNuxtApp().$i18n.t } },
        slots: {
            default: (field: SlotProps) =>
                h('select', { id: field.id, 'aria-describedby': field.describedBy, 'aria-invalid': field.invalid }),
            ...slots
        }
    })
}

describe('FormField', () => {
    it('labels the control and leaves it valid and undescribed by default', () => {
        const wrapper = mountField()
        const control = wrapper.get('select')

        expect(wrapper.get('label').attributes('for')).toBe('country')
        expect(wrapper.get('label').text()).toBe('Country')
        expect(control.attributes('aria-invalid')).toBeUndefined()
        expect(control.attributes('aria-describedby')).toBeUndefined()
    })

    it('describes the control by extra ids, the hint and the error, in that order', () => {
        const wrapper = mountField({ describedBy: 'delivery-note', hint: 'Where we ship.', error: 'Choose a country.' })
        const control = wrapper.get('select')

        expect(control.attributes('aria-describedby')).toBe('delivery-note country-hint country-error')
        expect(control.attributes('aria-invalid')).toBe('true')
        expect(wrapper.get('#country-hint').text()).toBe('Where we ship.')
        expect(wrapper.get('#country-error').text()).toBe('Choose a country.')
        expect(wrapper.get('#country-error').attributes('role')).toBeUndefined()
    })

    it('announces errors that arrive after submitting when asked', () => {
        const wrapper = mountField({ error: 'We could not check that email.', announceError: true })

        expect(wrapper.get('#country-error').attributes('role')).toBe('alert')
    })

    it('marks the control invalid for an error shown elsewhere', () => {
        const wrapper = mountField({ invalid: true, describedBy: 'credentials-error' })

        expect(wrapper.get('select').attributes('aria-invalid')).toBe('true')
        expect(wrapper.get('select').attributes('aria-describedby')).toBe('credentials-error')
        expect(wrapper.find('#country-error').exists()).toBe(false)
    })

    it('renders optional labels, content beside the label and rich error content', () => {
        const wrapper = mountField(
            { optional: true, error: 'Taken.' },
            { 'label-action': () => h('a', { href: '/help' }, 'Help'), error: () => h('a', { href: '/signin' }, 'Sign in instead') }
        )

        expect(wrapper.get('label').text()).toBe('Country (optional)')
        expect(wrapper.get('a[href="/help"]').text()).toBe('Help')
        expect(wrapper.get('#country-error a').text()).toBe('Sign in instead')
    })
})
