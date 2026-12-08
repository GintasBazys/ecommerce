import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'

import type { AddressErrors } from '~/types/checkout'
import type { Address } from '~/types/interfaces'

import CheckoutAddressStep from '~/components/Checkout/CheckoutAddressStep.vue'
import { cleanupMountedWrappers, trackWrapper } from '~~/test/utils/dom'

const emptyAddress: Address = {
    first_name: '',
    last_name: '',
    address_1: '',
    address_2: '',
    city: '',
    province: '',
    postal_code: '',
    country_code: '',
    phone: ''
}
const emptyErrors: AddressErrors = {
    first_name: '',
    last_name: '',
    address_1: '',
    city: '',
    province: '',
    postal_code: '',
    country_code: '',
    phone: ''
}

async function mountAddressStep(
    regionProps: { isRegionReady: boolean; isRegionLoading: boolean; regionErrorMessage: string | null },
    overrides: Record<string, unknown> = {}
) {
    return trackWrapper(await mountSuspended(CheckoutAddressStep, {
        props: {
            currentStep: 'address',
            identityCompleted: true,
            addressCompleted: false,
            useSeparateShipping: false,
            billingAddress: { ...emptyAddress },
            shippingAddress: { ...emptyAddress },
            billingErrors: { ...emptyErrors },
            shippingErrors: { ...emptyErrors },
            countries: [],
            savedAddresses: [],
            isSavedAddressesLoading: false,
            savedAddressesError: null,
            selectedBillingSavedAddressId: '',
            selectedShippingSavedAddressId: '',
            isSubmitting: false,
            ...regionProps,
            ...overrides
        }
    }))
}

describe('CheckoutAddressStep regional state', () => {
    afterEach(() => cleanupMountedWrappers())

    it('distinguishes loading and disables country selection and continuation', async () => {
        const wrapper = await mountAddressStep({ isRegionReady: false, isRegionLoading: true, regionErrorMessage: null })

        expect(wrapper.text()).toContain('Loading delivery countries and regional prices...')
        expect(wrapper.get('select').attributes('disabled')).toBeDefined()
        expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    })

    it('shows a regional failure without enabling dependent controls', async () => {
        const wrapper = await mountAddressStep({
            isRegionReady: false,
            isRegionLoading: false,
            regionErrorMessage: 'Regional pricing is temporarily unavailable.'
        })

        expect(wrapper.text()).toContain('Regional pricing is temporarily unavailable.')
        expect(wrapper.get('select').attributes('disabled')).toBeDefined()
        expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    })

    it('collapses to a one-line address with Edit once the payment step is open', async () => {
        const wrapper = await mountAddressStep(
            { isRegionReady: true, isRegionLoading: false, regionErrorMessage: null },
            {
                currentStep: 'payment',
                addressCompleted: true,
                billingAddress: { ...emptyAddress, first_name: 'Ada', last_name: 'Lovelace', address_1: 'Main St 1', postal_code: '10001', city: 'Vilnius', country_code: 'lt' }
            }
        )

        expect(wrapper.find('form').exists()).toBe(false)
        expect(wrapper.text()).toContain('Ada Lovelace, Main St 1, 10001 Vilnius, LT')

        await wrapper.findAll('button').find((button) => button.text().startsWith('Edit'))!.trigger('click')
        expect(wrapper.emitted('edit')).toHaveLength(1)
    })

    it('stays closed until the contact step is done', async () => {
        const wrapper = await mountAddressStep({ isRegionReady: true, isRegionLoading: false, regionErrorMessage: null }, { identityCompleted: false })

        expect(wrapper.find('form').exists()).toBe(false)
        expect(wrapper.get('h2').text()).toContain('Delivery address')
    })

    it('links field errors to their inputs and emits typed values', async () => {
        const wrapper = await mountAddressStep(
            { isRegionReady: true, isRegionLoading: false, regionErrorMessage: null },
            { billingErrors: { ...emptyErrors, city: 'Enter a city.' } }
        )

        const city = wrapper.get('#checkout-billing-city')
        expect(city.attributes('aria-invalid')).toBe('true')
        expect(wrapper.get(`#${city.attributes('aria-describedby')}`).text()).toBe('Enter a city.')
        expect(wrapper.get('#checkout-billing-first-name').attributes('aria-describedby')).toBeUndefined()
        expect(wrapper.get('#checkout-billing-phone').attributes('type')).toBe('tel')

        await wrapper.get('#checkout-billing-postal-code').setValue('10001')
        expect(wrapper.emitted('update:billingField')?.at(-1)).toEqual([{ field: 'postal_code', value: '10001' }])
    })

    it('waits for sign-in and saved addresses before showing the form', async () => {
        const ready = { isRegionReady: true, isRegionLoading: false, regionErrorMessage: null }

        for (const overrides of [{ isPreparing: true }, { isSavedAddressesLoading: true }]) {
            const wrapper = await mountAddressStep(ready, overrides)

            expect(wrapper.find('form').exists()).toBe(false)
            expect(wrapper.get('[role="status"]').text()).toContain('Loading your saved addresses')
        }
    })
})
