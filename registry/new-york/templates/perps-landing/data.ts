/**
 * All template content lives here. Every name, number and quote is fake.
 * Sections read from these exports only, so this is the one file to edit
 * when the copy changes.
 */

export const brand = {
  name: "Halyard",
  tagline: "Trade perps. Earn the other side.",
};

export interface NavLink {
  label: string;
  href: string;
}

export const navLinks: NavLink[] = [
  { label: "Trade", href: "#" },
  { label: "Earn", href: "#vaults" },
  { label: "Fees", href: "#fees" },
  { label: "FAQ", href: "#faq" },
];

export interface NavMenuLink {
  title: string;
  description: string;
  href: string;
  icon: string;
}

export interface NavMenuColumn {
  label: string;
  links: NavMenuLink[];
}

export interface NavMenuFeature {
  tag: string;
  title: string;
  line: string;
  href: string;
}

export interface NavMenu {
  label: string;
  columns: NavMenuColumn[];
  feature: NavMenuFeature;
}

export const navMenus: NavMenu[] = [
  {
    label: "Trade",
    columns: [
      {
        label: "Markets",
        links: [
          {
            title: "Perpetuals",
            description: "50x on 12 markets.",
            href: "#features",
            icon: "chart",
          },
          {
            title: "Order types",
            description: "Market, limit, stop and TWAP.",
            href: "#features",
            icon: "list",
          },
        ],
      },
      {
        label: "Tools",
        links: [
          {
            title: "Fee tiers",
            description: "Retail, pro and market maker.",
            href: "#fees",
            icon: "tag",
          },
          {
            title: "How it works",
            description: "Collateral, matching, risk, yield.",
            href: "#how-it-works",
            icon: "flow",
          },
        ],
      },
    ],
    feature: {
      tag: "Fees",
      title: "Fees fall with volume",
      line: "Three tiers, updated daily.",
      href: "#fees",
    },
  },
  {
    label: "Earn",
    columns: [
      {
        label: "Vaults",
        links: [
          {
            title: "Liquidity Vault",
            description: "Quotes both sides of the book.",
            href: "#vaults",
            icon: "droplet",
          },
          {
            title: "Basis Vault",
            description: "Long spot, short perp.",
            href: "#vaults",
            icon: "scale",
          },
          {
            title: "Insurance Vault",
            description: "Backstops liquidations.",
            href: "#vaults",
            icon: "shield",
          },
        ],
      },
      {
        label: "Data",
        links: [
          {
            title: "Metrics",
            description: "Volume, TVL and uptime.",
            href: "#metrics",
            icon: "bar",
          },
          {
            title: "Traders",
            description: "Who clears size here.",
            href: "#traders",
            icon: "users",
          },
        ],
      },
    ],
    feature: {
      tag: "Yield layer",
      title: "Be the other side",
      line: "Four vaults, one published strategy each.",
      href: "#vaults",
    },
  },
  {
    label: "Resources",
    columns: [
      {
        label: "Read",
        links: [
          {
            title: "Docs",
            description: "Guides and API reference.",
            href: "#",
            icon: "book",
          },
          {
            title: "Blog",
            description: "Notes from the build.",
            href: "#",
            icon: "pen",
          },
        ],
      },
      {
        label: "Help",
        links: [
          {
            title: "FAQ",
            description: "Answers to common questions.",
            href: "#faq",
            icon: "question",
          },
          {
            title: "Status",
            description: "Uptime and incidents.",
            href: "#",
            icon: "pulse",
          },
        ],
      },
    ],
    feature: {
      tag: "Overview",
      title: "Every section, one page",
      line: "Jump to the start.",
      href: "#top",
    },
  },
];

