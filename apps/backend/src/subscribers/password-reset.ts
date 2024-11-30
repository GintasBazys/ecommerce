import { SubscriberArgs, type SubscriberConfig } from "@medusajs/medusa";
import { Modules } from "@medusajs/framework/utils";
import { INotificationModuleService } from "@medusajs/framework/types";

export default async function resetPasswordTokenHandler({
    event: {
        data: { entity_id: email, token },
    },
    container,
}: SubscriberArgs<{ entity_id: string; token: string; actor_type: string }>) {
    const notificationModuleService: INotificationModuleService = container.resolve(Modules.NOTIFICATION);

    const urlPrefix = process.env.STORE_CORS;

    const templateId = process.env.SENDGRID_CUSTOMER_PASSWORD_RESET_ID;
    if (!templateId) {
        throw new Error("SENDGRID_CUSTOMER_PASSWORD_RESET_ID is not defined in environment variables.");
    }

    await notificationModuleService.createNotifications([
        {
            to: email,
            channel: "email",
            template: templateId,
            data: {
                url: `${urlPrefix}/reset-password?token=${token}&email=${email}`,
            },
        },
    ]);
}

export const config: SubscriberConfig = {
    event: "auth.password_reset",
};
