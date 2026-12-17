import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { seedTranslations, type SeedTranslation } from "../lib/seed-translations";
import type { HomeBannerPlacement } from "../lib/home-content";
import { HOME_CONTENT_MODULE } from "../modules/home-content";
import HomeContentModuleService from "../modules/home-content/service";

// Seeds homepage banners and SEO text through the home-content module.
// Run: docker compose exec medusa pnpm medusa exec ./src/scripts/seed-home-content.ts
// Images are static storefront assets (apps/storefront/public/images/home), so image_file_id is empty.
// Re-running is safe: banners with the same id are skipped, and the SEO text is only inserted when none exists.
// Banners and the seeded SEO text get Lithuanian translations (Translation Module) when they have none. A
// translated link_url stays an English storefront path with the Lithuanian handle ("/category/dzemperiai"),
// which the storefront turns into /lt/kategorija/dzemperiai; links inside the SEO HTML are written out in full.

type BannerText = {
  title: string;
  subtitle: string | null;
  alt_text: string;
  link_url: string;
  image_url: string;
  mobile_image_url: string | null;
};

type BannerSeed = {
  id: string;
  lt: BannerText;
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
    lt: {
      title: "Nuolaidos atrinktiems modeliams",
      subtitle: "Akcijų kainos visame kataloge.",
      alt_text: "Specialūs pasiūlymai: nuolaidos atrinktiems modeliams. Žiūrėti pasiūlymus.",
      link_url: "/special-offers",
      image_url: `${IMAGE_BASE}/hero-offers-lt.svg`,
      mobile_image_url: `${IMAGE_BASE}/hero-offers-lt-mobile.svg`,
    },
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
    lt: {
      title: "Kasdieniai drabužiai, sukurti ilgam",
      subtitle: "Marškinėliai, džemperiai ir kelnės.",
      alt_text: "Naujienos: kasdieniai drabužiai, sukurti ilgam. Žiūrėti naujienas.",
      link_url: "/category/all-products",
      image_url: `${IMAGE_BASE}/hero-new-lt.svg`,
      mobile_image_url: `${IMAGE_BASE}/hero-new-lt-mobile.svg`,
    },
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
    lt: {
      title: "Džemperiai",
      subtitle: "Minkšti ir šilti",
      alt_text: "Džemperiai: minkšti ir šilti. Pirkti dabar.",
      link_url: "/category/dzemperiai",
      image_url: `${IMAGE_BASE}/side-sweatshirts-lt.svg`,
      mobile_image_url: null,
    },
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
    lt: {
      title: "Atributika",
      subtitle: "Puodeliai ir daugiau",
      alt_text: "Atributika: puodeliai ir daugiau. Pirkti dabar.",
      link_url: "/category/atributika",
      image_url: `${IMAGE_BASE}/side-merch-lt.svg`,
      mobile_image_url: null,
    },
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
    lt: {
      title: "Marškiniai",
      subtitle: "Kasdieniai marškinėliai ir marškiniai",
      alt_text: "Marškinių iliustracija",
      link_url: "/category/marskiniai",
      image_url: `${IMAGE_BASE}/promo-shirts.svg`,
      mobile_image_url: null,
    },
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
    lt: {
      title: "Kelnės",
      subtitle: "Chino, sportinės kelnės ir džinsai",
      alt_text: "Kelnių iliustracija",
      link_url: "/category/kelnes",
      image_url: `${IMAGE_BASE}/promo-pants.svg`,
      mobile_image_url: null,
    },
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
    lt: {
      title: "Tinklaraštis",
      subtitle: "Stiliaus patarimai ir parduotuvės naujienos",
      alt_text: "Atverstos knygos iliustracija",
      link_url: "/blog",
      image_url: `${IMAGE_BASE}/promo-blog.svg`,
      mobile_image_url: null,
    },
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

const seoBlockLt = {
  heading: "Medusa Commerce el. parduotuvė: drabužiai ir atributika",
  content_html: [
    '<p>Medusa Commerce – internetinė kasdienių drabužių ir atributikos parduotuvė. Peržiūrėkite <a href="/lt/kategorija/marskiniai">marškinius</a>, <a href="/lt/kategorija/dzemperiai">džemperius</a>, <a href="/lt/kategorija/kelnes">kelnes</a> ir <a href="/lt/kategorija/atributika">atributiką</a>, palyginkite kainas ir užsisakykite vos keliais žingsniais.</p>',
    "<h2>Ką galite įsigyti</h2>",
    "<ul><li>Marškinius ir marškinėlius kasdienai</li><li>Džemperius vėsesnėms dienoms</li><li>Kelnes, įskaitant chino, sportines kelnes ir džinsus</li><li>Atributiką, pavyzdžiui, puodelius</li></ul>",
    "<h2>Kaip apsipirkti</h2>",
    '<ul><li>Ieškokite pagal prekės pavadinimą, aprašymą ar SKU paieškos laukelyje kiekvieno puslapio viršuje.</li><li>Peržiūrėkite <a href="/lt/specialus-pasiulymai">specialius pasiūlymus</a> – ten rasite prekes su nuolaida.</li><li>Prisijungę išsaugokite patikusias prekes norų sąraše.</li><li>Užsakymą sekite <a href="/lt/uzsakymo-busena">užsakymo būsenos</a> puslapyje.</li></ul>',
    "<h2>Pristatymas ir grąžinimas</h2>",
    '<p>Jūsų šaliai galimi pristatymo būdai ir kainos rodomi prieš apmokant. Daugiau apie <a href="/lt/pristatymas">apmokėjimą ir pristatymą</a> bei <a href="/lt/grazinimas">grąžinimą</a>.</p>',
    "<h2>Apmokėjimas</h2>",
    "<p>Atsiskaitykite saugiai Visa arba Mastercard kortele.</p>",
    "<h2>Klientų aptarnavimas</h2>",
    '<p>Turite klausimų prieš užsakydami ar po užsakymo? <a href="/lt/kontaktai">Susisiekite su mumis</a> arba skaitykite <a href="/lt/duk">DUK</a>.</p>',
  ].join(""),
};

// A translation holds only the fields that have a value: Medusa applies a translated field only where the
// original has one of the same type, so an empty one would never show.
function bannerTranslation(text: BannerText): Record<string, string> {
  return Object.fromEntries(Object.entries(text).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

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
    homeContentModuleService.createHomeBanners(newBanners.map(({ lt: _lt, ...banner }) => ({ ...banner, image_file_id: "" }))),
    existingSeoBlock ? null : homeContentModuleService.createHomeSeoBlocks(seoBlock),
  ]);

  // Lithuanian for every seed banner still there and for the SEO text when it is the seeded one.
  const seededBanners = await homeContentModuleService.listHomeBanners({ id: banners.map((banner) => banner.id) }, { select: ["id"] });
  const seededBannerIds = new Set(seededBanners.map((banner) => banner.id));
  const translations: SeedTranslation[] = banners
    .filter((banner) => seededBannerIds.has(banner.id))
    .map((banner) => ({ reference: "home_banner", reference_id: banner.id, translations: bannerTranslation(banner.lt) }));
  const currentSeoBlock = await homeContentModuleService.getHomeSeoBlock();
  if (currentSeoBlock?.id === seoBlock.id) {
    translations.push({ reference: "home_seo_block", reference_id: seoBlock.id, translations: seoBlockLt });
  }
  const translationCount = await seedTranslations(container, translations);

  logger.info(
    `Home content seeded: ${newBanners.length} of ${banners.length} banners inserted; SEO text ${existingSeoBlock ? "already existed, skipped" : "inserted"}; ${translationCount} Lithuanian translations added.`
  );
}
