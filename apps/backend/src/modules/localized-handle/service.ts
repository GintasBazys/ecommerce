import { MedusaService } from "@medusajs/framework/utils";
import LocalizedHandle from "./models/localized-handle";

class LocalizedHandleModuleService extends MedusaService({
  LocalizedHandle,
}) {}

export default LocalizedHandleModuleService;
