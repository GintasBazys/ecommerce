import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { ContentLocale } from "../lib/locale";
import { BLOG_MODULE } from "../modules/blog";
import BlogModuleService from "../modules/blog/service";

// Seeds blog categories and posts in English and Lithuanian through the blog module.
// Run: docker compose exec medusa pnpm medusa exec ./src/scripts/seed-blog.ts
// Images are static storefront assets (apps/storefront/public/images/blog), so thumbnail_file_id is empty.
// Re-running is safe: categories and posts with the same id are skipped.
//
// The data covers the cases the storefront has to handle: two pages of English posts, a draft and an
// archived post (both hidden), a post without an image, one without a category, one without an author,
// and a very long title.

type CategorySeed = {
  id: string;
  locale: ContentLocale;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
};

type Section = {
  heading: string;
  paragraphs: string[];
  list?: string[];
};

type PostSeed = {
  id: string;
  locale: ContentLocale;
  title: string;
  slug: string;
  excerpt: string;
  category_id: string | null;
  image: string | null;
  author_name: string | null;
  published_at: string;
  status?: "draft" | "published" | "archived";
  intro: string;
  sections: Section[];
};

const IMAGE_BASE = "/images/blog";

// Bylines are team names, not people, so the seed never looks like a real person's work.
const AUTHOR_EDITORIAL = "Editorial team";
const AUTHOR_STYLE = "Style desk";
const AUTHOR_FIT = "Fit & sizing team";

const categories: CategorySeed[] = [
  {
    id: "bc_seed_style_en",
    locale: "en",
    name: "Style guides",
    slug: "style-guides",
    description: "How to fit, layer and combine everyday clothing, with practical outfit ideas.",
    sort_order: 0,
  },
  {
    id: "bc_seed_care_en",
    locale: "en",
    name: "Care & materials",
    slug: "care-and-materials",
    description: "Washing, drying and storing your clothes, and what the fabrics are made of.",
    sort_order: 1,
  },
  {
    id: "bc_seed_gifts_en",
    locale: "en",
    name: "Gift ideas",
    slug: "gift-ideas",
    description: "Gift guides by budget and occasion, from small merch to full outfits.",
    sort_order: 2,
  },
  {
    id: "bc_seed_behind_en",
    locale: "en",
    name: "Behind the seams",
    slug: "behind-the-seams",
    description: "How we choose fabrics, pack orders and run the store.",
    sort_order: 3,
  },
  {
    id: "bc_seed_style_lt",
    locale: "lt",
    name: "Stiliaus patarimai",
    slug: "stiliaus-patarimai",
    description: "Kaip derinti, sluoksniuoti ir rinktis kasdienius drabužius.",
    sort_order: 0,
  },
  {
    id: "bc_seed_care_lt",
    locale: "lt",
    name: "Priežiūra ir medžiagos",
    slug: "prieziura-ir-medziagos",
    description: "Skalbimas, džiovinimas, laikymas ir audinių ypatybės.",
    sort_order: 1,
  },
  {
    id: "bc_seed_gifts_lt",
    locale: "lt",
    name: "Dovanų idėjos",
    slug: "dovanu-idejos",
    description: "Dovanų gidai pagal biudžetą ir progą.",
    sort_order: 2,
  },
  {
    id: "bc_seed_behind_lt",
    locale: "lt",
    name: "Užkulisiai",
    slug: "uzkulisiai",
    description: "Kaip renkamės audinius, pakuojame užsakymus ir dirbame.",
    sort_order: 3,
  },
];

