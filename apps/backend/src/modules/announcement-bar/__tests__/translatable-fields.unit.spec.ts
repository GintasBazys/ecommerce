import { DmlEntity } from "@medusajs/framework/utils";
import "../models/announcement-message";

// Medusa's translation module offers a field for translation in the admin, and the store route translates it,
// only when the model marks it translatable.
describe("announcement message translations", () => {
  it("lets the message and its link be translated, and nothing else", () => {
    const entity = DmlEntity.getTranslatableEntities().find(({ entity }) => entity === "AnnouncementMessage");

    expect(entity?.fields.sort()).toEqual(["link_url", "message"]);
  });
});
