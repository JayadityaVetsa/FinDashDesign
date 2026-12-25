export const posts = [
  {
    slug: "how-to-calculate-free-cash-flow",
    topic: "Cash flow",
    title: "How to calculate free cash flow from a cash flow statement",
    description:
      "Find operating cash flow and capital spending in Apple’s 10-K, check the signs and see why cash flow can rise faster than profit.",
  },
  {
    slug: "what-is-a-good-pe-ratio",
    topic: "Valuation",
    title: "What is a good P/E ratio?",
    description:
      "A low P/E can disappear when you remove one unusual gain. Compare trailing and forward earnings before you compare two stocks.",
  },
  {
    slug: "how-to-calculate-cagr",
    topic: "Growth",
    title: "How to calculate CAGR and count the years correctly",
    description:
      "Turn a starting value and ending value into an annual growth rate. See why four annual reports give you three growth periods.",
  },
  {
    slug: "gross-margin-vs-operating-margin",
    topic: "Profitability",
    title: "Gross margin vs. operating margin",
    description:
      "Follow $100 of sales through a business and work out why gross margin can improve while operating margin falls.",
  },
  {
    slug: "how-to-read-a-10-k",
    topic: "Stock research",
    title: "How to read a 10-K in 20 minutes",
    description:
      "A first pass through four sections of an annual report. Leave with a business driver, a number to verify and a risk to track.",
  },
] as const;
export type ArticleSlug = (typeof posts)[number]["slug"];
export const published = "2026-12-25";
