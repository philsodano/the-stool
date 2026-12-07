/**
 * Newark, Delaware launch dataset.
 *
 * Research rules (see docs/DATA_POLICY.md):
 * - Every record cites the sources it came from (ids into `sources`).
 * - Prices, times and days are copied from the cited page. Nothing is estimated.
 * - Where a source omits a time or price, the field is null and the UI says "not posted".
 * - Where sources disagree, confidence = "conflicting" and the note says how.
 * - Pages read from a cached copy record that copy's date in snapshotAt.
 *
 * Researched 2026-12-07. Coordinates come from the U.S. Census Bureau geocoder.
 */
import type {
  DataSource,
  Establishment,
  HappyHour,
  Special,
  StoolEvent,
  TownDataset,
  VerificationMeta,
} from "@/lib/types";

const CHECKED = "2026-12-07";

const meta = (
  sourceIds: string[],
  confidence: VerificationMeta["confidence"] = "confirmed",
  note?: string,
): VerificationMeta => ({ sourceIds, verifiedAt: CHECKED, confidence, ...(note ? { note } : {}) });


// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------
export const sources: DataSource[] = [
  // Census geocoder
  { id: "src-census-geocoder", kind: "directory", label: "U.S. Census Bureau Geocoder (coordinates)", url: "https://geocoding.geo.census.gov/geocoder/", checkedAt: CHECKED },

  // Klondike Kate's
  { id: "src-kk-home", kind: "official_site", label: "Klondike Kate's website (home)", url: "https://klondikekates.getbento.com/", checkedAt: CHECKED, snapshotAt: "2026-12-04" },
  { id: "src-kk-location", kind: "official_site", label: "Klondike Kate's website (Hours & Location)", url: "https://klondikekates.getbento.com/location/klondike-kates/", checkedAt: CHECKED, snapshotAt: "2026-11-26" },
  { id: "src-kk-menus", kind: "official_menu", label: "Klondike Kate's menus (weekly & late-night specials)", url: "https://klondikekates.getbento.com/menus/", checkedAt: CHECKED },
  { id: "src-kk-specials", kind: "official_site", label: "Klondike Kate's Food & Drink Specials page", url: "https://klondikekates.getbento.com/Specials/", checkedAt: CHECKED, snapshotAt: "2026-12-05" },
  { id: "src-kk-music", kind: "official_site", label: "Klondike Kate's Live Music & Events page", url: "https://klondikekates.getbento.com/live-music-and-events/", checkedAt: CHECKED, snapshotAt: "2026-12-07" },
  { id: "src-kk-hh-post", kind: "official_site", label: "Klondike Kate's blog post: happy hour deals (undated)", url: "https://klondikekates.getbento.com/news-item/happy-hour-discover-the-best-deals-in-newark", checkedAt: CHECKED, publishedAt: null },

  // Rockwell's on Main
  { id: "src-rw-location", kind: "official_site", label: "Rockwell's on Main website (Hours & Location)", url: "https://www.rockwellsonmain.com/location/rockwellsonmain/", checkedAt: CHECKED },
  { id: "src-rw-menus", kind: "official_menu", label: "Rockwell's on Main menus (Happy Hour Bar Menu)", url: "https://www.rockwellsonmain.com/menus/", checkedAt: CHECKED },
  { id: "src-rw-home", kind: "official_site", label: "Rockwell's on Main website (home)", url: "https://www.rockwellsonmain.com/", checkedAt: CHECKED, snapshotAt: "2026-12-07" },
  { id: "src-rw-music", kind: "official_site", label: "Rockwell's on Main Music page (no events listed)", url: "https://www.rockwellsonmain.com/music/", checkedAt: CHECKED },
  { id: "src-rw-opentable", kind: "listing", label: "OpenTable: Rockwell's on Main", url: "https://www.opentable.com.mx/r/rockwells-on-main-newark", checkedAt: CHECKED, snapshotAt: "2026-12-07" },
  { id: "src-rw-newarkpost", kind: "news", label: "Newark Post: Rockwell's on Main steakhouse opens in downtown Newark", url: "https://www.newarkpostonline.com/news/rockwells-on-main-steakhouse-opens-in-downtown-newark/article_6b1008f4-3808-4bc5-8781-94aa7a610417.html", checkedAt: CHECKED, publishedAt: "2026-09-15" },
  { id: "src-rw-inquirer", kind: "news", label: "Philadelphia Inquirer: Rockwell's replaces original Iron Hill in Newark", url: "https://www.inquirer.com/business/iron-hill-brewery-newark-steakhouse-20260501.html", checkedAt: CHECKED, publishedAt: "2026-05-01" },

  // Home Grown Cafe
  { id: "src-hg-location", kind: "official_site", label: "Home Grown Cafe website (Hours & Location)", url: "https://www.homegrowncafe.com/location/home-grown-cafe/", checkedAt: CHECKED },
  { id: "src-hg-outabout", kind: "news", label: "Out & About Magazine: Bites, October 2026", url: "https://outandaboutnow.com/bites-october-2026/", checkedAt: CHECKED, snapshotAt: "2026-12-06" },

  // Santa Fe
  { id: "src-sf-newark", kind: "official_site", label: "Santa Fe Mexican Grill website (Newark)", url: "https://www.santafemexicangrill.com/newark/", checkedAt: CHECKED },
  { id: "src-sf-menus", kind: "official_menu", label: "Santa Fe Mexican Grill Newark menus", url: "https://www.santafemexicangrill.com/newark-menus", checkedAt: CHECKED, snapshotAt: "2026-11-16" },
  { id: "src-sf-hh", kind: "official_menu", label: "Santa Fe Mexican Grill Newark Happy Hour menu", url: "https://www.santafemexicangrill.com/newark-happy-hour-menu", checkedAt: CHECKED },
  { id: "src-sf-opentable", kind: "listing", label: "OpenTable: Santa Fe Mexican Grill & Bar, Newark", url: "https://www.opentable.co.uk/santa-fe-mexican-grill-and-bar-newark", checkedAt: CHECKED },

  // Taverna
  { id: "src-tv-location", kind: "official_site", label: "Taverna website (Main Street location)", url: "https://www.tavernapdg.com/location/taverna-main-street/", checkedAt: CHECKED, snapshotAt: "2026-10-21" },
  { id: "src-tv-fooddrink", kind: "official_menu", label: "Taverna Main Street Food & Drink page", url: "https://www.tavernapdg.com/main-street-food-and-drink/", checkedAt: CHECKED, snapshotAt: "2026-11-16" },
  { id: "src-tv-opentable", kind: "listing", label: "OpenTable: Taverna Rustic Italian, Newark", url: "https://www.opentable.com/r/taverna-rustic-italian-newark", checkedAt: CHECKED, snapshotAt: "2026-11-13" },

  // Grain
  { id: "src-gr-newark", kind: "official_site", label: "Grain Craft Bar + Kitchen website (Newark)", url: "https://meetatgrain.com/newark", checkedAt: CHECKED, snapshotAt: "2026-12-07" },
  { id: "src-gr-visitde", kind: "directory", label: "Visit Delaware: Grain Craft Bar + Kitchen", url: "https://www.visitdelaware.com/listings/grain-craft-bar-kitchen/5709", checkedAt: CHECKED },

  // Grotto
  { id: "src-gp-newark", kind: "official_site", label: "Grotto Pizza website (Newark location)", url: "https://www.grottopizza.com/locations/newark/", checkedAt: CHECKED, snapshotAt: "2026-11-02" },

  // Caffe Gelato
  { id: "src-cg-menus", kind: "official_menu", label: "Caffé Gelato menus (hours, happy hour, nightcap)", url: "https://www.caffegelato.net/menus/", checkedAt: CHECKED },
  { id: "src-cg-events", kind: "official_site", label: "Caffé Gelato Upcoming Events", url: "https://www.caffegelato.net/events/", checkedAt: CHECKED },
  { id: "src-cg-opentable", kind: "listing", label: "OpenTable: Caffé Gelato", url: "https://opentable.com/caffe-gelato", checkedAt: CHECKED, snapshotAt: "2026-11-26" },

  // Deer Park
  { id: "src-dp-opentable", kind: "listing", label: "OpenTable: Deer Park Tavern", url: "https://opentable.ca/r/deer-park-tavern-newark", checkedAt: CHECKED },
  { id: "src-dp-toast", kind: "listing", label: "Toast online ordering: Deer Park Tavern", url: "https://www.toasttab.com/local/order/deer-park-tavern-108-w-main-st", checkedAt: CHECKED },

  // Founding Brothers
  { id: "src-fb-newarkpost", kind: "news", label: "Newark Post: New restaurant and bar brings Nashville honky tonk vibes to Main Street", url: "https://www.newarkpostonline.com/news/new-restaurant-and-bar-brings-nashville-honky-tonk-vibes-to-main-street/article_4e9a1b40-23ff-4b4f-9bbc-2047d6e3bd6c.html", checkedAt: CHECKED, publishedAt: "2025-08-14" },
  { id: "src-fb-toast", kind: "listing", label: "Toast online ordering: Founding Brothers", url: "https://toast.app/r/founding-brothers-pub-restaurant-168-east-main-street/order", checkedAt: CHECKED },

  // Market-level research
  { id: "src-np-2026-preview", kind: "news", label: "Newark Post: The year ahead, 20+ Newark stories to watch in 2026", url: "https://www.newarkpostonline.com/news/the-year-ahead-20-newark-stories-to-watch-in-2026/article_6dd785ca-5650-4213-9949-b50568839d1b.html", checkedAt: CHECKED },
  { id: "src-np-coming-soon-2024", kind: "news", label: "Newark Post: Coming soon to Newark's Main Street (Aug 2024)", url: "https://www.newarkpostonline.com/news/coming-soon-to-newarks-main-street-hot-chicken-barbecue-gourmet-doughnuts-chinese-dumplings-and-more/article_b3a6456a-593d-11ef-baa4-9bdc63f649d9.html", checkedAt: CHECKED, publishedAt: "2024-08-13" },
  { id: "src-322-opentable", kind: "listing", label: "OpenTable: 322 BBQ, Hill Donut Co. and Pancake House (marked permanently closed)", url: "https://opentable.ae/r/322-bbq-hill-donut-co-and-pancake-house-newark", checkedAt: CHECKED },
  { id: "src-restaurantji-bars", kind: "directory", label: "Restaurantji: Bars in Newark, DE", url: "https://www.restaurantji.com/de/newark/bars/", checkedAt: CHECKED },
  { id: "src-greene-turtle-ot", kind: "listing", label: "OpenTable: The Greene Turtle, Newark", url: "https://www.opentable.com/r/the-greene-turtle-sports-bar-and-grille-newark-4", checkedAt: CHECKED, snapshotAt: "2026-11-25" },
  { id: "src-babs-chesco", kind: "news", label: "MyChesCo: Bab's Hot Chicken opens second location in Newark", url: "https://www.mychesco.com/a/news/regional/babs-hot-chicken-opens-second-location-in-newark-delaware", checkedAt: CHECKED },
  { id: "src-delawarelive-hamiltons", kind: "news", label: "Delaware LIVE: Hamilton's on Main (102 E. Main St.)", url: "https://delawarelive.com/?p=178922", checkedAt: CHECKED, publishedAt: "2022-03-16" },
  { id: "src-green-mansion-mq", kind: "listing", label: "MapQuest: The Green Mansion", url: "https://phoenix.aws.mapquest.com/us/delaware/the-green-mansion-440900850", checkedAt: CHECKED },
];

