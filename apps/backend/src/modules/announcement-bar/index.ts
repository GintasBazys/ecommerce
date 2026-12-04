import { Module } from "@medusajs/framework/utils";
import AnnouncementBarModuleService from "./service";

export const ANNOUNCEMENT_BAR_MODULE = "announcementBar";

export default Module(ANNOUNCEMENT_BAR_MODULE, {
  service: AnnouncementBarModuleService,
});
