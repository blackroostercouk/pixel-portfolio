export type PortfolioWork = {
  id: string;
  title: string;
  /** Shown under the title, and as a filter tab. */
  category: string;
  image: string;
  url: string;
  description: string;
  /** Longer text about the store, shown under "About". */
  about?: string;
  // Credits; empty ones are not shown.
  theme?: string;
  design?: string;
  agency?: string;
  development?: string;
};

export const PORTFOLIO_CREDITS = [
  { key: "theme", label: "Theme", placeholder: "Custom theme" },
  { key: "design", label: "Design", placeholder: "Designer name" },
  { key: "agency", label: "Agency", placeholder: "Agency name" },
  { key: "development", label: "Development", placeholder: "Developer name" },
] as const;
