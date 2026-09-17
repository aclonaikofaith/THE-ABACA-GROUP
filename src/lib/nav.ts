export type NavItem = {
  href: string;
  label: string;
  /** Build phase that delivers this page — drives the "not built yet" notes. */
  phase: number;
  adminOnly?: boolean;
};

export type NavSection = {
  label: string;
  items: NavItem[];
};

export const NAV: NavSection[] = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Management", phase: 4 },
      { href: "/operations", label: "Operations", phase: 4 },
    ],
  },
  {
    label: "Analyse",
    items: [
      { href: "/explorer", label: "Sales Explorer", phase: 3 },
      { href: "/menu-engineering", label: "Menu Engineering", phase: 6 },
      { href: "/cogs", label: "COGS & Margin", phase: 6 },
      { href: "/ingredients", label: "Ingredient Consumption", phase: 7 },
    ],
  },
  {
    label: "Plan",
    items: [
      { href: "/events", label: "Events Calendar", phase: 5 },
      { href: "/event-compare", label: "Event Compare", phase: 5 },
    ],
  },
  {
    label: "Manage",
    items: [
      { href: "/uploads", label: "Uploads", phase: 2, adminOnly: true },
      { href: "/master-data/brands", label: "Master Data", phase: 1, adminOnly: true },
      { href: "/users", label: "Users", phase: 1, adminOnly: true },
    ],
  },
];

export const MASTER_DATA_TABS: NavItem[] = [
  { href: "/master-data/brands", label: "Brands", phase: 1 },
  { href: "/master-data/stores", label: "Stores", phase: 1 },
  { href: "/master-data/categories", label: "Categories", phase: 1 },
  { href: "/master-data/items", label: "Items", phase: 1 },
  { href: "/master-data/dayparts", label: "Dayparts", phase: 1 },
  { href: "/master-data/item-mapping", label: "Item Mapping", phase: 2 },
  { href: "/master-data/costing", label: "Costing", phase: 6 },
  { href: "/master-data/ingredients", label: "Ingredients", phase: 7 },
  { href: "/master-data/recipes", label: "Recipes", phase: 7 },
];