// ---------------------------------------------------------------------------
// Establishments
// ---------------------------------------------------------------------------
const base = {
  townId: "town-newark-de",
  status: "active" as const,
  verifiedBusiness: false,
  logoUrl: null,
  photos: [],
  lastVerifiedAt: CHECKED,
  sponsored: false,
  featured: false,
  exceptions: [],
  announcements: [],
  kitchenHours: null,
};

const noEntryPolicy = (ids: string[]) => ({
  text: null,
  meta: meta(ids, "unconfirmed", "No age or entry policy was published on the sources checked."),
});

export const establishments: Establishment[] = [
  {
    ...base,
    id: "est-klondike-kates",
    slug: "klondike-kates",
    name: "Klondike Kate's",
    address: "158 E Main St, Newark, DE 19711",
    lat: 39.683593394084,
    lng: -75.746798406444,
    phone: "(302) 737-6100",
    website: "https://www.klondikekates.com/",
    socials: { instagram: "https://www.instagram.com/klondikekates", facebook: "https://www.facebook.com/KatesNewark", x: "https://twitter.com/KlondikeKates" },
    description:
      "Main Street restaurant and saloon with a late-night menu served 10 PM to 1 AM nightly. Quizzo on Mondays, karaoke on Tuesdays, resident DJs on weekends, and a holiday pop-up called The Sleigh Bar during the season.",
    atmosphere: ["Saloon", "Late night", "DJs & bands", "Brunch"],
    categories: ["bar", "restaurant"],
    features: { outdoorSeating: null, sportsBar: null, liveMusic: true, coverCharge: null },
    entryPolicy: noEntryPolicy(["src-kk-music", "src-kk-home"]),
    hours: {
      windows: [
        ...[1, 2, 3, 4, 5].map((d) => ({ day: d as 1, open: "11:00", close: "01:00" })),
        { day: 6, open: "10:00", close: "01:00", label: "Brunch 10–2, dinner menu 2 PM–1 AM" },
        { day: 0, open: "10:00", close: "01:00", label: "Brunch 10–2, dinner menu 2 PM–1 AM" },
      ],
      meta: meta(["src-kk-location"]),
    },
    kitchenHours: null,
    featured: true,
    sourceIds: ["src-kk-home", "src-kk-location", "src-kk-menus", "src-kk-specials", "src-kk-music", "src-kk-hh-post", "src-census-geocoder"],
  },
  {
    ...base,
    id: "est-grotto-pizza",
    slug: "grotto-pizza",
    name: "Grotto Pizza",
    address: "45 E Main St, Newark, DE 19711",
    lat: 39.683136949363,
    lng: -75.751156042108,
    phone: "(302) 369-0600",
    website: "https://www.grottopizza.com/locations/newark/",
    socials: {},
    description:
      "Pizza restaurant with a sports bar and game room. Posts the deepest weekly drink-special calendar on Main Street, plus a reverse happy hour Sunday to Wednesday nights.",
    atmosphere: ["Sports bar", "Game room", "Pizza", "Late night"],
    categories: ["restaurant", "sports_bar"],
    features: { outdoorSeating: null, sportsBar: true, liveMusic: null, coverCharge: null },
    entryPolicy: noEntryPolicy(["src-gp-newark"]),
    hours: {
      windows: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ day: d as 0, open: "11:00", close: "01:00" })),
      meta: meta(["src-gp-newark"], "confirmed", "Website snapshot dated 2026-11-02."),
    },
    sourceIds: ["src-gp-newark", "src-census-geocoder"],
  },
  {
    ...base,
    id: "est-santa-fe",
    slug: "santa-fe-mexican-grill",
    name: "Santa Fe Mexican Grill",
    address: "190 E Main St, Newark, DE 19711",
    lat: 39.683664409006,
    lng: -75.745847222996,
    phone: "(302) 369-2500",
    website: "https://www.santafemexicangrill.com/newark/",
    socials: { instagram: "https://www.instagram.com/santafemexicangrill/" },
    description:
      "Mexican grill and bar known for margaritas. Weekday happy hour 3:30 to 6:30 PM with posted prices on margaritas, drafts, rail drinks and bar food. Weekend brunch.",
    atmosphere: ["Margaritas", "Mexican", "Brunch"],
    categories: ["restaurant", "bar"],
    features: { outdoorSeating: null, sportsBar: null, liveMusic: null, coverCharge: null },
    entryPolicy: noEntryPolicy(["src-sf-newark"]),
    hours: {
      windows: [
        { day: 1, open: "15:00", close: "22:00" },
        { day: 2, open: "15:00", close: "22:00" },
        { day: 3, open: "11:30", close: "22:00" },
        { day: 4, open: "11:30", close: "22:00" },
        { day: 5, open: "11:30", close: "01:00" },
        { day: 6, open: "11:00", close: "01:00" },
        { day: 0, open: "11:00", close: "22:00" },
      ],
      meta: meta(["src-sf-newark", "src-sf-opentable"], "conflicting", "Official site hours used. OpenTable lists Mon–Fri lunch from 11:30 and earlier closing times."),
    },
    sourceIds: ["src-sf-newark", "src-sf-menus", "src-sf-hh", "src-sf-opentable", "src-census-geocoder"],
  },
  {
    ...base,
    id: "est-rockwells",
    slug: "rockwells-on-main",
    name: "Rockwell's on Main",
    address: "147 E Main St, Newark, DE 19711",
    lat: 39.68346015086,
    lng: -75.747042715168,
    phone: "(302) 266-4458",
    website: "https://www.rockwellsonmain.com/",
    socials: { instagram: "https://www.instagram.com/rockwells_on_main/" },
    description:
      "American steakhouse that opened in September 2026 in the former Iron Hill Brewery space, from the Martuscelli Restaurant Group (also behind Klondike Kate's). Large bar area, weekday happy hour bar menu, and a $27 \"broke college kid cut\" with a valid college ID.",
    atmosphere: ["Steakhouse", "Cocktails", "Date night", "Brunch"],
    categories: ["restaurant", "steakhouse", "bar"],
    features: { outdoorSeating: null, sportsBar: false, liveMusic: null, coverCharge: null },
    entryPolicy: noEntryPolicy(["src-rw-location"]),
    hours: {
      windows: [
        { day: 0, open: "10:00", close: "15:00", label: "Brunch" },
        { day: 0, open: "16:00", close: "22:00", label: "Dinner" },
        { day: 1, open: "16:00", close: "22:00", label: "Dinner" },
        { day: 2, open: "16:00", close: "22:00", label: "Dinner" },
        { day: 3, open: "16:00", close: "22:00", label: "Dinner" },
        { day: 4, open: "16:00", close: "22:00", label: "Dinner" },
        { day: 5, open: "16:00", close: "23:00", label: "Dinner" },
        { day: 6, open: "11:00", close: "15:00", label: "Lunch" },
        { day: 6, open: "16:00", close: "23:00", label: "Dinner" },
      ],
      meta: meta(
        ["src-rw-location", "src-rw-opentable"],
        "conflicting",
        "Official site used. It lists dinner from 4 PM but happy hour from 3 PM on weekdays, so the bar likely opens by 3; that is not stated. OpenTable lists Saturday brunch instead of lunch.",
      ),
    },
    exceptions: [
      {
        id: "exc-rw-xmas-eve-2026",
        startDate: "2026-12-24",
        endDate: "2026-12-24",
        type: "modified_hours",
        windows: [{ open: "16:00", close: "20:00" }],
        label: "Christmas Eve: 4–8 PM",
        meta: meta(["src-rw-location"]),
      },
      {
        id: "exc-rw-xmas-2026",
        startDate: "2026-12-25",
        endDate: "2026-12-25",
        type: "closed",
        label: "Closed Christmas Day",
        meta: meta(["src-rw-location"]),
      },
    ],
    sourceIds: ["src-rw-location", "src-rw-menus", "src-rw-home", "src-rw-music", "src-rw-opentable", "src-rw-newarkpost", "src-rw-inquirer", "src-census-geocoder"],
  },
  {
    ...base,
    id: "est-home-grown",
    slug: "home-grown-cafe",
    name: "Home Grown Cafe",
    address: "126 E Main St, Newark, DE 19711",
    lat: 39.683504541151,
    lng: -75.747956311261,
    phone: "(302) 266-6993",
    website: "https://www.homegrowncafe.com/",
    socials: { instagram: "https://www.instagram.com/homegrowncafede/", facebook: "https://www.facebook.com/pages/Homegrown-Cafe/473725429310518" },
    description:
      "Main Street restaurant open since 2000, with a weekday happy hour from 4 to 6 PM and late hours on Friday and Saturday. An expansion announced in fall 2026 adds a separate bar, private dining room and larger deck.",
    atmosphere: ["Restaurant bar", "Brunch", "Late night (Fri–Sat)"],
    categories: ["restaurant", "bar"],
    features: { outdoorSeating: null, sportsBar: false, liveMusic: null, coverCharge: null },
    entryPolicy: noEntryPolicy(["src-hg-location"]),
    hours: {
      windows: [
        { day: 3, open: "11:30", close: "23:00" },
        { day: 4, open: "11:30", close: "23:00" },
        { day: 5, open: "11:30", close: "01:00" },
        { day: 6, open: "09:30", close: "01:00", label: "Brunch 9:30–3, light fare 3–4" },
        { day: 0, open: "09:30", close: "22:00", label: "Brunch 9:30–3, light fare 3–4" },
      ],
      unknownDays: [1, 2],
      meta: meta(["src-hg-location"], "confirmed", "Regular Monday/Tuesday hours are not posted; only the seasonal dates below are."),
    },
    exceptions: [
      {
        id: "exc-hg-montue-closed",
        startDate: "2026-11-22",
        endDate: "2026-12-13",
        days: [1, 2],
        type: "closed",
        label: "Closed Mondays & Tuesdays, Nov 22 – Dec 13",
        meta: meta(["src-hg-location"], "confirmed", "Website gives the dates without a year; read in December 2026."),
      },
      {
        id: "exc-hg-montue-dec",
        startDate: "2026-12-13",
        endDate: "2027-01-03",
        days: [1, 2],
        type: "modified_hours",
        windows: [{ open: "16:00", close: "22:00" }],
        label: "Mondays & Tuesdays 4–10 PM, Dec 13 – Jan 3",
        meta: meta(["src-hg-location"], "confirmed", "Website gives the dates without a year; read in December 2026."),
      },
    ],
    announcements: [
      {
        id: "ann-hg-expansion",
        title: "Expansion closure expected after New Year's",
        body: "Home Grown said it will stay open during early construction, then close for about six weeks after New Year's weekend and reopen as one larger space in early 2027. Exact dates have not been announced.",
        postedAt: "2026-10-01",
        expiresAt: "2027-03-31",
        meta: meta(["src-hg-outabout"], "unconfirmed", "Reported by Out & About Magazine; exact closure dates not published."),
      },
    ],
    sourceIds: ["src-hg-location", "src-hg-outabout", "src-census-geocoder"],
  },
  {
    ...base,
    id: "est-caffe-gelato",
    slug: "caffe-gelato",
    name: "Caffé Gelato",
    address: "90 E Main St, Newark, DE 19711",
    lat: 39.683368008819,
    lng: -75.749765367011,
    phone: "(302) 738-5811",
    website: "https://www.caffegelato.net/",
    socials: {},
    description:
      "Italian restaurant with a bar and patio and a Wine Spectator Award of Excellence wine list. Weekday happy hour with half-price small plates, pizza and pasta, and a Friday–Saturday \"Nightcap\" with half-price martinis and cocktails (entrée purchase required).",
    atmosphere: ["Wine", "Patio", "Italian", "Date night"],
    categories: ["restaurant", "wine_bar"],
    features: { outdoorSeating: true, sportsBar: false, liveMusic: null, coverCharge: null },
    entryPolicy: noEntryPolicy(["src-cg-menus"]),
    hours: {
      windows: [
        { day: 1, open: "11:00", close: "21:00" },
        { day: 2, open: "11:00", close: "22:00" },
        { day: 3, open: "11:00", close: "22:00" },
        { day: 4, open: "11:00", close: "22:00" },
        { day: 5, open: "11:00", close: "23:00" },
        { day: 6, open: "10:00", close: "23:00", label: "Brunch 10–4, dinner 4–11" },
        { day: 0, open: "10:00", close: "21:00", label: "Brunch 10–4, dinner 4–9" },
      ],
      meta: meta(
        ["src-cg-menus", "src-cg-opentable"],
        "conflicting",
        "Official menus page used (lunch weekdays 11–4, dinner Mon 4–9, Tue–Thu 4–10, Fri–Sat 4–11, Sun 4–9). OpenTable shows earlier dinner closing times.",
      ),
    },
    sourceIds: ["src-cg-menus", "src-cg-events", "src-cg-opentable", "src-census-geocoder"],
  },
  {
    ...base,
    id: "est-grain",
    slug: "grain-craft-bar-kitchen",
    name: "Grain Craft Bar + Kitchen",
    address: "270 E Main St, Newark, DE 19711",
    lat: 39.683931228125,
    lng: -75.742487972926,
    phone: "(302) 294-6921",
    website: "https://meetatgrain.com/newark",
    socials: {},
    description:
      "Craft beer bar and kitchen at the east end of Main Street with about 20 taps (per Visit Delaware). Bingo on Mondays, trivia on Tuesdays, and live music on Saturday nights. Walk-ins only except Easter and Mother's Day.",
    atmosphere: ["Craft beer", "Trivia", "Live music", "Brunch"],
    categories: ["bar", "restaurant"],
    features: { outdoorSeating: null, sportsBar: null, liveMusic: true, coverCharge: null },
    entryPolicy: noEntryPolicy(["src-gr-newark"]),
    hours: {
      windows: [
        { day: 0, open: "10:00", close: "22:00" },
        { day: 1, open: "11:30", close: "22:00" },
        { day: 2, open: "11:30", close: "22:00" },
        { day: 3, open: "11:30", close: "22:00" },
        { day: 4, open: "11:30", close: "23:00" },
        { day: 5, open: "11:30", close: "01:00" },
        { day: 6, open: "10:00", close: "01:00" },
      ],
      meta: meta(["src-gr-newark"]),
    },
    sourceIds: ["src-gr-newark", "src-gr-visitde", "src-census-geocoder"],
  },
  {
    ...base,
    id: "est-taverna",
    slug: "taverna-rustic-italian",
    name: "Taverna Rustic Italian",
    address: "121 E Main St, Newark, DE 19711",
    lat: 39.683368485349,
    lng: -75.748213882405,
    phone: "(302) 444-4334",
    website: "https://www.tavernapdg.com/location/taverna-main-street/",
    socials: { instagram: "https://www.instagram.com/tavernamainstreet" },
    description:
      "Rustic Italian restaurant with a marble bar, homemade pastas and coal-fired pizzas. Sunday brunch includes bottomless mimosas with an entrée purchase (price not posted).",
    atmosphere: ["Italian", "Restaurant bar", "Brunch"],
    categories: ["restaurant"],
    features: { outdoorSeating: null, sportsBar: false, liveMusic: null, coverCharge: false },
    entryPolicy: noEntryPolicy(["src-tv-location"]),
    hours: {
      windows: [
        ...[1, 2, 3, 4, 5, 6].map((d) => ({ day: d as 1, open: "11:30", close: "22:00", label: "Lunch 11:30–3, dinner 3–10" })),
        { day: 0, open: "11:00", close: "21:00", label: "Brunch 11–3, dinner 3–9" },
      ],
      meta: meta(["src-tv-location", "src-tv-opentable"]),
    },
    sourceIds: ["src-tv-location", "src-tv-fooddrink", "src-tv-opentable", "src-census-geocoder"],
  },
  {
    ...base,
    id: "est-deer-park",
    slug: "deer-park-tavern",
    name: "Deer Park Tavern",
    address: "108 W Main St, Newark, DE 19711",
    lat: 39.68328155433,
    lng: -75.756839837104,
    phone: null,
    website: null,
    socials: {},
    description:
      "Historic tavern at the west end of Main Street (at New London Road) with a full bar, bar dining and late-night service, per its OpenTable listing. Its own website could not be reached on 2026-12-07, so hours and specials here are unconfirmed.",
    atmosphere: ["Historic tavern", "Late night", "Full bar"],
    categories: ["bar", "restaurant", "pub"],
    features: { outdoorSeating: null, sportsBar: null, liveMusic: null, coverCharge: null },
    entryPolicy: noEntryPolicy(["src-dp-opentable"]),
    hours: {
      windows: [
        ...[1, 2, 3, 4, 5, 6].map((d) => ({ day: d as 1, open: "11:30", close: "01:00" })),
        { day: 0, open: "09:00", close: "01:00" },
      ],
      meta: meta(
        ["src-dp-opentable", "src-dp-toast"],
        "conflicting",
        "OpenTable lists Mon–Sat 11:30 AM–1 AM, Sun 9 AM–1 AM. Toast online ordering shows 11:30 AM–11 PM (Sun 3–11 PM), which may be kitchen/ordering hours only. Official site unreachable.",
      ),
    },
    sourceIds: ["src-dp-opentable", "src-dp-toast", "src-census-geocoder"],
  },
  {
    ...base,
    id: "est-founding-brothers",
    slug: "founding-brothers",
    name: "Founding Brothers",
    address: "168 E Main St, Newark, DE 19711",
    lat: 39.683611165931,
    lng: -75.74643234309,
    phone: null,
    website: null,
    socials: {},
    description:
      "Nashville honky-tonk style restaurant and bar that opened in August 2025 in the former 2SPizza and Arena's Deli & Bar space. The Newark Post reported live country music on weekends at opening.",
    atmosphere: ["Honky tonk", "Country music", "Southern food"],
    categories: ["bar", "restaurant"],
    features: { outdoorSeating: null, sportsBar: null, liveMusic: null, coverCharge: null },
    entryPolicy: noEntryPolicy(["src-fb-newarkpost"]),
    hours: {
      windows: [
        ...[0, 1, 2, 3, 4].map((d) => ({ day: d as 0, open: "11:00", close: "22:00" })),
        { day: 5, open: "11:00", close: "23:00" },
        { day: 6, open: "11:00", close: "23:00" },
      ],
      meta: meta(["src-fb-toast"], "unconfirmed", "From Toast online-ordering hours. No official hours page found; bar may stay open later."),
    },
    sourceIds: ["src-fb-newarkpost", "src-fb-toast", "src-census-geocoder"],
  },
];

