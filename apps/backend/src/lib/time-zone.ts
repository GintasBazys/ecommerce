// The time zone the shop's dates are written in, in emails and invoices, whatever the server runs in. The same as
// the storefront's (apps/storefront/shared/time-zone.ts; a storefront unit test checks they match). No Medusa
// imports, since the email templates import this and the React Email preview bundles them.
export const SHOP_TIME_ZONE = "Europe/Vilnius"
