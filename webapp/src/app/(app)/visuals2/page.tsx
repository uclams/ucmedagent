import Visuals2Client from "@/components/visuals2/Visuals2Client";

export const metadata = {
  title: "Paper Figures (Manuscript Edition)",
  description:
    "Interactive, publication-grade vector figures mapped directly to the UCLA MedAgentBench final paper outline, with 300-DPI PNG, SVG, CSV, and caption exports.",
};

export default function Visuals2Page() {
  return <Visuals2Client />;
}