// Point these at your app.
export const hero = {
  eyebrow: "Halyard · Perps + yield layer",
  title: "Trade perps.\nEarn the other side.",
  lead: "Halyard routes every perpetual through an on-chain book, then hands the other side of the trade to a vault instead of a hidden desk. Funding settles hourly, and depositors collect it.",
  // Placeholder: point this at your app. A bare "#" re-renders the page
  // mid-animation in Next.js, so even the placeholder targets an anchor.
  primary: { label: "Launch app", href: "#top" },
  secondary: { label: "Explore vaults", href: "#vaults" },
};

export interface HeroStat {
  label: string;
  value: string;
}

export const heroStats: HeroStat[] = [
  { label: "24h volume", value: "$1.42B" },
  { label: "Open interest", value: "$684.2M" },
  { label: "Markets", value: "12" },
  { label: "Median fill", value: "38ms" },
];

export interface Market {
  symbol: string;
  name: string;
  markPrice: number;
  /** Percent change over the last 24 hours. */
  change24h: number;
  /** Percent funding paid per hour; negative means shorts pay longs. */
  funding1h: number;
  /** Open interest in USD. */
}

export const markets: Market[] = [
  {
    symbol: "BTC",
    name: "Bitcoin",
    markPrice: 97412.5,
    change24h: 2.14,
    funding1h: 0.0012,
  },
  {
    symbol: "ETH",
    name: "Ethereum",
    markPrice: 3486.2,
    change24h: -0.86,
    funding1h: 0.0008,
  },
  {
    symbol: "SOL",
    name: "Solana",
    markPrice: 214.68,
    change24h: 4.02,
    funding1h: 0.0034,
  },
  {
    symbol: "ARB",
    name: "Arbitrum",
    markPrice: 0.7421,
    change24h: -1.35,
    funding1h: -0.0011,
  },
  {
    symbol: "OP",
    name: "Optimism",
    markPrice: 1.864,
    change24h: 0.47,
    funding1h: 0.0004,
  },
  {
    symbol: "AVAX",
    name: "Avalanche",
    markPrice: 38.42,
    change24h: 1.28,
    funding1h: 0.0019,
  },
  {
    symbol: "LINK",
    name: "Chainlink",
    markPrice: 22.915,
    change24h: -0.62,
    funding1h: -0.0006,
  },
  {
    symbol: "DOGE",
    name: "Dogecoin",
    markPrice: 0.1842,
    change24h: 3.11,
    funding1h: 0.0042,
  },
  {
    symbol: "SUI",
    name: "Sui",
    markPrice: 3.482,
    change24h: -2.04,
    funding1h: -0.0027,
  },
  {
    symbol: "TIA",
    name: "Celestia",
    markPrice: 6.128,
    change24h: 0.93,
    funding1h: 0.0007,
  },
  {
    symbol: "WIF",
    name: "dogwifhat",
    markPrice: 2.714,
    change24h: -3.48,
    funding1h: -0.0041,
  },
  {
    symbol: "ATOM",
    name: "Cosmos",
    markPrice: 8.742,
    change24h: 0.31,
    funding1h: 0.0002,
  },
];