// ---------------------------------------------------------------------------
// Happy hours
// ---------------------------------------------------------------------------
export const happyHours: HappyHour[] = [
  {
    id: "hh-kk",
    establishmentId: "est-klondike-kates",
    title: "Happy Hour",
    schedule: { kind: "recurring", days: [1, 2, 3, 4, 5], start: "15:00", end: "18:00" },
    notes: "Deals on select drinks and bar bites.",
    meta: meta(
      ["src-kk-home", "src-kk-hh-post", "src-kk-location"],
      "conflicting",
      "Home page and blog say Mon–Fri 3–6 PM; the Hours & Location page says Mon–Thu 4–6 PM. Ask before you go.",
    ),
  },
  {
    id: "hh-grotto",
    establishmentId: "est-grotto-pizza",
    title: "Happy Hour",
    schedule: { kind: "recurring", days: [1, 2, 3, 4, 5], start: "16:00", end: "21:00" },
    notes: "Items and prices are on a linked details page that was not captured.",
    meta: meta(["src-gp-newark"]),
  },
  {
    id: "hh-grotto-reverse",
    establishmentId: "est-grotto-pizza",
    title: "Reverse Happy Hour",
    schedule: { kind: "recurring", days: [0, 1, 2, 3], start: "22:00", end: "01:00" },
    notes: "Items and prices not listed on the location page.",
    meta: meta(["src-gp-newark"]),
  },
  {
    id: "hh-santa-fe",
    establishmentId: "est-santa-fe",
    title: "Happy Hour",
    schedule: { kind: "recurring", days: [1, 2, 3, 4, 5], start: "15:30", end: "18:30" },
    meta: meta(["src-sf-hh", "src-sf-menus"]),
  },
  {
    id: "hh-rockwells",
    establishmentId: "est-rockwells",
    title: "Happy Hour Bar Menu",
    schedule: { kind: "recurring", days: [1, 2, 3, 4, 5], start: "15:00", end: "18:00" },
    notes: "Bar menu served 3–6 PM. The menu lists prices but does not say which, if any, are discounted.",
    meta: meta(["src-rw-location", "src-rw-menus"]),
  },
  {
    id: "hh-home-grown",
    establishmentId: "est-home-grown",
    title: "Happy Hour",
    schedule: { kind: "recurring", days: [1, 2, 3, 4, 5], start: "16:00", end: "18:00" },
    notes: "The happy hour menu is hosted on OpenTable and was not captured, so no prices are listed here.",
    meta: meta(["src-hg-location"]),
  },
  {
    id: "hh-caffe-gelato",
    establishmentId: "est-caffe-gelato",
    title: "Happy Hour (Bar & Patio)",
    schedule: { kind: "recurring", days: [1, 2, 3, 4, 5], start: "16:00", end: "18:00" },
    meta: meta(["src-cg-menus"]),
  },
  {
    id: "hh-caffe-gelato-nightcap",
    establishmentId: "est-caffe-gelato",
    title: "Nightcap (Bar & Patio)",
    schedule: { kind: "recurring", days: [5, 6], start: "20:00", end: null },
    notes: "Alcohol specials require an entrée purchase.",
    meta: meta(["src-cg-menus"]),
  },
  {
    id: "hh-grain",
    establishmentId: "est-grain",
    title: "Happy Hour",
    schedule: { kind: "recurring", days: [1, 2, 3, 4, 5], start: "15:00", end: "18:00" },
    notes: "Deals are posted as an image on Grain's site, so items and prices are not listed here.",
    meta: meta(["src-gr-newark"]),
  },
];

