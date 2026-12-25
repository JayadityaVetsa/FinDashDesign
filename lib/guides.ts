export const guides = [
  {
    slug: "how-to-write-an-investment-thesis",
    title: "How to write an investment thesis with a stock pitch template",
    description: "Start with a claim you can test. Use Apple’s FY2026 filing to separate evidence from assumptions, then write down what would change your mind.",
    time: "3 min",
    sections: [
      {title: "Ask a question with a deadline", paragraphs: [
        "Try this question for an investment club. Could Apple sustain 10% annual sales growth for the next five fiscal years? Write a tentative answer before moving a slider. That makes it easier to notice evidence that contradicts your first impression.",
        "A useful template is “I expect ___ by ___ because ___. I would reconsider if ___.” Pick one measurable driver and a date to check it."
      ]},
      {title: "Separate the business from the headline number", paragraphs: [
        "Open Item 8 of the linked annual report. Apple recorded $478,834 million in FY2026 sales and $416,161 million in FY2025. Divide the increase of $62,673 million by $416,161 million to get 15.06% growth.",
        "Services sales grew from $109,158 million to $123,301 million. That $14,143 million increase accounted for about 23% of the total sales increase. Products accounted for the rest. A thesis built on services alone needs to explain what happens to product sales.",
        "Use Cite sales in notes to keep the filing link next to the claim. Add a sentence about the driver in your own words."
      ]},
      {title: "Put two futures side by side", paragraphs: [
        "The example uses flat growth rates for illustration. Multiply $478,834 million by 1.05 five times to get about $611.13 billion in FY2031. At 10% the same calculation gives $771.17 billion. The gap is roughly $160 billion.",
        "Select Compare cases. Which products or services would have to account for that gap? Try lowering the operating margin in the faster case to test how much of the extra sales might translate into profit."
      ]},
      {title: "Write a conclusion that can be challenged", paragraphs: [
        "Worked example — I would use 5% sales growth as my starting case through FY2031. Products supplied most of the FY2026 increase, so my 10% case depends on continued product demand as well as services growth. I would revisit the slower case if both categories grew by double digits in the next annual report.",
        "The weakness in this argument is that one year provides little evidence about a five-year trend. Check prior filings and the risk factors in Item 1A. Record the strongest competing explanation and set a review date."
      ]},
      {title: "Prepare the pitch for review", paragraphs: [
        "In your notebook, choose New page and Stock pitch. Replace the prompts, verify the fiscal periods and use Export page to print or save a PDF. Ask a reviewer which assumption they would change first.",
        "This December 2026 example illustrates a research process. The growth rates are hypothetical and the exercise makes no recommendation about the stock."
      ]},
    ],
    sources: [{title: "Apple FY2026 Form 10-K · Item 8, consolidated statements of operations", url:"https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm"}],
  },
  {
    slug: "first-stock-watchlist",
    title: "How to build your first stock watchlist",
    description: "A practical watchlist workflow for students and newer investors: follow a small set of symbols, read company information, and keep research separate from buying.",
    time: "4 min",
    sections: [
      { title: "Start with a question, not a price target", paragraphs: ["A watchlist is a list of symbols you want to observe. Adding a company does not buy a share, and a rising price does not tell you whether it fits your circumstances. Before opening more widgets, write down what you want to learn: what the company does, when it reports results, or how its reported business compares with its headlines.", "Start with a handful of companies you can realistically review. FinDash’s demo contains familiar ticker examples to teach the interface; they are not a recommended portfolio or a list of stocks to buy."] },
      { title: "Follow a symbol in Research", paragraphs: ["Press Ctrl or ⌘ + K and search ANET or ORCL. Check the company name and exchange, then use + to add the symbol. Open Stock watchlist to see your list. Use Add a price to save a dated USD quote you looked up yourself.", "The percentage in the finder measures annual sales growth. Open the company to see the underlying annual report, compare another issuer or add a DCF valuation. Tracking-only symbols can stay on the list even if FinDash lacks the annual data for a model."] },
      { title: "Try the workflow with sample data", paragraphs: ["Open the interactive demo and find the Watchlist widget. Add a symbol, sort the list by ticker or displayed change, then remove a symbol you do not need. Every price in this demo is invented. Use it to understand the controls, not to make a decision about a real security.", "Rearrange the watchlist and price chart so the information you need is easy to find. You can reset the demo at any time. Demo changes remain in this browser and do not transfer into your real account."] },
      { title: "Keep company context next to the quote", paragraphs: ["A ticker is a short identifier for a security. Check the symbol and company name carefully: similarly named companies, different exchanges, and different share classes can cause confusion. In a real FinDash workspace, a company profile and company-news widget can help you check context alongside a quote.", "A headline or a day’s percentage change is only one piece of research. Use the original company disclosure or investor-relations source when you need to confirm what actually happened. Investor.gov’s Research Before You Invest page is a useful starting point for learning how to research investments."] },
      { title: "Move to your own workspace when you are ready", paragraphs: ["Create a FinDash account and choose a starting layout. Edit your watchlist and widgets, then optionally connect Finnhub for market quotes. Your signed-in layouts and settings save to your account, so you can reopen them on another device.", "Market-data coverage and permissions depend on the symbol, endpoint, and your Finnhub plan. A chart requiring premium history can be unavailable even when a quote works. Check timestamps and provider errors rather than treating every number as a fresh, complete market view."] },
      { title: "Make a short review routine", paragraphs: ["Pick a review interval that you can sustain, and decide what you will check before opening the dashboard. For example: confirm the company, scan relevant announcements, and note one unanswered research question in the Notes block on your research page. In the local analytics stack, price thresholds are checked when you submit a portfolio run.", "When a symbol no longer serves a research purpose, remove it. The goal is a workspace that helps you understand what you are following, not the largest possible collection of tickers."] },
    ],
    sources: [{ title: "Investor.gov: Research Before You Invest", url: "https://www.investor.gov/research-you-invest" }, { title: "Finnhub API documentation", url: "https://finnhub.io/docs/api" }],
  },
  {
    slug: "portfolio-tracking-basics",
    title: "Portfolio tracking basics: quantity, cost, and value",
    description: "Understand the numbers in a simple portfolio tracker, practice with invented holdings, and learn which costs and account details a dashboard does not capture.",
    time: "4 min",
    sections: [
      { title: "A tracker is a view, not your brokerage account", paragraphs: ["FinDash lets you enter holdings manually. It does not connect to a brokerage, place orders, or verify that you own a security. Use your actual account records to check quantities and costs before entering them into a real workspace.", "For a first look, open the sample-data demo. Its holdings, prices, and gains are invented and do not describe real performance. You can change them freely to learn how the interface behaves."] },
      { title: "Quantity and average cost describe your input", paragraphs: ["Quantity is the number of units you enter. Average cost is the per-unit cost you choose to record. Multiplying them gives the simple cost total used by this tracker. If you do not know your cost, check your records rather than assuming that the current quote was your purchase price.", "For an invented example, 5 shares at an average cost of $100 produce a recorded cost of $500. These round numbers explain the arithmetic; they are not a price quote or an investment suggestion."] },
      { title: "Current value depends on a usable quote", paragraphs: ["The simple value calculation is quantity multiplied by the displayed price. If the invented five-share holding has a sample price of $110, its illustrated value is $550. Subtracting the $500 recorded cost gives a simple unrealized gain of $50, or 10% of that recorded cost.", "FinDash withholds the portfolio total when it cannot obtain prices for all positive-quantity holdings. A missing or failed quote should not be interpreted as a holding becoming worthless. Refresh, confirm the symbol, and check your provider’s coverage."] },
      { title: "Know what the simple calculation leaves out", paragraphs: ["A basic price-versus-average-cost calculation is not a complete investment return calculation. Fees, dividends, deposits, withdrawals, realized trades, currency effects, stock splits, and tax treatment can require additional records and calculations. FinDash does not provide tax reporting or automatic corporate-action adjustments.", "Investor.gov explains how fees and expenses affect investment portfolios. Keep the original statements you need, and do not substitute a manually maintained dashboard for your broker’s records."] },
      { title: "Practice edits, then check the saved result", paragraphs: ["In the demo, change a sample holding’s quantity or average cost, then add and remove a row. Demo holdings are stored locally. Reset the demo when you want the starting examples back.", "In a real account, wait for saves to complete before closing the page or signing out. If a write fails, use the retry control. Reopen the workspace and check the values against your source records. An empty portfolio remains empty; it is not filled with example holdings."] },
    ],
    sources: [{ title: "Investor.gov: How Fees and Expenses Affect Your Investment Portfolio", url: "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/updated" }],
  },
];
