import Research from "@/components/Research";
export const metadata = {
  title: "Interactive stock research demo",
  description:
    "Practice a stock pitch with Apple’s SEC filing, two editable forecasts and a printable research report.",
  alternates: { canonical: "/demo" },
};
export default function DemoPage() {
  return <Research demo />;
}
