import { MedusaService } from "@medusajs/framework/utils";
import AnnouncementMessage from "./models/announcement-message";

class AnnouncementBarModuleService extends MedusaService({
  AnnouncementMessage,
}) {}

export default AnnouncementBarModuleService;
