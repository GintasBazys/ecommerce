import type { Context } from "@medusajs/framework/types";
import type { EntityManager } from "@medusajs/framework/mikro-orm/knex";
import { InjectManager, InjectTransactionManager, MedusaContext, MedusaService } from "@medusajs/framework/utils";
import LocalizedHandle from "./models/localized-handle";

type NewLocalizedHandle = {
  entity_type: "product" | "product_category" | "blog_post" | "blog_category";
  entity_id: string;
  locale_code: string;
  handle: string;
};

type HandleReplacement = { deleteIds: string[]; create: NewLocalizedHandle[] };

class LocalizedHandleModuleService extends MedusaService({
  LocalizedHandle,
}) {
  /**
   * Deletes and creates handles together, so a new handle that is refused (someone else just took it) leaves the old
   * ones in place. The old rows go first: a handle moved between locales must not trip the unique indexes.
   */
  @InjectManager()
  async replaceLocalizedHandles(input: HandleReplacement, @MedusaContext() sharedContext: Context<EntityManager> = {}): Promise<void> {
    await this.replaceLocalizedHandles_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async replaceLocalizedHandles_(
    { deleteIds, create }: HandleReplacement,
    @MedusaContext() sharedContext: Context<EntityManager> = {}
  ): Promise<void> {
    if (deleteIds.length) {
      await this.deleteLocalizedHandles(deleteIds, sharedContext);
    }
    if (create.length) {
      await this.createLocalizedHandles(create, sharedContext);
    }
  }
}

export default LocalizedHandleModuleService;