/** One ticker price with sensible precision for its magnitude. */
export function formatPrice(value: number): string {
  const digits = value >= 1000 ? 1 : value >= 100 ? 2 : value >= 1 ? 3 : 4;
  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export interface Layer {
  index: string;
  title: string;
  body: string;
  chips: string[];
}

export const layers: Layer[] = [
  {
    index: "01",
    title: "Collateral",
    body: "One cross-margin USDC balance backs every position, so a hedge on one market can carry a losing leg on another. Withdrawals settle as soon as the account is above its maintenance line.",
    chips: ["Cross-margin USDC", "Instant withdrawals", "Unified PnL"],
  },
  {
    index: "02",
    title: "Matching",
    body: "Orders meet in an on-chain book with off-chain speed. Fills are batched once per block and every match leaves a receipt that anyone can replay.",
    chips: ["On-chain order book", "Sub-second fills", "Replayable matches"],
  },
  {
    index: "03",
    title: "Risk",
    body: "The liquidation engine closes only the part of a position that has to go, then the insurance fund absorbs what is left. Bad debt is never socialised across the book.",
    chips: ["Partial liquidations", "Insurance fund", "Circuit breakers"],
  },
  {
    index: "04",
    title: "Yield layer",
    body: "Vaults stand on the other side of trader flow and collect the fees and funding that come with it. Depositors earn what traders pay, with the strategy printed on the vault.",
    chips: ["Fee share", "Funding capture", "No hidden desk"],
  },
];

export interface Feature {
  title: string;
  body: string;
  meta: string;
}

export const features: Feature[] = [
  {
    title: "Up to 50x leverage",
    body: "Scale a position without moving more collateral than the trade needs. Margin requirements are published per market and update with volatility.",
    meta: "Per market, per side",
  },
  {
    title: "Hourly funding",
    body: "Funding is sampled and settled every hour instead of every eight, so carry costs stay small and predictable for both sides.",
    meta: "Paid or received hourly",
  },
  {
    title: "Cross & isolated margin",
    body: "Run one shared balance across the book or ring-fence a single position. Switch per position without closing anything.",
    meta: "Chosen per position",
  },
  {
    title: "One-click trading",
    body: "Session keys sign orders for a set window and spend limit. No wallet prompt between you and the price you clicked.",
    meta: "Scoped session keys",
  },
  {
    title: "Partial liquidations",
    body: "A position that drifts under maintenance is trimmed in slices rather than closed at once, keeping the rest of the trade alive.",
    meta: "Down to 1% of size",
  },
  {
    title: "Multi-collateral",
    body: "Post USDC, USDT or wrapped ETH and let the risk engine price each asset with its own haircut. One account, several assets.",
    meta: "USDC · USDT · wETH",
  },
];

export const statement =
  "Every exchange has a counterparty. Most keep it in a back room and call it liquidity. Halyard writes that side down: a named vault, a published strategy, and a fee split you can read onchain before you deposit a dollar.";

export interface Metric {
  label: string;
  value: string;
  detail: string;
}

export const metrics: Metric[] = [
  { label: "Volume in September", value: "$2.1B", detail: "Monthly volume" },
  {
    label: "Uptime, trailing 12 months",
    value: "99.98%",
    detail: "Two scheduled windows",
  },
  { label: "Median fill, p50", value: "38 ms", detail: "Order to fill" },
];

export interface VolumePoint {
  month: string;
  /** Monthly volume in billions of USD. */
  volume: number;
}

export const monthlyVolume: VolumePoint[] = [
  { month: "Oct", volume: 0.82 },
  { month: "Nov", volume: 0.91 },
  { month: "Dec", volume: 0.88 },
  { month: "Jan", volume: 1.02 },
  { month: "Feb", volume: 1.11 },
  { month: "Mar", volume: 1.24 },
  { month: "Apr", volume: 1.36 },
  { month: "May", volume: 1.31 },
  { month: "Jun", volume: 1.52 },
  { month: "Jul", volume: 1.68 },
  { month: "Aug", volume: 1.84 },
  { month: "Sep", volume: 2.1 },
];

export interface Vault {
  name: string;
  apy: string;
  tvl: string;
  risk: "Low" | "Medium" | "High";
  lockup: string;
  strategy: string;
}

export const vaults: Vault[] = [
  {
    name: "Liquidity Vault",
    apy: "14.2%",
    tvl: "$284.6M",
    risk: "Medium",
    lockup: "None",
    strategy:
      "Quotes both sides of the perp book and earns the spread on taker flow.",
  },
  {
    name: "Basis Vault",
    apy: "9.8%",
    tvl: "$186.1M",
    risk: "Low",
    lockup: "7 days",
    strategy:
      "Long spot, short perp, harvest the funding rate with no net exposure.",
  },
  {
    name: "Insurance Vault",
    apy: "6.4%",
    tvl: "$98.7M",
    risk: "Low",
    lockup: "None",
    strategy:
      "Backstops liquidations and takes a cut of every liquidation fee.",
  },
  {
    name: "Points Vault",
    apy: "17.6%",
    tvl: "$43.0M",
    risk: "High",
    lockup: "30 days",
    strategy:
      "Absorbs directional inventory from the book and converts fees into season points.",
  },
];

export const traderQuote = {
  quote:
    "I moved a book that used to take three desks to clear. The vaults took the other side and the fills were boring, which is the highest praise I have for an exchange.",
  name: "Rae Okafor",
  role: "Head of derivatives",
  firm: "Meridian Trading",
};

export interface TraderResult {
  label: string;
  value: string;
  detail: string;
}

export const traderResults: TraderResult[] = [
  {
    label: "Funding collected",
    value: "$1.24M",
    detail: "Last quarter, net across four vaults",
  },
  {
    label: "Liquidation shortfall",
    value: "$0",
    detail: "Eighteen months without bad debt",
  },
  {
    label: "Slippage at $1M",
    value: "2.1 bps",
    detail: "Median across BTC and ETH",
  },
];

export interface FeeTier {
  name: string;
  maker: string;
  taker: string;
  threshold: string;
  perks: string[];
}

export const feeTiers: FeeTier[] = [
  {
    name: "Retail",
    maker: "0.020%",
    taker: "0.055%",
    threshold: "Under $5M / 30d",
    perks: ["Hourly funding", "Cross margin", "Session keys"],
  },
  {
    name: "Pro",
    maker: "0.012%",
    taker: "0.035%",
    threshold: "$5M – $50M / 30d",
    perks: ["Priority matching", "Isolated margin", "Lower funding cap"],
  },
  {
    name: "Market maker",
    maker: "0.000%",
    taker: "0.018%",
    threshold: "Above $50M / 30d",
    perks: ["Maker rebates", "Direct market access", "Custom risk limits"],
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const faq: FaqItem[] = [
  {
    question: "Who is on the other side of my trade?",
    answer:
      "A vault with a published strategy, or another trader on the book. Every fill names its counterparty on the receipt, so you can check after the fact.",
  },
  {
    question: "What happens when a position is liquidated?",
    answer:
      "The engine trims the position in slices until the account is healthy again. If the market gaps through, the insurance fund covers the gap so other traders are not charged.",
  },
  {
    question: "How do the vaults earn yield?",
    answer:
      "They collect trading fees and funding from the flow they take the other side of. Each vault page lists its strategy, current utilisation and realised yield.",
  },
  {
    question: "Can I withdraw at any time?",
    answer:
      "Trading collateral can be withdrawn whenever the account is above maintenance. Vault deposits follow the lockup printed on the vault; most have none.",
  },
  {
    question: "Is Halyard audited?",
    answer:
      "The matching, risk and vault contracts have been reviewed by two independent firms, and the reports are linked from the app footer.",
  },
];

export interface FooterColumn {
  title: string;
  links: NavLink[];
}

export const footerColumns: FooterColumn[] = [
  {
    title: "Product",
    links: [
      { label: "Trade", href: "#" },
      { label: "Vaults", href: "#vaults" },
      { label: "Fees", href: "#fees" },
      { label: "How it works", href: "#how-it-works" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Docs", href: "#" },
      { label: "API", href: "#" },
      { label: "Status", href: "#" },
      { label: "Changelog", href: "#" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "#" },
      { label: "Careers", href: "#" },
      { label: "Brand", href: "#" },
      { label: "Contact", href: "#" },
    ],
  },
];

export const socials: NavLink[] = [
  { label: "X", href: "#" },
  { label: "Discord", href: "#" },
  { label: "GitHub", href: "#" },
];

export const chains = ["Ethereum", "Arbitrum", "Base", "Solana"];
