import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { HomeBannerPlacement } from "../lib/home-content";
import { HOME_CONTENT_MODULE } from "../modules/home-content";
import HomeContentModuleService from "../modules/home-content/service";

// Seeds homepage banners and SEO text through the home-content module.
// Run: docker compose exec medusa pnpm medusa exec ./src/scripts/seed-home-content.ts
// Images are static storefront assets (apps/storefront/public/images/home), so image_file_id is empty.
// Re-running is safe: banners with the same id are skipped, and the SEO text is only inserted when none exists.

type BannerSeed = {
  id: string;
  placement: HomeBannerPlacement;
  title: string;
  subtitle: string | null;
  alt_text: string;
  link_url: string;
  image_url: string;
  mobile_image_url: string | null;
  sort_order: number;
};

const IMAGE_BASE = "/images/home";

const banners: BannerSeed[] = [
  // Hero carousel
  {
    id: "hb_seed_hero_offers_en",
    placement: "hero",
    title: "Discounts on selected styles",
    subtitle: "Sale prices across the catalogue.",
    alt_text: "Special offers: discounts on selected styles. Shop offers.",
    link_url: "/special-offers",
    image_url: `${IMAGE_BASE}/hero-offers-en.svg`,
    mobile_image_url: `${IMAGE_BASE}/hero-offers-en-mobile.svg`,
    sort_order: 0,
  },
  {
    id: "hb_seed_hero_new_en",
    placement: "hero",
    title: "Everyday layers, made to last",
    subtitle: "Tees, sweatshirts and pants.",
    alt_text: "New arrivals: everyday layers, made to last. Shop new in.",
    link_url: "/category/all-products",
    image_url: `${IMAGE_BASE}/hero-new-en.svg`,
    mobile_image_url: `${IMAGE_BASE}/hero-new-en-mobile.svg`,
    sort_order: 1,
  },
  // Side tiles beside the carousel
  {
    id: "hb_seed_side_sweatshirts_en",
    placement: "hero_side",
    title: "Sweatshirts",
    subtitle: "Soft and warm layers",
    alt_text: "Sweatshirts: soft and warm layers. Shop now.",
    link_url: "/category/sweatshirts",
    image_url: `${IMAGE_BASE}/side-sweatshirts-en.svg`,
    mobile_image_url: null,
    sort_order: 0,
  },
  {
    id: "hb_seed_side_merch_en",
    placement: "hero_side",
    title: "Merch",
    subtitle: "Mugs and more",
    alt_text: "Merch: mugs and more. Shop now.",
    link_url: "/category/merch",
    image_url: `${IMAGE_BASE}/side-merch-en.svg`,
    mobile_image_url: null,
    sort_order: 1,
  },
  // Promo tiles between product rails (captions come from title and subtitle)
  {
    id: "hb_seed_promo_shirts_en",
    placement: "promo",
    title: "Shirts",
    subtitle: "Tees and shirts for every day",
    alt_text: "Illustration of a shirt",
    link_url: "/category/shirts",
    image_url: `${IMAGE_BASE}/promo-shirts.svg`,
    mobile_image_url: null,
    sort_order: 0,
  },
  {
    id: "hb_seed_promo_pants_en",
    placement: "promo",
    title: "Pants",
    subtitle: "Chinos, joggers and jeans",
    alt_text: "Illustration of pants",
    link_url: "/category/pants",
    image_url: `${IMAGE_BASE}/promo-pants.svg`,
    mobile_image_url: null,
    sort_order: 1,
  },
  {
    id: "hb_seed_promo_blog_en",
    placement: "promo",
    title: "From the blog",
    subtitle: "Style tips and store news",
    alt_text: "Illustration of an open book",
    link_url: "/blog",
    image_url: `${IMAGE_BASE}/promo-blog.svg`,
    mobile_image_url: null,
    sort_order: 2,
  },
];

const seoBlock = {
  id: "hsb_seed_en",
  heading: "Medusa Commerce online store: clothing and merch",
  content_html: [
    '<p>Medusa Commerce is an online store for everyday clothing and merch. Browse <a href="/category/shirts">shirts</a>, <a href="/category/sweatshirts">sweatshirts</a>, <a href="/category/pants">pants</a> and <a href="/category/merch">merch</a>, compare prices, and order in a few steps.</p>',
    "<h2>What you can buy</h2>",
    "<ul><li>Shirts and tees for everyday wear</li><li>Sweatshirts for colder days</li><li>Pants, including chinos, joggers and jeans</li><li>Merch such as mugs</li></ul>",
    "<h2>How shopping works</h2>",
    '<ul><li>Search by product name, details or SKU from the search bar at the top of every page.</li><li>Check <a href="/special-offers">special offers</a> for discounted products.</li><li>Save products to your wishlist when you are signed in.</li><li>Follow your order on the <a href="/order-status">order status</a> page.</li></ul>',
    "<h2>Delivery and returns</h2>",
    '<p>Delivery options and costs for your country are shown before you pay. Read more about <a href="/shipping">payment and shipping</a> and <a href="/returns">returns</a>.</p>',
    "<h2>Payment</h2>",
    "<p>Pay securely at checkout with a Visa or Mastercard card.</p>",
    "<h2>Customer support</h2>",
    '<p>Questions before or after your order? <a href="/contact">Contact us</a> or read the <a href="/faq">FAQ</a>.</p>',
  ].join(""),
};

export default async function seedHomeContent({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);

  // Soft-deleted seed banners still hold their ids, so they count as existing too.
  const existingBanners = await homeContentModuleService.listHomeBanners(
    { id: banners.map((banner) => banner.id) },
    { select: ["id"], withDeleted: true }
  );
  const existingBannerIds = new Set(existingBanners.map((banner) => banner.id));
  const newBanners = banners.filter((banner) => !existingBannerIds.has(banner.id));

  // The homepage shows a single SEO block, so an existing one is kept.
  const existingSeoBlock = await homeContentModuleService.getHomeSeoBlock();

  await Promise.all([
    homeContentModuleService.createHomeBanners(newBanners.map((banner) => ({ ...banner, image_file_id: "" }))),
    existingSeoBlock ? null : homeContentModuleService.createHomeSeoBlocks(seoBlock),
  ]);

  logger.info(
    `Home content seeded: ${newBanners.length} of ${banners.length} banners inserted; SEO text ${existingSeoBlock ? "already existed, skipped" : "inserted"}.`
  );
}