// ---------------------------------------------------------------------------
// Specials
// ---------------------------------------------------------------------------
type SpecialInput = Omit<Special, "meta" | "category" | "dealTypes"> &
  Partial<Pick<Special, "category" | "dealTypes">> & { meta: VerificationMeta };

const sp = (s: SpecialInput): Special => ({ category: "daily", dealTypes: [], ...s });

const hhSched = (hh: string) => happyHours.find((h) => h.id === hh)!.schedule;

export const specials: Special[] = [
  // --- Santa Fe happy hour (official HH menu, exact prices) ---
  ...(
    [
      ["sf-lucky-duck", "18 oz Lucky Duck Marg", 7, ["cocktail"]],
      ["sf-fishbowl", "Classic Fishbowl Margs", 6, ["cocktail"]],
      ["sf-skinnies", "12 oz Hand Shaken Skinnies", 8, ["cocktail"]],
      ["sf-drafts", "All Draft Beer", 5, ["beer"]],
      ["sf-rails", "Rail Drinks", 5, ["spirits"]],
      ["sf-queso", "Queso and Chips (Blanco or Flameado)", 5, ["food"]],
      ["sf-half-nachos", "½ Nachos", 7, ["food"]],
      ["sf-street-tacos", "3 Street Tacos", 12, ["food"]],
    ] as const
  ).map(([id, title, price, types]) =>
    sp({
      id,
      establishmentId: "est-santa-fe",
      happyHourId: "hh-santa-fe",
      title,
      category: "happy_hour",
      dealTypes: [...types],
      price,
      priceText: id === "sf-street-tacos" ? "3 for $12" : null,
      restrictions: null,
      schedule: hhSched("hh-santa-fe"),
      meta: meta(["src-sf-hh"]),
    }),
  ),
  sp({
    id: "sf-quesadillas",
    establishmentId: "est-santa-fe",
    happyHourId: "hh-santa-fe",
    title: "Quesadillas",
    category: "happy_hour",
    dealTypes: ["food"],
    price: 6,
    priceText: "Cheese $6 · Chicken $7 · Steak $8",
    restrictions: null,
    schedule: hhSched("hh-santa-fe"),
    meta: meta(["src-sf-hh"]),
  }),

  // --- Caffé Gelato ---
  ...(
    [
      ["cg-wine", "Featured Wine", 6, null, ["wine"]],
      ["cg-drafts", "Craft Drafts", 6, null, ["beer"]],
      ["cg-martinis", "Martinis", 8, null, ["cocktail"]],
      ["cg-small-plates", "Small Plates", null, "½ price", ["food"]],
      ["cg-pizza", "Pizza", null, "½ price", ["food"]],
      ["cg-pasta", "Pasta", null, "½ price", ["food"]],
    ] as const
  ).map(([id, title, price, priceText, types]) =>
    sp({
      id,
      establishmentId: "est-caffe-gelato",
      happyHourId: "hh-caffe-gelato",
      title,
      category: "happy_hour",
      dealTypes: [...types],
      price,
      priceText,
      restrictions: "Bar & patio",
      schedule: hhSched("hh-caffe-gelato"),
      meta: meta(["src-cg-menus"]),
    }),
  ),
  sp({
    id: "cg-nightcap-martinis",
    establishmentId: "est-caffe-gelato",
    happyHourId: "hh-caffe-gelato-nightcap",
    title: "Martinis",
    category: "late_night",
    dealTypes: ["cocktail"],
    price: null,
    priceText: "½ price",
    restrictions: "Bar & patio. Requires entrée purchase.",
    schedule: hhSched("hh-caffe-gelato-nightcap"),
    meta: meta(["src-cg-menus"]),
  }),
  sp({
    id: "cg-nightcap-cocktails",
    establishmentId: "est-caffe-gelato",
    happyHourId: "hh-caffe-gelato-nightcap",
    title: "Cocktails",
    category: "late_night",
    dealTypes: ["cocktail"],
    price: null,
    priceText: "½ price",
    restrictions: "Bar & patio. Requires entrée purchase.",
    schedule: hhSched("hh-caffe-gelato-nightcap"),
    meta: meta(["src-cg-menus"]),
  }),

  // --- Rockwell's happy hour bar menu (prices listed; discount not stated) ---
  ...(
    [
      ["rw-reuben-egg-rolls", "Reuben Egg Rolls", 14],
      ["rw-study-break-mac", "Study Break Mac", 18],
      ["rw-hen-house-wings", "Hen House Wings", 18],
      ["rw-study-hall-nachos", "Study Hall Nachos", 18],
      ["rw-margarita-flatbread", "Classic Margarita Flatbread", 14],
      ["rw-grad-smash", "The Grad Smash Burger", 15],
      ["rw-slaw-dog", "Slaw Dog", 12],
    ] as const
  ).map(([id, title, price]) =>
    sp({
      id,
      establishmentId: "est-rockwells",
      happyHourId: "hh-rockwells",
      title,
      category: "happy_hour",
      dealTypes: ["food"],
      price,
      priceText: null,
      restrictions: "Happy Hour Bar Menu item. Menu does not say whether this price is discounted.",
      schedule: hhSched("hh-rockwells"),
      meta: meta(["src-rw-menus"]),
    }),
  ),
  sp({
    id: "rw-broke-college-kid",
    establishmentId: "est-rockwells",
    title: "Broke College Kid Cut",
    description: "12 oz chef's cut of the day with mac & cheese.",
    category: "food",
    dealTypes: ["food"],
    price: 27,
    priceText: null,
    restrictions: "Valid college ID required.",
    schedule: { kind: "recurring", days: [0, 1, 2, 3, 4, 5, 6], start: null, end: null },
    meta: meta(["src-rw-menus", "src-rw-newarkpost"], "confirmed", "Listed on the happy hour bar menu; the Newark Post describes it as available with a valid college ID. Serving times not stated."),
  }),

  // --- Grotto Pizza weekly calendar ---
  sp({
    id: "gp-industry-rumple",
    establishmentId: "est-grotto-pizza",
    title: "Industry Night: Rumple Minze shots",
    category: "late_night",
    dealTypes: ["spirits"],
    price: 5,
    priceText: null,
    restrictions: null,
    schedule: { kind: "recurring", days: [0], start: "22:00", end: "01:00" },
    meta: meta(["src-gp-newark"]),
  }),
  sp({
    id: "gp-industry-cherry-bomb",
    establishmentId: "est-grotto-pizza",
    title: "Industry Night: Cherry Bombs",
    category: "late_night",
    dealTypes: ["cocktail"],
    price: 5,
    priceText: null,
    restrictions: null,
    schedule: { kind: "recurring", days: [0], start: "22:00", end: "01:00" },
    meta: meta(["src-gp-newark"]),
  }),
  sp({
    id: "gp-value-trio",
    establishmentId: "est-grotto-pizza",
    title: "Value Trio: appetizer + pizza + dessert for two",
    category: "food",
    dealTypes: ["food"],
    price: 29.99,
    priceText: null,
    restrictions: "Dine-in only.",
    schedule: { kind: "recurring", days: [1, 2, 3, 4], start: null, end: null, allDay: true },
    meta: meta(["src-gp-newark"]),
  }),
  sp({
    id: "gp-lunch",
    establishmentId: "est-grotto-pizza",
    title: "Lunch deals",
    category: "food",
    dealTypes: ["food"],
    price: null,
    priceText: null,
    restrictions: "Dine-in only. Items and prices not listed on the location page.",
    schedule: { kind: "recurring", days: [1, 2, 3, 4, 5], start: "11:00", end: "15:00" },
    meta: meta(["src-gp-newark"]),
  }),
  sp({
    id: "gp-3-pints",
    establishmentId: "est-grotto-pizza",
    title: "$3 Pints",
    category: "daily",
    dealTypes: ["beer"],
    price: 3,
    priceText: null,
    restrictions: null,
    schedule: { kind: "recurring", days: [0, 1], start: null, end: null },
    meta: meta(["src-gp-newark"], "confirmed", "Days posted; times not stated."),
  }),
  sp({
    id: "gp-2-tuesday-slaters",
    establishmentId: "est-grotto-pizza",
    title: "$2 Tuesday: Slaters",
    category: "daily",
    dealTypes: ["beer"],
    price: 2,
    priceText: null,
    restrictions: null,
    schedule: { kind: "recurring", days: [2], start: null, end: null },
    meta: meta(["src-gp-newark"], "confirmed", "Times not stated."),
  }),
  sp({
    id: "gp-2-tuesday-slices",
    establishmentId: "est-grotto-pizza",
    title: "$2 Tuesday: cheese slices",
    category: "daily",
    dealTypes: ["food"],
    price: 2,
    priceText: null,
    restrictions: null,
    schedule: { kind: "recurring", days: [2], start: null, end: null },
    meta: meta(["src-gp-newark"], "confirmed", "Times not stated."),
  }),
  sp({
    id: "gp-well-wednesday",
    establishmentId: "est-grotto-pizza",
    title: "Well Wednesday: tall well drinks",
    category: "daily",
    dealTypes: ["spirits"],
    price: 4,
    priceText: null,
    restrictions: null,
    schedule: { kind: "recurring", days: [3], start: null, end: null },
    meta: meta(["src-gp-newark"], "confirmed", "Times not stated."),
  }),
  sp({
    id: "gp-yuengling-thursday",
    establishmentId: "est-grotto-pizza",
    title: "Yuengling pints",
    category: "daily",
    dealTypes: ["beer"],
    price: 4,
    priceText: null,
    restrictions: null,
    schedule: { kind: "recurring", days: [4], start: null, end: null },
    meta: meta(["src-gp-newark"], "confirmed", "Times not stated."),
  }),
  sp({
    id: "gp-big-coors",
    establishmentId: "est-grotto-pizza",
    title: "Big Coors Light big beers",
    category: "daily",
    dealTypes: ["beer"],
    price: 5,
    priceText: null,
    restrictions: null,
    schedule: { kind: "recurring", days: [6, 0], start: null, end: null },
    meta: meta(["src-gp-newark"], "confirmed", "Times not stated."),
  }),
  ...(
    [
      ["gp-big-miller", "Big Miller Lite big beers", 5],
      ["gp-high-life", "Miller High Life", 4],
      ["gp-slaters-daily", "Slaters", 4],
    ] as const
  ).map(([id, title, price]) =>
    sp({
      id,
      establishmentId: "est-grotto-pizza",
      title,
      category: "daily",
      dealTypes: ["beer"],
      price,
      priceText: null,
      restrictions: null,
      schedule: { kind: "recurring", days: [0, 1, 2, 3, 4, 5, 6], start: null, end: null, allDay: true },
      meta: meta(["src-gp-newark"], "confirmed", "Listed as an every-day special."),
    }),
  ),

  // --- Klondike Kate's ---
  ...(
    [
      ["kk-hh-drafts", "Select drafts", "$1 off", ["beer"]],
      ["kk-hh-wine", "House wines", "$5 off", ["wine"]],
      ["kk-hh-titos-jack", "Tito's and Jack's family mixed drinks", "$1 off", ["spirits"]],
      ["kk-hh-western-son", "Western Son mixed drinks", "$2 off", ["spirits"]],
      ["kk-hh-teremana", "Teremana Tequila shots", "$6 off (as written)", ["spirits"]],
    ] as const
  ).map(([id, title, priceText, types]) =>
    sp({
      id,
      establishmentId: "est-klondike-kates",
      happyHourId: "hh-kk",
      title,
      category: "happy_hour",
      dealTypes: [...types],
      price: null,
      priceText,
      restrictions: null,
      schedule: hhSched("hh-kk"),
      meta: meta(["src-kk-hh-post"], "unconfirmed", "From an undated blog post on Kate's own site; current happy hour pricing not posted on the menu."),
    }),
  ),
  ...(
    [
      ["kk-tue-margs", "Margaritas", 5, null, 2],
      ["kk-tue-fruity-margs", "Fruity margaritas", 6, null, 2],
      ["kk-tue-baja", "Tito's Baja Lemonade", 7, null, 2],
      ["kk-wed-crown", "Crown Royal mixed drinks", 7.5, null, 3],
      ["kk-thu-bud-tower", "Bud Light towers", 20, null, 4],
      ["kk-thu-hoop-tower", "Hoop Tea towers", 20, null, 4],
    ] as const
  ).map(([id, title, price, priceText, day]) =>
    sp({
      id,
      establishmentId: "est-klondike-kates",
      title,
      category: "daily",
      dealTypes: id.includes("tower") || id.includes("hoop") ? ["beer"] : ["cocktail"],
      price,
      priceText,
      restrictions: null,
      schedule: { kind: "recurring", days: [day], start: null, end: null },
      meta: meta(["src-kk-menus"], "confirmed", "Listed under \"Late Night Weekly Specials\"; time window not stated."),
    }),
  ),
  sp({
    id: "kk-wed-crushes",
    establishmentId: "est-klondike-kates",
    title: "Crushes",
    category: "daily",
    dealTypes: ["cocktail"],
    price: 6,
    priceText: null,
    restrictions: null,
    schedule: { kind: "recurring", days: [3], start: null, end: null, allDay: true },
    meta: meta(["src-kk-menus"], "confirmed", "Posted as \"all day\" Wednesday."),
  }),
  ...(
    [
      ["kk-late-pounders", "Bud Light Pounders", 3, ["beer"]],
      ["kk-late-blue-hen", "Blue Hen Shots", 3, ["spirits"]],
      ["kk-late-nutrl", "NUTRLs", 4, ["spirits"]],
      ["kk-late-punch", "Kate's Punch", 4, ["cocktail"]],
      ["kk-late-hoop-pints", "Hoop Tea Pints", 3, ["beer"]],
      ["kk-late-white-claw", "White Claws", 3, ["beer"]],
    ] as const
  ).map(([id, title, price, types]) =>
    sp({
      id,
      establishmentId: "est-klondike-kates",
      title,
      description: "10 PM Late Night Shenanigans",
      category: "late_night",
      dealTypes: [...types],
      price,
      priceText: null,
      restrictions: null,
      schedule: { kind: "recurring", days: [4, 5, 6], start: "22:00", end: null },
      meta: meta(["src-kk-menus"], "confirmed", "Starts 10 PM; end not stated, shown as until close."),
    }),
  ),
  sp({
    id: "kk-late-mega-pints",
    establishmentId: "est-klondike-kates",
    title: "Mega Pints",
    description: "10 PM Late Night Shenanigans, Thursday only",
    category: "late_night",
    dealTypes: ["beer"],
    price: 8,
    priceText: null,
    restrictions: null,
    schedule: { kind: "recurring", days: [4], start: "22:00", end: null },
    meta: meta(["src-kk-menus"]),
  }),
  ...(
    [
      ["kk-brunch-mimosa", "Mimosas", 5],
      ["kk-brunch-bloody", "Bloody Marys", 5],
    ] as const
  ).map(([id, title, price]) =>
    sp({
      id,
      establishmentId: "est-klondike-kates",
      title,
      category: "brunch",
      dealTypes: ["cocktail"],
      price,
      priceText: null,
      restrictions: null,
      schedule: { kind: "recurring", days: [6, 0], start: "10:00", end: "14:00" },
      meta: meta(["src-kk-menus", "src-kk-home"]),
    }),
  ),
  sp({
    id: "kk-kids-eat-free",
    establishmentId: "est-klondike-kates",
    title: "Kids Eat Free Wednesday",
    category: "food",
    dealTypes: ["food"],
    price: null,
    priceText: "Free kids' meal",
    restrictions: "Dine-in only.",
    schedule: { kind: "recurring", days: [3], start: "16:00", end: "21:00" },
    meta: meta(["src-kk-specials"]),
  }),

  // --- Taverna ---
  sp({
    id: "tv-bottomless-mimosas",
    establishmentId: "est-taverna",
    title: "Bottomless Mimosas",
    category: "brunch",
    dealTypes: ["cocktail"],
    price: null,
    priceText: "Price not posted",
    restrictions: "With purchase of an entrée.",
    schedule: { kind: "recurring", days: [0], start: "11:00", end: "15:00" },
    meta: meta(["src-tv-fooddrink", "src-tv-location"], "confirmed", "Brunch hours from the location page; price not posted."),
  }),

  // --- Deer Park: specials visible in Toast ordering, schedule unknown ---
  ...(
    [
      ["dp-2-pour", "$2 Pour", 2, ["beer"]],
      ["dp-6-can", "$6 Can", 6, ["beer"]],
      ["dp-crab-dip", "Crab Dip & Pretzel Bites", 6, ["food"]],
      ["dp-sausage-kraut", "Sausage Kraut Sandwich", 8, ["food"]],
    ] as const
  ).map(([id, title, price, types]) =>
    sp({
      id,
      establishmentId: "est-deer-park",
      title: `Food n Brew: ${title}`,
      category: "daily",
      dealTypes: [...types],
      price,
      priceText: null,
      restrictions: null,
      schedule: { kind: "unscheduled" },
      meta: meta(["src-dp-toast"], "unconfirmed", "Shown in a \"Food n Brew\" group on Toast online ordering with no days or times. Some items were marked out of stock."),
    }),
  ),
];