const posts: PostSeed[] = [
  // English
  {
    id: "bp_seed_layering_en",
    locale: "en",
    title: "How to layer for winter without looking bulky",
    slug: "how-to-layer-for-winter",
    excerpt: "Three thin layers beat one thick one. Here is how to build them from tees, sweatshirts and a good pair of pants.",
    category_id: "bc_seed_style_en",
    image: "layering-guide",
    author_name: AUTHOR_STYLE,
    published_at: "2026-12-01T09:00:00Z",
    intro:
      "Layering is the easiest way to stay warm when the day starts at minus five and ends in a heated office. The trick is to keep each layer thin and to let every piece do one job.",
    sections: [
      {
        heading: "Start with a close-fitting base",
        paragraphs: [
          'A cotton or cotton-blend tee is the base. It should sit close to the body without pulling across the chest. If you are unsure, read <a href="/blog/how-a-t-shirt-should-fit">how a T-shirt should fit</a> before you buy.',
          "Avoid heavy prints on the base layer: they add stiffness and show through lighter mid layers.",
        ],
      },
      {
        heading: "Add warmth in the middle",
        paragraphs: [
          'The middle layer traps air. A loopback or fleece-backed <a href="/category/sweatshirts">sweatshirt</a> does this well and still looks tidy on its own when you take the coat off.',
        ],
        list: ["Crew necks layer more cleanly than hoodies under a coat.", "Pick one size up only if you plan to wear a shirt underneath.", "Neutral colours make the outer layer easier to choose."],
      },
      {
        heading: "Keep the outer layer simple",
        paragraphs: [
          "The coat or jacket should block wind and rain. It does not need to be thick if the layers below are doing their job.",
          "Leave room in the shoulders: a coat that is tight over a sweatshirt compresses the air you are trying to keep.",
        ],
      },
      {
        heading: "Do not forget your legs",
        paragraphs: [
          'Heavier twill <a href="/category/pants">pants</a> or brushed joggers make a bigger difference than another top layer. On very cold days a thin base layer under the pants is still the warmest option.',
        ],
      },
    ],
  },
  {
    id: "bp_seed_tee_fit_en",
    locale: "en",
    title: "How a T-shirt should fit: shoulders, length and sleeves",
    slug: "how-a-t-shirt-should-fit",
    excerpt: "Shoulder seams, hem length and sleeve width decide whether a tee looks sharp or sloppy. A quick checklist before you order.",
    category_id: "bc_seed_style_en",
    image: "tee-fit",
    author_name: AUTHOR_FIT,
    published_at: "2026-11-24T09:00:00Z",
    intro: "Most tees fail on one of three things: the shoulder seam, the hem or the sleeve. Check them in that order.",
    sections: [
      {
        heading: "Shoulder seams sit on the shoulder bone",
        paragraphs: ["If the seam drops down the arm, the tee is too big, unless it is cut as a drop-shoulder style on purpose. If it rides up toward the neck, size up."],
      },
      {
        heading: "The hem ends around the middle of the fly",
        paragraphs: ["Tucked or untucked, a hem that covers the belt but not the back pockets works for almost everyone. Longer hems are fine for relaxed fits."],
      },
      {
        heading: "Sleeves should touch the arm",
        paragraphs: ["A little space is good; a flared sleeve looks unfinished. Sleeves ending mid-bicep are the classic length."],
        list: ["Check the size guide on each product page.", "Compare with a tee you already like: lay it flat and measure chest width.", 'Still unsure? Our <a href="/blog/find-your-size">size guide article</a> walks through measuring.'],
      },
    ],
  },
  {
    id: "bp_seed_chinos_en",
    locale: "en",
    title: "Chinos vs joggers: which pants for which day",
    slug: "chinos-vs-joggers",
    excerpt: "Chinos for the office, joggers for the weekend? It is less strict than that. A practical comparison of fabric, fit and care.",
    category_id: "bc_seed_style_en",
    image: "chinos-vs-joggers",
    author_name: AUTHOR_FIT,
    published_at: "2026-11-17T09:00:00Z",
    intro: "Both are cotton pants with a casual attitude, but they solve different problems.",
    sections: [
      {
        heading: "Fabric and structure",
        paragraphs: ["Chinos are woven twill: they hold a crease and keep their shape. Joggers are knitted: they stretch, recover and feel softer, but they look more relaxed."],
      },
      {
        heading: "When to wear each",
        paragraphs: ["Pick chinos when you want a sharper look with a shirt or a crew-neck sweatshirt. Pick joggers for travel, long days on your feet and anything active."],
        list: ["Office or dinner: chinos.", "Flights and road trips: joggers.", "Weekend errands: either, depending on your shoes."],
      },
      {
        heading: "Care",
        paragraphs: ['Both wash at 30 °C. Chinos benefit from a quick iron; joggers should dry flat. See <a href="/category/pants">all pants</a>.'],
      },
    ],
  },
  {
    id: "bp_seed_sweatshirt_care_en",
    locale: "en",
    title: "How to wash a sweatshirt so it stays soft",
    slug: "how-to-wash-sweatshirts",
    excerpt: "Inside out, cold water, no tumble dryer. Five habits that keep fleece soft and prints intact for years.",
    category_id: "bc_seed_care_en",
    image: "sweatshirt-care",
    author_name: AUTHOR_STYLE,
    published_at: "2026-11-10T09:00:00Z",
    intro: "Sweatshirts lose softness when the brushed inside gets flattened by heat and friction. Most of that is avoidable.",
    sections: [
      {
        heading: "Turn it inside out",
        paragraphs: ["Washing inside out protects the outer face and any print from rubbing against other clothes."],
      },
      {
        heading: "Use cold water and a gentle cycle",
        paragraphs: ["30 °C is enough for everyday wear. Hot water shrinks cotton and fades colour faster."],
      },
      {
        heading: "Skip the fabric softener",
        paragraphs: ["Softener coats the fibres and makes fleece feel flat over time. A small amount of detergent is all it needs."],
      },
      {
        heading: "Dry flat",
        paragraphs: ["Tumble drying is the main cause of shrinking and pilling. Dry flat or over a rail, away from radiators."],
        list: ["Wash inside out", "30 °C, gentle", "No softener", "Dry flat", "Fold, do not hang"],
      },
    ],
  },
  {
    id: "bp_seed_cold_wash_en",
    locale: "en",
    title: "Why we recommend washing at 30 °C",
    slug: "why-wash-at-30",
    excerpt: "Lower temperatures keep colours, save energy and are enough for everyday dirt. When to go hotter, and when not to.",
    category_id: "bc_seed_care_en",
    image: "washing",
    author_name: null,
    published_at: "2026-11-03T09:00:00Z",
    intro: "Modern detergents are designed to work in cool water. For clothes that are worn, not soiled, 30 °C does the job.",
    sections: [
      {
        heading: "What 30 °C protects",
        paragraphs: ["Colour, shape and prints. Cotton shrinks most in its first hot wash; staying cool avoids it."],
      },
      {
        heading: "When to use 40 °C or more",
        paragraphs: ["Towels, bedding and sportswear with odour. Our tees and sweatshirts do not need it."],
      },
    ],
  },
  {
    id: "bp_seed_cotton_en",
    locale: "en",
    title: "Cotton explained: jersey, loopback and twill",
    slug: "cotton-explained",
    excerpt: "The same fibre makes a light tee, a cosy sweatshirt and sturdy chinos. What changes is the knit or weave.",
    category_id: "bc_seed_care_en",
    image: "materials",
    author_name: AUTHOR_STYLE,
    published_at: "2026-10-27T09:00:00Z",
    intro: "Product pages mention jersey, loopback and twill. Here is what those words mean when you wear them.",
    sections: [
      {
        heading: "Jersey",
        paragraphs: ['A single knit: light, stretchy and breathable. Used for <a href="/category/shirts">tees</a>.'],
      },
      {
        heading: "Loopback and fleece",
        paragraphs: ["A heavier knit with loops on the inside. Brushed, those loops become fleece. Used for sweatshirts."],
      },
      {
        heading: "Twill",
        paragraphs: ["A woven fabric with a diagonal rib. It does not stretch much but holds its shape. Used for chinos."],
      },
      {
        heading: "Weight in GSM",
        paragraphs: ["Grams per square metre tell you how heavy a fabric is. Around 180 GSM is a mid-weight tee; 300+ is a warm sweatshirt."],
      },
    ],
  },
  {
    id: "bp_seed_size_en",
    locale: "en",
    title: "Find your size in two minutes",
    slug: "find-your-size",
    excerpt: "All you need is a tape measure and a tee that already fits. How to read our size charts.",
    category_id: "bc_seed_style_en",
    image: "size-guide",
    author_name: AUTHOR_FIT,
    published_at: "2026-10-20T09:00:00Z",
    intro: "Body measurements are useful; garment measurements are better. Use both.",
    sections: [
      {
        heading: "Measure a garment you like",
        paragraphs: ["Lay it flat, measure armpit to armpit and multiply by two. Compare with the chest value in the size chart."],
      },
      {
        heading: "Check the length",
        paragraphs: ["Measure from the highest point of the shoulder to the hem. A difference of 2 cm is noticeable; 5 cm changes the style."],
      },
      {
        heading: "Between two sizes?",
        paragraphs: ['Take the smaller size for tees you will layer and the larger for sweatshirts you will wear over a shirt. Returns are free within 30 days, see <a href="/returns">returns</a>.'],
      },
    ],
  },
  {
    id: "bp_seed_fabrics_en",
    locale: "en",
    title: "How we pick our fabrics",
    slug: "how-we-pick-our-fabrics",
    excerpt: "Every fabric goes through a wash test, a pilling test and a month of everyday wear before it reaches the store.",
    category_id: "bc_seed_behind_en",
    image: "behind-the-seams",
    author_name: AUTHOR_EDITORIAL,
    published_at: "2026-10-13T09:00:00Z",
    intro: "We would rather sell fewer things that last. That starts with saying no to most fabric samples.",
    sections: [
      {
        heading: "Ten washes before anything else",
        paragraphs: ["Samples are washed ten times at 30 °C and measured. Anything that shrinks more than 3% is out."],
      },
      {
        heading: "Pilling and colour",
        paragraphs: ["We rub test swatches and compare colour against an unwashed piece under daylight."],
      },
      {
        heading: "A month of real wear",
        paragraphs: ["The last test is the simplest: the team wears them. Comfort problems show up in week two, not in the lab."],
      },
    ],
  },
  {
    id: "bp_seed_packing_en",
    locale: "en",
    title: "Inside our packing process",
    slug: "inside-our-packing-process",
    excerpt: "Recycled mailers, no plastic bags inside, and why your order ships in one parcel even when it takes an extra day.",
    category_id: "bc_seed_behind_en",
    image: null,
    author_name: AUTHOR_EDITORIAL,
    published_at: "2026-10-06T09:00:00Z",
    intro: "Every order is packed by hand. Here is what happens between your payment and the courier.",
    sections: [
      {
        heading: "Picked and checked",
        paragraphs: ["Each item is scanned twice: once when it is picked and once when it is packed."],
      },
      {
        heading: "Packed with less",
        paragraphs: ['Clothes go into recycled paper mailers. Mugs get a cardboard insert instead of bubble wrap. Track your order on the <a href="/order-status">order status</a> page.'],
      },
    ],
  },
  {
    id: "bp_seed_gifts_30_en",
    locale: "en",
    title: "Gifts under €30 that people actually use",
    slug: "gifts-under-30",
    excerpt: "Mugs, tees and small extras for colleagues, friends and secret-santa draws.",
    category_id: "bc_seed_gifts_en",
    image: "mug-gifts",
    author_name: AUTHOR_STYLE,
    published_at: "2026-11-28T09:00:00Z",
    intro: "A good small gift is useful every day. These stay under €30.",
    sections: [
      {
        heading: "For the coffee drinker",
        paragraphs: ['A <a href="/category/merch">mug</a> is the classic for a reason: it is used daily and fits any desk.'],
      },
      {
        heading: "For someone whose size you know",
        paragraphs: ["A plain tee in a neutral colour is a safe bet. Add a gift receipt and returns are easy."],
      },
      {
        heading: "Quick picks",
        paragraphs: ["If you only have a minute:"],
        list: ["Mug + a handwritten note", "A white or black tee", "Two tees in matching colours for a couple"],
      },
    ],
  },
  {
    id: "bp_seed_holiday_en",
    locale: "en",
    title: "Holiday gift guide 2026",
    slug: "holiday-gift-guide-2026",
    excerpt: "Our picks for the season, by person and by budget, plus the last order dates for delivery before the holidays.",
    category_id: "bc_seed_gifts_en",
    image: "gift-guide",
    author_name: AUTHOR_EDITORIAL,
    published_at: "2026-11-21T09:00:00Z",
    intro: "Shopping for everyone at once? Start here.",
    sections: [
      {
        heading: "For the one who is always cold",
        paragraphs: ['A heavyweight <a href="/category/sweatshirts">sweatshirt</a> in a dark colour.'],
      },
      {
        heading: "For the minimalist",
        paragraphs: ["A three-pack of plain tees in their usual size."],
      },
      {
        heading: "For colleagues",
        paragraphs: ['Mugs from our <a href="/category/merch">merch</a> range, under €20.'],
      },
      {
        heading: "Last order dates",
        paragraphs: ['Order by 18 December for delivery in Lithuania before the holidays. See <a href="/shipping">shipping</a> for other countries.'],
      },
    ],
  },
  {
    id: "bp_seed_sale_en",
    locale: "en",
    title: "How to shop a sale without regrets",
    slug: "how-to-shop-a-sale",
    excerpt: "Make a list before the sale starts, check the size chart, and know the return window. A short checklist.",
    category_id: null,
    image: "sale-guide",
    author_name: AUTHOR_FIT,
    published_at: "2026-09-29T09:00:00Z",
    intro: "Discounts are only good value if you wear what you buy.",
    sections: [
      {
        heading: "Write the list first",
        paragraphs: ['Decide what is missing from your wardrobe before you open <a href="/special-offers">special offers</a>.'],
      },
      {
        heading: "Check sizes and returns",
        paragraphs: ["Sale items follow the same size charts and the same 30-day returns."],
      },
    ],
  },
  {
    id: "bp_seed_capsule_en",
    locale: "en",
    title: "The ten-piece winter capsule wardrobe: every tee, sweatshirt and pair of pants you need to get from December to March without buying anything else",
    slug: "winter-capsule-wardrobe",
    excerpt: "Ten pieces, thirty outfits. A capsule built from basics that all combine with each other.",
    category_id: "bc_seed_style_en",
    image: "winter-edit",
    author_name: AUTHOR_STYLE,
    published_at: "2026-09-22T09:00:00Z",
    intro: "A capsule wardrobe is a short list of pieces that all work together. Here is ours for winter.",
    sections: [
      {
        heading: "The list",
        paragraphs: ["Everything below combines with everything else."],
        list: ["3 tees: white, grey, black", "2 sweatshirts: navy, oatmeal", "1 hoodie", "2 chinos: stone, navy", "1 pair of joggers", "1 overshirt"],
      },
      {
        heading: "Why it works",
        paragraphs: ["A narrow colour palette means fewer decisions in the morning and nothing that sits unworn."],
      },
      {
        heading: "Making it last",
        paragraphs: ['Wash cold and dry flat; our <a href="/blog/how-to-wash-sweatshirts">sweatshirt care guide</a> has the details.'],
      },
    ],
  },
  {
    id: "bp_seed_delivery_en",
    locale: "en",
    title: "Store update: faster delivery across the Baltics",
    slug: "faster-delivery-baltics",
    excerpt: "Orders to Lithuania, Latvia and Estonia now arrive in one to two working days.",
    category_id: "bc_seed_behind_en",
    image: "size-guide",
    author_name: AUTHOR_EDITORIAL,
    published_at: "2026-09-15T09:00:00Z",
    intro: "We moved to a new courier for the Baltics this month.",
    sections: [
      {
        heading: "What changes",
        paragraphs: ['Delivery takes one to two working days instead of two to four. Prices stay the same; see <a href="/shipping">shipping</a>.'],
      },
    ],
  },
  {
    id: "bp_seed_printed_tees_en",
    locale: "en",
    title: "Caring for printed tees",
    slug: "caring-for-printed-tees",
    excerpt: "Prints crack when they are ironed or tumble dried. Keep them sharp with three simple rules.",
    category_id: "bc_seed_care_en",
    image: "tee-fit",
    author_name: null,
    published_at: "2026-09-08T09:00:00Z",
    intro: "A print is a thin layer of ink on top of the fabric. Treat it gently.",
    sections: [
      {
        heading: "Three rules",
        paragraphs: ["Inside out, cool wash, no iron on the print."],
        list: ["Wash inside out", "30 °C or lower", "Iron on the reverse only"],
      },
    ],
  },
  {
    id: "bp_seed_draft_en",
    locale: "en",
    title: "Spring preview (draft)",
    slug: "spring-preview",
    excerpt: "Draft post: must not appear on the storefront.",
    category_id: "bc_seed_style_en",
    image: "layering-guide",
    author_name: AUTHOR_EDITORIAL,
    published_at: "2026-12-04T09:00:00Z",
    status: "draft",
    intro: "This draft checks that unpublished posts stay hidden.",
    sections: [],
  },
  {
    id: "bp_seed_archived_en",
    locale: "en",
    title: "Summer sale 2025 (archived)",
    slug: "summer-sale-2025",
    excerpt: "Archived post: must not appear on the storefront.",
    category_id: null,
    image: "sale-guide",
    author_name: AUTHOR_EDITORIAL,
    published_at: "2025-07-01T09:00:00Z",
    status: "archived",
    intro: "This archived post checks that old posts stay hidden.",
    sections: [],
  },

  // Lithuanian
  {
    id: "bp_seed_layering_lt",
    locale: "lt",
    title: "Kaip sluoksniuoti drabužius žiemą ir neatrodyti apkūniai",
    slug: "kaip-sluoksniuoti-ziema",
    excerpt: "Trys ploni sluoksniai šildo geriau nei vienas storas. Kaip juos sudėlioti iš marškinėlių, džemperių ir kelnių.",
    category_id: "bc_seed_style_lt",
    image: "layering-guide",
    author_name: AUTHOR_STYLE,
    published_at: "2026-12-01T09:00:00Z",
    intro: "Sluoksniavimas – paprasčiausias būdas nesušalti, kai rytas prasideda nuo minus penkių, o diena baigiasi šildomame biure.",
    sections: [
      {
        heading: "Pradėkite nuo prigludusio sluoksnio",
        paragraphs: ["Medvilniniai marškinėliai – pagrindas. Jie turi priglusti, bet netempti per krūtinę."],
      },
      {
        heading: "Šiluma – viduriniame sluoksnyje",
        paragraphs: ['Vidurinis sluoksnis sulaiko orą. Tam puikiai tinka <a href="/lt/kategorija/sweatshirts">džemperis</a> su šiltu vidumi.'],
        list: ["Apvalia apykakle džemperiai po paltu atrodo tvarkingiau nei su gobtuvu.", "Rinkitės neutralias spalvas."],
      },
      {
        heading: "Viršutinis sluoksnis – paprastas",
        paragraphs: ["Paltas ar striukė turi saugoti nuo vėjo ir lietaus. Palikite vietos pečiuose."],
      },
    ],
  },
  {
    id: "bp_seed_tee_fit_lt",
    locale: "lt",
    title: "Kaip turi tikti marškinėliai: pečiai, ilgis ir rankovės",
    slug: "kaip-turi-tikti-marskineliai",
    excerpt: "Pečių siūlė, apačios ilgis ir rankovių plotis lemia, ar marškinėliai atrodo tvarkingai.",
    category_id: "bc_seed_style_lt",
    image: "tee-fit",
    author_name: AUTHOR_FIT,
    published_at: "2026-11-24T09:00:00Z",
    intro: "Dažniausiai marškinėliai netinka dėl vieno iš trijų dalykų. Patikrinkite juos iš eilės.",
    sections: [
      {
        heading: "Pečių siūlė – ant peties kaulo",
        paragraphs: ["Jei siūlė nusileidžia ant rankos, marškinėliai per dideli."],
      },
      {
        heading: "Apačia – ties klyno viduriu",
        paragraphs: ["Toks ilgis tinka beveik visiems, nesvarbu, ar marškinėlius kišate į kelnes."],
      },
      {
        heading: "Rankovės liečia ranką",
        paragraphs: ['Šiek tiek erdvės – gerai, plazdanti rankovė – ne. Daugiau apie <a href="/lt/tinklarastis/kaip-issirinkti-dydi">dydžio pasirinkimą</a>.'],
      },
    ],
  },
  {
    id: "bp_seed_sweatshirt_care_lt",
    locale: "lt",
    title: "Kaip skalbti džemperį, kad išliktų minkštas",
    slug: "kaip-skalbti-dzemperius",
    excerpt: "Išverstas, vėsus vanduo, jokios džiovyklės. Penki įpročiai, kurie išsaugo minkštumą ir raštus.",
    category_id: "bc_seed_care_lt",
    image: "sweatshirt-care",
    author_name: AUTHOR_STYLE,
    published_at: "2026-11-10T09:00:00Z",
    intro: "Džemperiai praranda minkštumą dėl karščio ir trinties. Didžiosios dalies to galima išvengti.",
    sections: [
      {
        heading: "Išverskite",
        paragraphs: ["Skalbiant išverstą, išorė ir raštas netrina kitų drabužių."],
      },
      {
        heading: "Vėsus vanduo ir švelni programa",
        paragraphs: ["Kasdieniams drabužiams pakanka 30 °C."],
      },
      {
        heading: "Džiovinkite paguldę",
        paragraphs: ["Džiovyklė – pagrindinė susitraukimo ir pūkelių priežastis."],
        list: ["Išversti", "30 °C, švelniai", "Be minkštiklio", "Džiovinti paguldžius"],
      },
    ],
  },
  {
    id: "bp_seed_cotton_lt",
    locale: "lt",
    title: "Medvilnė paprastai: trikotažas, kilpinis audinys ir tviltas",
    slug: "medvilne-paprastai",
    excerpt: "Iš to paties pluošto gaminami lengvi marškinėliai, šilti džemperiai ir tvirtos chino kelnės.",
    category_id: "bc_seed_care_lt",
    image: "materials",
    author_name: null,
    published_at: "2026-10-27T09:00:00Z",
    intro: "Prekių aprašymuose minimi skirtingi audiniai. Štai ką jie reiškia kasdien.",
    sections: [
      {
        heading: "Trikotažas",
        paragraphs: ['Lengvas, tamprus ir orui laidus. Naudojamas <a href="/lt/kategorija/shirts">marškinėliams</a>.'],
      },
      {
        heading: "Kilpinis audinys",
        paragraphs: ["Sunkesnis mezgimas su kilpomis viduje. Naudojamas džemperiams."],
      },
      {
        heading: "Tviltas",
        paragraphs: ["Austinis audinys su įstrižu rantu. Laiko formą. Naudojamas chino kelnėms."],
      },
    ],
  },
  {
    id: "bp_seed_size_lt",
    locale: "lt",
    title: "Kaip išsirinkti dydį per dvi minutes",
    slug: "kaip-issirinkti-dydi",
    excerpt: "Reikia tik matavimo juostos ir jau tinkančių marškinėlių.",
    category_id: "bc_seed_style_lt",
    image: "size-guide",
    author_name: AUTHOR_FIT,
    published_at: "2026-10-20T09:00:00Z",
    intro: "Kūno matmenys naudingi, bet drabužio matmenys – dar naudingesni.",
    sections: [
      {
        heading: "Išmatuokite mėgstamą drabužį",
        paragraphs: ["Paguldykite, išmatuokite nuo pažasties iki pažasties ir padauginkite iš dviejų."],
      },
      {
        heading: "Tarp dviejų dydžių?",
        paragraphs: ['Grąžinti galima per 30 dienų – žr. <a href="/lt/grazinimas">grąžinimas</a>.'],
      },
    ],
  },
  {
    id: "bp_seed_gifts_30_lt",
    locale: "lt",
    title: "Dovanos iki 30 €, kurias tikrai naudos",
    slug: "dovanos-iki-30-euru",
    excerpt: "Puodeliai, marškinėliai ir smulkmenos kolegoms, draugams ir slaptajam Kalėdų seneliui.",
    category_id: "bc_seed_gifts_lt",
    image: "mug-gifts",
    author_name: AUTHOR_STYLE,
    published_at: "2026-11-28T09:00:00Z",
    intro: "Gera maža dovana naudinga kasdien.",
    sections: [
      {
        heading: "Kavos mėgėjui",
        paragraphs: ['<a href="/lt/kategorija/merch">Puodelis</a> – klasika ne be priežasties.'],
      },
      {
        heading: "Kai žinote dydį",
        paragraphs: ["Neutralios spalvos marškinėliai – saugus pasirinkimas."],
      },
    ],
  },
  {
    id: "bp_seed_holiday_lt",
    locale: "lt",
    title: "Šventinių dovanų gidas 2026",
    slug: "sventiniu-dovanu-gidas-2026",
    excerpt: "Mūsų pasirinkimai pagal žmogų ir biudžetą bei paskutinės užsakymo datos prieš šventes.",
    category_id: "bc_seed_gifts_lt",
    image: "gift-guide",
    author_name: AUTHOR_EDITORIAL,
    published_at: "2026-11-21T09:00:00Z",
    intro: "Perkate dovanas visiems iš karto? Pradėkite čia.",
    sections: [
      {
        heading: "Tam, kuriam visada šalta",
        paragraphs: ['Storas <a href="/lt/kategorija/sweatshirts">džemperis</a> tamsia spalva.'],
      },
      {
        heading: "Paskutinės užsakymo datos",
        paragraphs: ['Užsisakykite iki gruodžio 18 d. Daugiau – <a href="/lt/pristatymas">pristatymas</a>.'],
      },
    ],
  },
  {
    id: "bp_seed_fabrics_lt",
    locale: "lt",
    title: "Kaip renkamės audinius",
    slug: "kaip-renkames-audinius",
    excerpt: "Kiekvienas audinys išskalbiamas, patikrinamas dėl pūkelių ir mėnesį dėvimas, kol patenka į parduotuvę.",
    category_id: "bc_seed_behind_lt",
    image: "behind-the-seams",
    author_name: AUTHOR_EDITORIAL,
    published_at: "2026-10-13T09:00:00Z",
    intro: "Mieliau parduosime mažiau, bet ilgaamžių dalykų.",
    sections: [
      {
        heading: "Dešimt skalbimų",
        paragraphs: ["Pavyzdžiai skalbiami dešimt kartų 30 °C. Jei susitraukia daugiau nei 3 %, atmetame."],
      },
      {
        heading: "Mėnuo tikro dėvėjimo",
        paragraphs: ["Paskutinis testas paprasčiausias: komanda drabužius dėvi."],
      },
    ],
  },
];

