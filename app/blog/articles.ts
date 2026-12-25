import type { ArticleSlug } from "@/lib/blog";

const statements = [
  "SEC · Beginners’ guide to financial statements",
  "https://www.sec.gov/about/reports-publications/beginners-guide-financial-statements",
];
const apple = [
  "Apple · FY2026 Form 10-K, Item 8",
  "https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm",
];
export const articles: Record<
  ArticleSlug,
  {
    answer: string;
    sections: [string, ...string[]][];
    sources: string[][];
    further?: [string, string];
  }
> = {
  "how-to-calculate-free-cash-flow": {
    answer:
      "A common measure of free cash flow is cash from operating activities minus cash spent on property, plant and equipment. Use both numbers from the same period and subtract the spending just once.",
    sections: [
      [
        "Where to find the two numbers",
        "Open the consolidated statement of cash flows. Start with the subtotal at the end of operating activities. It already reflects changes in items like inventory and unpaid customer invoices. Starting with net income instead would skip those adjustments.",
        "Next, go to investing activities. Look for purchases of property, plant and equipment, often called capital expenditures or capex. The full investing subtotal can also include acquisitions and securities trades. Subtracting that subtotal answers a different question.",
      ],
      [
        "A worked example from Apple’s 2026 annual report",
        "Apple reported $145,097 million of operating cash flow and showed purchases of property, plant and equipment as ($9,041 million). Parentheses indicate a cash outflow. Enter the spending as a positive amount in the calculator below.",
        "Subtract $9,041 million from $145,097 million to get $136,056 million. If your spreadsheet stores the outflow as a negative number, add the signed cell instead. A result of $154,138 million means you reversed the outflow.",
      ],
      [
        "What drove the change from last year?",
        "Using the same definition, FY2025 produced $111,482 million minus $12,715 million, or $98,767 million. Free cash flow increased by $37,289 million. Operations contributed $33,615 million of that increase. Lower equipment spending supplied the other $3,674 million.",
        "The split matters when projecting another year. A company can delay a purchase only so long. Check several years of capital spending, then read the discussion of future commitments before carrying the decline forward.",
      ],
      [
        "How much is available to shareholders?",
        "This calculation says little about upcoming debt repayments. It also treats every equipment purchase the same, whether it replaces worn machinery or adds capacity. Read the issuer’s reconciliation before comparing its own free cash flow figure with yours. Companies can define this measure differently.",
      ],
    ],
    sources: [
      apple,
      [
        "SEC · Non-GAAP financial measures, question 102.07",
        "https://www.sec.gov/rules-regulations/staff-guidance/corporation-finance-interpretations/non-gaap-financial-measures",
      ],
      statements,
    ],
    further: ["/stocks/aapl", "Explore Apple’s three-year sales history"],
  },
  "what-is-a-good-pe-ratio": {
    answer:
      "There is no universal cutoff for a good price-to-earnings ratio. Divide the price of one share by annual earnings per share, then ask how repeatable those earnings are and what comparable businesses earn.",
    sections: [
      [
        "What does 15 times earnings mean?",
        "Suppose a share trades for $60 and the company earned $4 per diluted share over the last 12 months. Its trailing P/E is 15. Buyers are paying $15 for each $1 of annual earnings. That figure alone tells you neither how much cash shareholders receive nor when they recover their money.",
      ],
      [
        "When a cheaper stock becomes the expensive one",
        "Imagine that $1 of the $4 came from a one-time gain on a property sale, measured after tax per share. Excluding that gain leaves $3. At the same $60 price, the multiple rises to 20.",
        "A competitor trading at 18 times recurring earnings originally looked more expensive. Now it looks cheaper on this single measure. Before accepting the adjustment, check the gain in the notes and ask whether selling property is actually part of the business.",
      ],
      [
        "Trailing vs. forward P/E",
        "A forward multiple uses estimated earnings. If next year’s estimate is $5 per share, the same $60 price gives 12 times forward earnings. A cut to $3.75 pushes that figure to 16 even if the stock price stays flat.",
        "Use one price date, the same earnings horizon and consistent accounting definitions across companies. Label management estimates separately from reported numbers.",
      ],
      [
        "Three checks before drawing a conclusion",
        "Compare peers with similar growth, leverage and business cycles. Look at what happened to earnings during a weak year. Then check whether share repurchases explain the growth in earnings per share.",
        "At zero earnings the ratio is undefined. Negative earnings make the usual cheap-to-expensive ranking misleading. In either case, go back to operating losses, cash use and funding needs.",
      ],
    ],
    sources: [
      [
        "Investor.gov · Price-earnings ratio",
        "https://www.investor.gov/introduction-investing/investing-basics/glossary/price-earnings-pe-ratio",
      ],
      [
        "Investor.gov · Earnings per share",
        "https://www.investor.gov/introduction-investing/investing-basics/glossary/earnings-share",
      ],
    ],
  },
  "how-to-calculate-cagr": {
    answer:
      "Compound annual growth rate (CAGR) is the steady annual rate that connects a starting value to an ending value. Divide the end by the start, raise the result to the power of one divided by elapsed years, then subtract one.",
    sections: [
      [
        "Count the gaps between observations",
        "Suppose annual sales were $80 million in 2022, $100 million in 2023, $90 million in 2024 and $125 million in 2025. Four annual observations span three years. Count the gaps from 2022 to 2023, 2023 to 2024 and 2024 to 2025.",
        "In a spreadsheet, enter =(125/80)^(1/3)-1 and format the cell as a percentage. The result is about 16.04%. Using four years instead gives about 11.80%, an error of more than four percentage points.",
      ],
      [
        "Check your answer by running it forward",
        "Multiply $80 million by 1.1604 three times. You should land close to $125 million. Small differences come from rounding. Keep the full rate in your spreadsheet and round only the result you display.",
      ],
      [
        "Why averaging growth rates gives a different answer",
        "A business that grows from $100 to $150 and then falls back to $100 records a 50% gain followed by a 33.33% decline. The arithmetic average is positive, but the business finished where it started. Its two-year CAGR is zero.",
        "CAGR also hides the path. Two firms with identical endpoints can have very different years in between. Show the annual values alongside the compound rate.",
      ],
      [
        "When to use another measure",
        "If sales started at zero, division by the starting value fails. If profit swung from negative to positive, show the dollar change and the margin in each year. For an account with deposits or withdrawals, ending balance growth mixes contributions with investment results.",
      ],
    ],
    sources: [
      [
        "Investor.gov · Compound interest calculator",
        "https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator",
      ],
    ],
    further: [
      "/revenue-growth-calculator",
      "Project a growth rate over five years",
    ],
  },
  "gross-margin-vs-operating-margin": {
    answer:
      "Gross margin is gross profit divided by revenue. Operating margin is operating income divided by revenue. The gap shows how much of each sales dollar goes to operating costs below gross profit.",
    sections: [
      [
        "Follow $100 of sales",
        "An imaginary manufacturer sells $100 of goods. Materials and direct production costs are $60. That leaves $40 of gross profit, or a 40% gross margin. Sales, administration and research cost another $25, leaving $15 of operating income and a 15% operating margin.",
        "Use the classifications in the company’s income statement. An expense already included in cost of sales must stay out of your second subtraction.",
      ],
      [
        "How a better gross margin can hide a decline",
        "Next year sales reach $120. Production costs are $66, so gross profit is $54 and gross margin rises to 45%. But the company spends $42 on other operating expenses. Operating income slips to $12, or 10% of sales.",
        "Gross profit increased by $14 while other operating expenses increased by $17. That $3 difference explains the entire drop in operating income. Now look for the expense line that grew most.",
      ],
      [
        "Percentage points vs. percent",
        "A move from 15% to 10% is a decline of five percentage points. Relative to the original margin, it is a one-third decline. Use percentage points to describe the gap between two margins and label the unit clearly.",
      ],
      [
        "A useful question for management",
        "If the new costs came from hiring a sales team, how much additional revenue would cover them? At a 45% gross margin, an additional $3 of gross profit requires about $6.67 of sales, assuming other expenses stay fixed. That restores the prior dollar profit, though the margin would still be lower.",
      ],
    ],
    sources: [statements],
  },
  "how-to-read-a-10-k": {
    answer:
      "For a first read of a US company’s Form 10-K, start with the business in Item 1, test management’s explanation in Item 7 against the statements in Item 8, then look for a risk in Item 1A that could change your conclusion.",
    sections: [
      [
        "Minutes 0–4 · Identify what customers pay for",
        "Search the SEC’s EDGAR database by ticker, confirm the issuer and filter for 10-K. Check the fiscal year on the cover. A report filed in February often describes a year that ended in December.",
        "Read Item 1 until you can finish the sentence “Customers pay this company for ___, and the largest cost of delivering it is ___.” If there are multiple businesses, find the segment note and name the one you want to study.",
      ],
      [
        "Minutes 4–9 · Find a claim you can check",
        "In Item 7, management’s discussion and analysis, search for “increased” or “decreased.” Pick one explanation that links a business event to a financial result. Write down the amount, period and proposed cause.",
        "If management points to demand, look for units sold. Revenue can also rise because of higher prices, acquisitions or exchange rates. Leave the cause open if the company does not break it out.",
      ],
      [
        "Minutes 9–16 · Rebuild one number",
        "In Item 8, check the units above the statement. For example, Apple’s FY2026 statement shows services revenue of $123,301 million versus $109,158 million a year earlier. The increase was $14,143 million.",
        "Total sales rose by $62,673 million. Dividing the services increase by the total increase gives about 23%. That answers how much of the increase came from services. Dividing by prior services revenue instead gives the growth rate of services itself.",
      ],
      [
        "Minutes 16–20 · Write a reason to revisit",
        "Read Item 1A for a risk tied to the driver you chose. Translate it into a question for the next quarter. For a retailer, rising inventory combined with slowing sales might prompt a check for discounting.",
        "Save the filing URL, the section and the exact line you used. This is a first pass. Follow up on the accounting policies, auditor’s report, debt maturities and any later quarterly or amended filings before relying on your conclusion.",
      ],
    ],
    sources: [
      [
        "Investor.gov · How to read a 10-K or 10-Q",
        "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/how-read",
      ],
      ["SEC · EDGAR company search", "https://www.sec.gov/edgar/search/"],
      apple,
    ],
    further: [
      "/guides/how-to-write-an-investment-thesis",
      "Turn filing evidence into an investment thesis",
    ],
  },
};
