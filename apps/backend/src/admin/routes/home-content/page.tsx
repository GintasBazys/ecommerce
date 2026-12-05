import { defineRouteConfig } from "@medusajs/admin-sdk";
import { House } from "@medusajs/icons";
import { Container, Heading, Tabs, Text, Toaster } from "@medusajs/ui";
import { BannersTab } from "../../components/home-content/banners-tab";
import { SeoTab } from "../../components/home-content/seo-tab";

const HomeContentPage = () => {
  return (
    <>
      <Container className="p-0">
        <div className="flex flex-col gap-1 px-6 py-4">
          <Heading level="h2">Homepage</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Manage storefront homepage banners and the SEO text near the footer.
          </Text>
        </div>
        <Tabs defaultValue="banners">
          <Tabs.List className="px-6">
            <Tabs.Trigger value="banners">Banners</Tabs.Trigger>
            <Tabs.Trigger value="seo">SEO text</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="banners">
            <BannersTab />
          </Tabs.Content>
          <Tabs.Content value="seo">
            <SeoTab />
          </Tabs.Content>
        </Tabs>
      </Container>
      <Toaster />
    </>
  );
};

export const config = defineRouteConfig({
  label: "Homepage",
  icon: House,
});

export default HomeContentPage;
