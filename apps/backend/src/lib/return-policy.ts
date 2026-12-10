// Return rules shared by the return workflows and the email templates. No Medusa imports: the React
// Email preview bundles the templates without Medusa's database drivers.

// Days after delivery an item can be returned. Matches RETURN_WINDOW_DAYS in the storefront
// (apps/storefront/shared/returns.ts), which enforces it.
export const RETURN_WINDOW_DAYS = 30
// Days the customer has to hand a return to the carrier after we send the label.
export const RETURN_SHIP_BY_DAYS = 14
