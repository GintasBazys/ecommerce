import { WorkflowResponse, createWorkflow, transform } from "@medusajs/framework/workflows-sdk";
import { emitEventStep } from "@medusajs/medusa/core-flows";
import { SetLocalizedHandlesStepInput, setLocalizedHandlesStep } from "./steps/set-localized-handles";

// The event lets the product search index (src/search/product.ts) pick up a product's new handles.
export const LOCALIZED_HANDLE_UPDATED_EVENT = "localized-handle.updated";

export const setLocalizedHandlesWorkflow = createWorkflow("set-localized-handles", function (input: SetLocalizedHandlesStepInput) {
  const result = setLocalizedHandlesStep(input);

  const eventData = transform({ input }, ({ input: data }) => ({ id: data.entity_id, entity_type: data.entity_type }));
  emitEventStep({ eventName: LOCALIZED_HANDLE_UPDATED_EVENT, data: eventData });

  return new WorkflowResponse(result);
});
