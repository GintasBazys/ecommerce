import { MedusaService } from "@medusajs/framework/utils"
import RestockRequest from "./models/restock-request"

export default class RestockModuleService extends MedusaService({ RestockRequest }) {}
