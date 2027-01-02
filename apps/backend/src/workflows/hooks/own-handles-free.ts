import {
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  updateProductCategoriesWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { assertOwnHandlesFree } from "../../lib/localized-handles"

// A product or category can't take a handle that is another one's in Lithuanian. The records exist by the time these
// run, with the handles Medusa made from their titles; an error makes the workflow undo what it did.
// The hooks don't say what changed, so a record that clashed before these checks existed is refused on any update, until its
// handle or the other record's Lithuanian one is changed.
createProductsWorkflow.hooks.productsCreated(({ products }, { container }) => assertOwnHandlesFree(container, "product", products))
updateProductsWorkflow.hooks.productsUpdated(({ products }, { container }) => assertOwnHandlesFree(container, "product", products))
createProductCategoriesWorkflow.hooks.categoriesCreated(({ categories }, { container }) =>
  assertOwnHandlesFree(container, "product_category", categories)
)
updateProductCategoriesWorkflow.hooks.categoriesUpdated(({ categories }, { container }) =>
  assertOwnHandlesFree(container, "product_category", categories)
)
