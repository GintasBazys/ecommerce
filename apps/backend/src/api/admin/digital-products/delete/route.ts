import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { deleteFilesWorkflow } from "@medusajs/medusa/core-flows";
import { MedusaError } from "@medusajs/framework/utils";
import path from "path";

export const DELETE = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
    const { files } = req.body;

    //@ts-ignore
    if (!files || !Array.isArray(files) || files.length === 0) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "No files specified for deletion");
    }

    try {
        //@ts-ignore
        const filePaths = files.map((fileUrl) => {
            const filename = path.basename(fileUrl);
            return filename;
        });

        const { result } = await deleteFilesWorkflow(req.scope).run({
            input: {
                ids: [filePaths[0]],
            },
        });

        res.status(200).json({ message: "Files deleted successfully", result });
    } catch (error) {
        console.error("Error deleting files:", error);
        res.status(500).json({ error: "Failed to delete files", details: error.message });
    }
};