function toHtml(post: PostSeed): string {
  const parts = [`<p>${post.intro}</p>`];

  for (const section of post.sections) {
    parts.push(`<h2>${section.heading}</h2>`);
    parts.push(...section.paragraphs.map((paragraph) => `<p>${paragraph}</p>`));

    if (section.list?.length) {
      parts.push(`<ul>${section.list.map((item) => `<li>${item}</li>`).join("")}</ul>`);
    }
  }

  return parts.join("");
}

export default async function seedBlog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);

  // Soft-deleted seed records still hold their ids, so they count as existing too.
  const [existingCategories, existingPosts] = await Promise.all([
    blogModuleService.listBlogCategories({ id: categories.map((category) => category.id) }, { select: ["id"], withDeleted: true }),
    blogModuleService.listBlogPosts({ id: posts.map((post) => post.id) }, { select: ["id"], withDeleted: true }),
  ]);
  const existingCategoryIds = new Set(existingCategories.map((category) => category.id));
  const existingPostIds = new Set(existingPosts.map((post) => post.id));

  const newCategories = categories.filter((category) => !existingCategoryIds.has(category.id));
  const newPosts = posts.filter((post) => !existingPostIds.has(post.id));

  if (newCategories.length) {
    await blogModuleService.createBlogCategories(newCategories.map((category) => ({ ...category, is_active: true })));
  }

  if (newPosts.length) {
    await blogModuleService.createBlogPosts(
      newPosts.map((post) => ({
        id: post.id,
        locale: post.locale,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        content_html: toHtml(post),
        thumbnail: post.image ? `${IMAGE_BASE}/${post.image}.svg` : null,
        thumbnail_file_id: null,
        status: post.status ?? "published",
        published_at: new Date(post.published_at),
        author_name: post.author_name,
        category_id: post.category_id,
      }))
    );
  }

  logger.info(
    `Blog seeded: ${newCategories.length} of ${categories.length} categories and ${newPosts.length} of ${posts.length} posts inserted.`
  );
}
