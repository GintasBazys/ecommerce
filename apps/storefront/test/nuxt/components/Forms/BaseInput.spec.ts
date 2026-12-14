import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseInput from '~/components/Forms/BaseInput.vue'

function mountInput(props: Record<string, unknown> = {}) {
    return mount(BaseInput, {
        props: { id: 'contact-email', label: 'Email', modelValue: '', ...props }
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

    it('links the hint and error to the input and marks it invalid', () => {
        const wrapper = mountInput({ hint: 'We reply within a day.', error: 'Email is required.' })
        const input = wrapper.get('input')

        expect(input.attributes('aria-invalid')).toBe('true')
        expect(input.attributes('aria-describedby')).toBe('contact-email-hint contact-email-error')
        expect(wrapper.get('#contact-email-error').text()).toBe('Email is required.')
        expect(wrapper.get('#contact-email-hint').text()).toBe('We reply within a day.')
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

    it('emits typed values and trims them with the trim modifier', async () => {
        const plain = mountInput()
        await plain.get('input').setValue('  name@example.com ')
        expect(plain.emitted('update:modelValue')?.at(-1)).toEqual(['  name@example.com '])

        const trimmed = mountInput({ modelModifiers: { trim: true } })
        await trimmed.get('input').setValue('  name@example.com ')
        expect(trimmed.emitted('update:modelValue')?.at(-1)).toEqual(['name@example.com'])
    })
})