// ---------------------------------------------------------------------------
// Events (recurring and dated)
// ---------------------------------------------------------------------------
const ev = (e: Omit<StoolEvent, "coverCharge" | "coverText" | "ageRestriction" | "imageUrl" | "performer" | "description"> & Partial<StoolEvent>): StoolEvent => ({
  performer: null,
  description: null,
  coverCharge: null,
  coverText: null,
  ageRestriction: null,
  imageUrl: null,
  ...e,
});

export const events: StoolEvent[] = [
  ev({
    id: "ev-kk-quizzo",
    establishmentId: "est-klondike-kates",
    title: "Quizzo",
    kind: "trivia",
    schedule: { kind: "recurring", days: [1], start: "21:00", end: "23:00" },
    meta: meta(["src-kk-menus", "src-kk-music"]),
  }),
  ev({
    id: "ev-kk-karaoke",
    establishmentId: "est-klondike-kates",
    title: "Karaoke Tuesdays",
    kind: "karaoke",
    schedule: { kind: "recurring", days: [2], start: "21:00", end: null },
    meta: meta(["src-kk-menus", "src-kk-home"]),
  }),
  ev({
    id: "ev-kk-drag-bingo",
    establishmentId: "est-klondike-kates",
    title: "Drag Bingo",
    kind: "bingo",
    schedule: { kind: "recurring", days: [3], start: "22:00", end: "00:00", weeksOfMonth: [2, 4] },
    meta: meta(["src-kk-menus"]),
  }),
  ev({
    id: "ev-kk-weekend-djs",
    establishmentId: "est-klondike-kates",
    title: "Weekend DJs",
    kind: "dj",
    performer: "Resident DJs: DJ Jimmy T, DJ Niknax, DJ Kardiair, DJ Lando, DJ Willoughby",
    description: "Live bands or DJs on weekends; check Kate's events calendar for who's on.",
    schedule: { kind: "recurring", days: [5, 6], start: null, end: null },
    meta: meta(["src-kk-music", "src-kk-home"], "unconfirmed", "Nights and start times are not posted."),
  }),
  ev({
    id: "ev-grain-bingo",
    establishmentId: "est-grain",
    title: "Classic Bingo",
    kind: "bingo",
    schedule: { kind: "recurring", days: [1], start: "18:00", end: null },
    meta: meta(["src-gr-newark"]),
  }),
  ev({
    id: "ev-grain-trivia",
    establishmentId: "est-grain",
    title: "Trivia Tuesdays",
    kind: "trivia",
    schedule: { kind: "recurring", days: [2], start: "18:00", end: null },
    meta: meta(["src-gr-newark"]),
  }),
  ev({
    id: "ev-grain-live-music",
    establishmentId: "est-grain",
    title: "Live Music Saturdays",
    kind: "live_band",
    description: "Local and national acoustic artists (per Visit Delaware).",
    schedule: { kind: "recurring", days: [6], start: "19:00", end: null },
    meta: meta(["src-gr-newark", "src-gr-visitde"]),
  }),
  ev({
    id: "ev-rw-acoustic",
    establishmentId: "est-rockwells",
    title: "Acoustic music in the bar",
    kind: "acoustic",
    schedule: { kind: "recurring", days: [5, 6], start: null, end: null },
    meta: meta(["src-rw-newarkpost", "src-rw-music"], "unconfirmed", "Reported by the Newark Post at opening (Sept 2026). Rockwell's Music page listed no events on 2026-12-07; times not posted."),
  }),
  ev({
    id: "ev-fb-country",
    establishmentId: "est-founding-brothers",
    title: "Live country music",
    kind: "live_band",
    schedule: { kind: "recurring", days: [5, 6], start: null, end: null },
    meta: meta(["src-fb-newarkpost"], "unconfirmed", "Reported at opening in August 2025 as \"weekends\"; no current schedule found."),
  }),
  ev({
    id: "ev-cg-nye-2026",
    establishmentId: "est-caffe-gelato",
    title: "New Year's Eve Celebration",
    kind: "special",
    schedule: { kind: "one_time", date: "2026-12-31", start: null, end: null },
    meta: meta(["src-cg-events"], "confirmed", "Time and price not listed."),
  }),
  ev({
    id: "ev-cg-pappy-2027",
    establishmentId: "est-caffe-gelato",
    title: "Pappy Van Winkle Bourbon Dinner",
    kind: "special",
    schedule: { kind: "one_time", date: "2027-01-15", start: null, end: null },
    meta: meta(["src-cg-events"], "confirmed", "Time and price not listed."),
  }),
  ev({
    id: "ev-cg-bouchaine-2027",
    establishmentId: "est-caffe-gelato",
    title: "Bouchaine Wine Dinner",
    kind: "special",
    schedule: { kind: "one_time", date: "2027-02-07", start: null, end: null },
    meta: meta(["src-cg-events"], "confirmed", "Time and price not listed."),
  }),
];

