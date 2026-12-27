import { requireSessionCartId } from "#server/utils/cart"
import { customerError } from "#server/utils/errors"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { isValidEmail, toTrimmedString } from "~~/shared/validation"

interface GuestBody {
    email: string
    first_name: string
    last_name: string
    phone?: string
}

export default defineEventHandler(async (event) => {
    const body = await readBody<GuestBody>(event)

    const trustedCartId = requireSessionCartId(event)
    const email = toTrimmedString(body?.email)

    if (!isValidEmail(email)) {
        throw customerError(400, "api.validation.email")
    }

    try {
        return await fetchMedusaJson(
            event,
            `/store/carts/${trustedCartId}`,
            {
                method: "POST",
                body: JSON.stringify({
                    email,
                    additional_data: {
                        guest: {
                            first_name: body.first_name,
                            last_name: body.last_name,
                            phone: body.phone || ""
                        }
                    },
                    metadata: {
                        guest: {
                            first_name: body.first_name,
                            last_name: body.last_name,
                            phone: body.phone || ""
                        }
                    }
                })
            }
        )
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to save the guest details on the cart")
    }
})
