import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { createCustomerAccountWorkflow, createUserAccountWorkflow } from "@medusajs/medusa/core-flows";

// Creates a local test customer or admin user with an email and password, for the storefront's page check
// (pnpm check:pages --as customer|admin), which signs in with the same values from apps/storefront/.env.
// Run: docker compose exec medusa pnpm medusa exec ./src/scripts/seed-dev-users.ts customer <email> <password>
//      docker compose exec medusa pnpm medusa exec ./src/scripts/seed-dev-users.ts admin <email> <password>
// Development only: it refuses to run with NODE_ENV=production. Re-running for an existing account changes nothing.

type Role = "customer" | "admin";

export default async function seedDevUsers({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const [role, email, password] = args as [Role | undefined, string | undefined, string | undefined];

  if (process.env.NODE_ENV === "production") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "seed-dev-users creates test accounts and only runs in development.");
  }

  if ((role !== "customer" && role !== "admin") || !email || !password) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Usage: medusa exec ./src/scripts/seed-dev-users.ts <customer|admin> <email> <password>");
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: existing } =
    role === "customer"
      ? await query.graph({ entity: "customer", fields: ["id"], filters: { email, has_account: true } })
      : await query.graph({ entity: "user", fields: ["id"], filters: { email } });

  if (existing.length) {
    logger.info(`A ${role} account for this email already exists; nothing to do.`);
    return;
  }

  const authModule = container.resolve(Modules.AUTH);
  const { success, authIdentity, error } = await authModule.register("emailpass", { body: { email, password } });

  if (!success || !authIdentity) {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Could not register the ${role} login: ${error ?? "unknown error"}`);
  }

  if (role === "customer") {
    await createCustomerAccountWorkflow(container).run({
      input: { authIdentityId: authIdentity.id, customerData: { email, first_name: "Test", last_name: "Customer" } },
    });
  } else {
    await createUserAccountWorkflow(container).run({
      input: { authIdentityId: authIdentity.id, userData: { email, first_name: "Test", last_name: "Admin" } },
    });
  }

  logger.info(`Created the ${role} test account.`);
}
