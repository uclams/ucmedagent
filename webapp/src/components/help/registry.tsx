import type { ReactNode } from "react";

/** Contextual help shown by the "?" button in the top bar. One entry per page; `match` is tested against the pathname. */
export type HelpEntry = {
  match: RegExp;
  title: string;
  summary: string;
  steps: string[];
  tips?: string[];
  visual?: ReactNode;
  docs: string;
};

export const HELP: HelpEntry[] = [
  {
    match: /^\/$/,
    title: "Overview",
    summary: "Success rates for every model on the original Stanford tasks and the three UCLA steps.",
    steps: ["Read the leaderboard from top to bottom.", "Open a task or trajectory from the tables to see why a model failed."],
    docs: "/docs/overview",
  },
  {
    match: /^\/ehr\/[^/]+/,
    title: "Patient chart",
    summary: "A chart view of one patient's FHIR record, as an agent sees it.",
    steps: ["Use the tabs to move between results, flowsheets, medications, problems and orders.", "Pick an agent run in Replay to highlight what it read and see the orders it placed."],
    docs: "/docs/patient-chart",
  },
];

export const FALLBACK: HelpEntry = {
  match: /.*/,
  title: "Help",
  summary: "Guides for every page are in the documentation library.",
  steps: ["Open the docs to find the page you are on."],
  docs: "/docs",
};

export function helpFor(pathname: string): HelpEntry {
  return HELP.find((h) => h.match.test(pathname)) ?? FALLBACK;
}