// ---------------------------------------------------------------------------
// Research log (candidates not listed)
// ---------------------------------------------------------------------------
export const researchLog: TownDataset["researchLog"] = [
  ...establishments.map((e) => ({
    name: e.name,
    address: e.address,
    decision: "listed" as const,
    reason: "Active, serves alcohol, on Main Street.",
    sourceIds: e.sourceIds.filter((s) => s !== "src-census-geocoder"),
    checkedAt: CHECKED,
  })),
  { name: "Iron Hill Brewery & Restaurant", address: "147 E Main St", decision: "excluded_closed", reason: "Closed September 2025; space is now Rockwell's on Main.", sourceIds: ["src-np-2026-preview", "src-rw-inquirer"], checkedAt: CHECKED },
  { name: "322 BBQ, Hill Donut Co. & Pancake House", address: "115 E Main St", decision: "excluded_closed", reason: "OpenTable marks it permanently closed.", sourceIds: ["src-322-opentable"], checkedAt: CHECKED },
  { name: "Catherine Rooney's / Hamilton's on Main", address: "102 E Main St", decision: "excluded_closed", reason: "Hamilton's (which replaced Catherine Rooney's) is listed among Main Street departures in Aug 2024. Current tenant not confirmed.", sourceIds: ["src-delawarelive-hamiltons", "src-np-coming-soon-2024"], checkedAt: CHECKED },
  { name: "Stone Balloon Ale House", address: "115 E Main St", decision: "excluded_closed", reason: "Listed among recent Main Street departures in Aug 2024.", sourceIds: ["src-np-coming-soon-2024"], checkedAt: CHECKED },
  { name: "The Green Mansion", address: "94 E Main St", decision: "pending_verification", reason: "Restaurantji lists it as a bar; MapQuest describes an event venue. No hours or website found.", sourceIds: ["src-restaurantji-bars", "src-green-mansion-mq"], checkedAt: CHECKED },
  { name: "Bab's Hot Chicken", address: "174 E Main St", decision: "excluded_no_alcohol_confirmed", reason: "Opened Aug 2024. Coverage does not confirm alcohol service at the Newark location.", sourceIds: ["src-babs-chesco"], checkedAt: CHECKED },
  { name: "The Greene Turtle", address: "211 S Main St", decision: "out_of_coverage", reason: "Sports bar on South Main Street, outside the launch coverage area (East/West Main). Candidate for phase 2.", sourceIds: ["src-greene-turtle-ot"], checkedAt: CHECKED },
];

// ---------------------------------------------------------------------------
export const newarkDataset: TownDataset = {
  town: {
    id: "town-newark-de",
    slug: "newark-de",
    name: "Newark",
    state: "DE",
    timezone: "America/New_York",
    universityId: "college-udel",
    center: { lat: 39.6835, lng: -75.7495 },
    bounds: [
      [39.679, -75.762],
      [39.688, -75.738],
    ],
    coverageArea: "East & West Main Street",
    status: "live",
    tagline: "Main Street, sorted.",
  },
  college: { id: "college-udel", slug: "university-of-delaware", name: "University of Delaware", shortName: "UD" },
  establishments,
  happyHours,
  specials,
  events,
  sources,
  researchLog,
};
