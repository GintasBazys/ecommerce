import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError, Modules } from "@medusajs/framework/utils";

interface AuthRequestBody {
    auth_id: string;
}

export const POST = async (req: AuthenticatedMedusaRequest<AuthRequestBody>, res: MedusaResponse) => {
    try {
        const { auth_id } = req.body;

        if (!auth_id) {
            throw new MedusaError(MedusaError.Types.INVALID_DATA, "auth_id is required");
        }

        const authModuleService = req.scope.resolve(Modules.AUTH);

        const authIdentity = await authModuleService.retrieveAuthIdentity(auth_id, {
            relations: ["provider_identities"],
        });

        if (!authIdentity?.provider_identities?.length) {
            throw new MedusaError(MedusaError.Types.NOT_FOUND, "Provider identity not found");
        }

        const providerIdentity = await authModuleService.retrieveProviderIdentity(authIdentity.provider_identities[0].id);

        res.json({
            authIdentity: providerIdentity,
        });
    } catch (error) {
        if (error instanceof MedusaError) {
            res.status(Number(error.code) || 400).json({ type: error.type, message: error.message });
            return;
        }

        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        res.status(500).json({ message: "An unexpected error occurred", error: errorMessage });
    }
};
