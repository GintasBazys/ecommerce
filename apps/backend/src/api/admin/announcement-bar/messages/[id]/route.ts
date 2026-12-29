import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { endsAfterStart, endsAfterStartIssue, scheduleDateField } from "../../../schedule-validators";
import { linkField } from "../../../link-validators";
import { ANNOUNCEMENT_BAR_MODULE } from "../../../../../modules/announcement-bar";
import AnnouncementBarModuleService from "../../../../../modules/announcement-bar/service";
import { deleteAnnouncementMessageWorkflow } from "../../../../../workflows/delete-announcement-message";
import { updateAnnouncementMessageWorkflow } from "../../../../../workflows/update-announcement-message";

export const PostAdminUpdateAnnouncementMessageSchema = z.object({
  message: z.string().min(1).optional(),
  link_url: linkField.nullable().optional(),
  is_active: z.boolean().optional(),
  starts_at: scheduleDateField,
  ends_at: scheduleDateField,
  sort_order: z.number().optional(),
}).refine(endsAfterStart, endsAfterStartIssue);

type PostAdminUpdateAnnouncementMessageBody = z.infer<typeof PostAdminUpdateAnnouncementMessageSchema>;

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const announcementBarModuleService: AnnouncementBarModuleService = req.scope.resolve(ANNOUNCEMENT_BAR_MODULE);
  const announcementMessage = await announcementBarModuleService.retrieveAnnouncementMessage(req.params.id);

  res.status(200).json({ announcementMessage });
}

export async function POST(req: AuthenticatedMedusaRequest<PostAdminUpdateAnnouncementMessageBody>, res: MedusaResponse) {
  const body = req.validatedBody;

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

export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await deleteAnnouncementMessageWorkflow(req.scope).run({
    input: {
      id: req.params.id,
    },
  });

  res.status(200).json(result);
}
