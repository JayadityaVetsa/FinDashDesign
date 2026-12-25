import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/PublicShell";
import Calculator from "./Calculator";

const title = "Five-Year Revenue Growth Calculator";
const description = "Calculate future sales at any annual growth rate. See the five-year breakdown and test the rate needed to double revenue using a real SEC filing.";
const url = "/revenue-growth-calculator";
export const metadata = {
  title, description, alternates: { canonical: url },
  openGraph: { title, description, url, siteName: "FinDash" },
};

export default function RevenueGrowth() {
  return <>
    <PublicHeader />
    <main className="mx-auto max-w-3xl px-5 py-10 leading-7">
      <h1 className="text-4xl font-semibold">{title}</h1>
      <p className="mt-4">What annual growth would double sales in five years? Try changing the rate from 10% to 15%. The starting sales figure is illustrative.</p>
      <Calculator />
      <h2 className="text-2xl font-semibold">How to calculate compound revenue growth</h2>
      <p className="mt-3">Multiply starting sales by (1 + annual growth rate) raised to the number of years. At 10%, $100 million becomes $110 million in year one and $121 million in year two. Each year’s growth applies to the previous year’s sales.</p>
      <p className="mt-3">To double sales, solve (1 + rate)⁵ = 2. The compound annual growth rate (CAGR) is 2 to the power of ⅕ minus 1, or about <strong>14.87%</strong>. At 15%, $100 million reaches $201.14 million in year five.</p>
      <h2 className="mt-8 text-2xl font-semibold">Try it with Arista Networks</h2>
      <p className="mt-3">Open the ANET notebook and check the starting sales figure against the linked SEC report. Select <strong>Alternative</strong>, set <strong>Annual sales growth</strong> to 15% and choose <strong>Compare cases</strong>. The notebook opens with its own assumptions. The dashed line shows a scenario you control.</p>
      <Link className="mt-5 inline-block rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white" href="/?company=ANET">Open ANET without signing in →</Link>
    </main>
    <PublicFooter />
  </>;
}
