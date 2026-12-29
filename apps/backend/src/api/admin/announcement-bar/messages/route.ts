import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { endsAfterStart, endsAfterStartIssue, scheduleDateField } from "../../schedule-validators";
import { linkField } from "../../link-validators";
import { createFindParams } from "@medusajs/medusa/api/utils/validators";
import { ANNOUNCEMENT_BAR_MODULE } from "../../../../modules/announcement-bar";
import AnnouncementBarModuleService from "../../../../modules/announcement-bar/service";
import { createAnnouncementMessageWorkflow } from "../../../../workflows/create-announcement-message";

export const GetAdminAnnouncementMessagesSchema = createFindParams({ limit: 50 }).merge(
  z.object({
    q: z.string().optional(),
    is_active: z.preprocess(
      (val) => {
        if (val && typeof val === "string") {
          if (val === "true") {
            return true;
          }

          if (val === "false") {
            return false;
          }
        }

        return val;
      },
      z.boolean().optional()
    ),
  })
);

export const PostAdminCreateAnnouncementMessageSchema = z.object({
  message: z.string().min(1),
  link_url: linkField.nullable().optional(),
  is_active: z.boolean().optional(),
  starts_at: scheduleDateField,
  ends_at: scheduleDateField,
  sort_order: z.number().optional(),
}).refine(endsAfterStart, endsAfterStartIssue);

type GetAdminAnnouncementMessagesQuery = z.infer<typeof GetAdminAnnouncementMessagesSchema>;
type PostAdminCreateAnnouncementMessageBody = z.infer<typeof PostAdminCreateAnnouncementMessageSchema>;

export async function GET(req: AuthenticatedMedusaRequest<unknown, GetAdminAnnouncementMessagesQuery>, res: MedusaResponse) {
  const announcementBarModuleService: AnnouncementBarModuleService = req.scope.resolve(ANNOUNCEMENT_BAR_MODULE);
  const { limit, offset, q, is_active } = req.validatedQuery;

  const filters: Record<string, unknown> = {};

  if (q) {
    filters.message = { $like: `%${q}%` };
  }

  if (typeof is_active === "boolean") {
    filters.is_active = is_active;
  }

  const [announcement_messages, count] = await announcementBarModuleService.listAndCountAnnouncementMessages(filters, {
    take: limit,
    skip: offset,
    order: {
      sort_order: "ASC",
      created_at: "ASC",
    },
  });

  res.status(200).json({
    announcement_messages,
    count,
    limit,
    offset,
  });
}

export async function POST(req: AuthenticatedMedusaRequest<PostAdminCreateAnnouncementMessageBody>, res: MedusaResponse) {
  const body = req.validatedBody;

  const { result } = await createAnnouncementMessageWorkflow(req.scope).run({
    input: {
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
