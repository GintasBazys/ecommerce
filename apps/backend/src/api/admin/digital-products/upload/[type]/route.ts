import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows";
import { MedusaError } from "@medusajs/framework/utils";

type UploadedFile = {
    originalname: string;
    mimetype: string;
    buffer: Buffer;
};

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
    const access = req.params.type === "main" ? "private" : "public";
    const input = (req as AuthenticatedMedusaRequest & { files?: UploadedFile[] }).files;

    if (!input?.length) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "No files were uploaded");
    }

    const { result } = await uploadFilesWorkflow(req.scope).run({
        input: {
            files: input?.map((f) => ({
                filename: f.originalname,
                mimeType: f.mimetype,
                content: f.buffer.toString("binary"),
                access,
            })),
        },
    });

    res.status(200).json({ files: result });
};
