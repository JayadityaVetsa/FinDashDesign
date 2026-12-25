import Research from "@/components/Research";
import { SITE_URL } from "@/lib/site";

const title = "Free Stock Research & DCF Valuation Tool";
const description = "Explore SEC filings, forecast five years of revenue and compare discounted cash flow scenarios in FinDash. Start without a login or API key.";
export const metadata = {
  title, description,
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
  alternates: { canonical: "/" },
  openGraph: { title: title + " | FinDash", description, url: SITE_URL, siteName: "FinDash" },
};

const app = {
  "@context": "https://schema.org", "@type": "WebApplication",
  name: "FinDash", url: SITE_URL, description,
  applicationCategory: "FinanceApplication", operatingSystem: "Web",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function Home() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(app) }} />
    <Research />
  </>;
}
