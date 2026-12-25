import type { ArticleSlug } from "@/lib/blog";

type Calculator = {
  inputs: [string, number][];
  formula: string;
  result: (values: number[]) => string;
};
const format = (x: number) =>
  x.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const calculators: Partial<Record<ArticleSlug, Calculator>> = {
  "how-to-calculate-free-cash-flow": {
    inputs: [
      ["Operating cash flow ($M)", 145097],
      ["Capex ($M)", 9041],
    ],
    formula: "Free cash flow = operating cash flow − capital spending",
    result: ([cash, capex]) =>
      capex < 0
        ? "Enter spending as a positive amount."
        : "Free cash flow · " + format(cash - capex) + " million USD",
  },
  "what-is-a-good-pe-ratio": {
    inputs: [
      ["Share price ($)", 60],
      ["Annual EPS ($)", 4],
    ],
    formula: "P/E = share price ÷ annual earnings per share",
    result: ([price, eps]) =>
      price < 0
        ? "Enter a nonnegative price."
        : eps <= 0
          ? "P/E is not meaningful with zero or negative earnings."
          : "P/E · " + format(price / eps) + "×",
  },
  "how-to-calculate-cagr": {
    inputs: [
      ["Starting value", 80],
      ["Ending value", 125],
      ["Elapsed years", 3],
    ],
    formula: "CAGR = (ending value ÷ starting value)^(1 ÷ years) − 1",
    result: ([start, end, years]) =>
      start <= 0 || end < 0 || years <= 0
        ? "Use a positive start and duration and a nonnegative end."
        : "CAGR · " + format(100 * ((end / start) ** (1 / years) - 1)) + "%",
  },
  "gross-margin-vs-operating-margin": {
    inputs: [
      ["Revenue ($)", 100],
      ["Cost of sales ($)", 60],
      ["Other operating costs ($)", 25],
    ],
    formula:
      "Gross profit = sales − cost of sales. Subtract other operating costs for operating income.",
    result: ([sales, cost, other]) =>
      sales <= 0 || cost < 0 || other < 0
        ? "Use positive sales and nonnegative costs."
        : "Gross margin · " +
          format((100 * (sales - cost)) / sales) +
          "%  /  Operating margin · " +
          format((100 * (sales - cost - other)) / sales) +
          "%",
  },
};
