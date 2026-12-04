import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { ANNOUNCEMENT_BAR_MODULE } from "../../../../../modules/announcement-bar";
import AnnouncementBarModuleService from "../../../../../modules/announcement-bar/service";
import { deleteAnnouncementMessageWorkflow } from "../../../../../workflows/delete-announcement-message";
import { updateAnnouncementMessageWorkflow } from "../../../../../workflows/update-announcement-message";

const dateField = z.preprocess(
  (val) => {
    if (val === "" || val === undefined) {
      return undefined;
    }

    if (val === null) {
      return null;
    }

    if (typeof val === "string") {
      return new Date(val);
    }

    return val;
  },
  z.date().nullable().optional()
);

export const PostAdminUpdateAnnouncementMessageSchema = z.object({
  message: z.string().min(1).optional(),
  link_url: z.string().url().nullable().optional(),
  is_active: z.boolean().optional(),
  starts_at: dateField,
  ends_at: dateField,
  sort_order: z.number().optional(),
});

type PostAdminUpdateAnnouncementMessageBody = z.infer<typeof PostAdminUpdateAnnouncementMessageSchema>;

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const announcementBarModuleService: AnnouncementBarModuleService = req.scope.resolve(ANNOUNCEMENT_BAR_MODULE);
  const announcementMessage = await announcementBarModuleService.retrieveAnnouncementMessage(req.params.id);

  res.status(200).json({ announcementMessage });
}

export async function POST(req: MedusaRequest<PostAdminUpdateAnnouncementMessageBody>, res: MedusaResponse) {
  const parsedBody = PostAdminUpdateAnnouncementMessageSchema.safeParse(req.validatedBody ?? req.body);

  if (!parsedBody.success) {
    res.status(400).json({
      type: "invalid_data",
      message: "Invalid request body",
      errors: z.treeifyError(parsedBody.error),
    });
    return;
  }

  const body = parsedBody.data;

  const { result } = await updateAnnouncementMessageWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      message: body.message,
      link_url: body.link_url,
      is_active: body.is_active,
      starts_at: body.starts_at,
      ends_at: body.ends_at,
      sort_order: body.sort_order,
    },
  });

  res.status(200).json(result);
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await deleteAnnouncementMessageWorkflow(req.scope).run({
    input: {
      id: req.params.id,
    },
  });

  res.status(200).json(result);
}
