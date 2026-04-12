import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { deleteFilesWorkflow } from "@medusajs/medusa/core-flows";
import { MedusaError } from "@medusajs/framework/utils";
import path from "path";

export const DeleteDigitalProductFilesSchema = z.object({
    files: z.array(z.string()).min(1, "No files specified for deletion"),
});

type DeleteDigitalProductFilesInput = z.infer<typeof DeleteDigitalProductFilesSchema>;

export const DELETE = async (
    req: AuthenticatedMedusaRequest<DeleteDigitalProductFilesInput>,
    res: MedusaResponse
) => {
    const { files } = req.validatedBody;

    if (!files.length) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "No files specified for deletion");
    }

    try {
        const filePaths = files.map((fileUrl) => {
            return path.basename(fileUrl);
        });

        const { result } = await deleteFilesWorkflow(req.scope).run({
            input: {
                ids: filePaths,
            },
        });

        res.status(200).json({ message: "Files deleted successfully", result });
    } catch (error) {
        console.error("Error deleting files:", error);
        res.status(500).json({
            error: "Failed to delete files",
            details: error instanceof Error ? error.message : "Unknown error",
        });
    }
};
