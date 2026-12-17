import { Module } from "@medusajs/framework/utils";
import LocalizedHandleModuleService from "./service";

export const LOCALIZED_HANDLE_MODULE = "localizedHandle";

export default Module(LOCALIZED_HANDLE_MODULE, {
  service: LocalizedHandleModuleService,
});
