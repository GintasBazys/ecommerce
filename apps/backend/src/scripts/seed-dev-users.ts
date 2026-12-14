import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { createCustomerAccountWorkflow, createUserAccountWorkflow } from "@medusajs/medusa/core-flows";

// Creates or updates a local test customer or admin user with an email and password, for the storefront's
// page check (pnpm check:pages --as customer|admin), which signs in with the same values from apps/storefront/.env.
// Run: docker compose exec medusa pnpm medusa exec ./src/scripts/seed-dev-users.ts <customer|admin> <email> <password>
// Development only: it refuses to run with NODE_ENV=production.
// Re-running is safe: an existing email login gets the given password, and the customer or user is only created
// when the login is not linked to one yet, so a run that failed halfway can simply be repeated. One email can
// be both a customer and an admin, since Medusa links both to the same login.

const ACCOUNTS = {
  customer: {
    actorKey: "customer_id",
    create: (container: ExecArgs["container"], authIdentityId: string, email: string) =>
      createCustomerAccountWorkflow(container).run({
        input: { authIdentityId, customerData: { email, first_name: "Test", last_name: "Customer" } },
      }),
  },
  admin: {
    actorKey: "user_id",
    create: (container: ExecArgs["container"], authIdentityId: string, email: string) =>
      createUserAccountWorkflow(container).run({
        input: { authIdentityId, userData: { email, first_name: "Test", last_name: "Admin" } },
      }),
  },
};

type Role = keyof typeof ACCOUNTS;

const isRole = (value: string | undefined): value is Role => value !== undefined && Object.keys(ACCOUNTS).includes(value);

export default async function seedDevUsers({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const [role, email, password] = args;

  if (process.env.NODE_ENV === "production") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "seed-dev-users creates test accounts and only runs in development.");
  }

  if (!isRole(role) || !email || !password) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Usage: medusa exec ./src/scripts/seed-dev-users.ts <customer|admin> <email> <password>");
  }

  const authModule = container.resolve(Modules.AUTH);
  const [existingLogin] = await authModule.listProviderIdentities({ provider: "emailpass", entity_id: email });
  const { success, authIdentity, error } = existingLogin
    ? await authModule.updateProvider("emailpass", { entity_id: email, password })
    : await authModule.register("emailpass", { body: { email, password } });

  if (!success || !authIdentity) {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Could not save the ${role} login: ${error ?? "unknown error"}`);
  }

  const account = ACCOUNTS[role];

  if (authIdentity.app_metadata?.[account.actorKey]) {
    logger.info(`The ${role} test account exists; its password is now the one given.`);
    return;
  }

  await account.create(container, authIdentity.id, email);
  logger.info(`Created the ${role} test account.`);
}
