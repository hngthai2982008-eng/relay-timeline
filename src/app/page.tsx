import type { Metadata } from "next";
import { RelayExperience } from "./relay/components/RelayExperience";

export const metadata: Metadata = {
  title: "Relay — Collaborative Project Timelines for Shipping Teams",
  description:
    "Plan quarters, connect task dependencies, and balance team capacity on one interactive Swiss-grid timeline workspace.",
  icons: {
    icon: "/relay/relay-icon.svg",
  },
  openGraph: {
    title: "Relay — Collaborative Project Timelines",
    description:
      "Interactive Gantt timelines, dependency links, and workload lanes built for shipping teams.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Relay — Collaborative Project Timelines",
    description:
      "Interactive Gantt timelines, dependency links, and workload lanes built for shipping teams.",
  },
};

export default function RelayPage() {
  return <RelayExperience />;
}
