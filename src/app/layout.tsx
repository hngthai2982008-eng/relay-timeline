import type { Metadata } from "next";
import localFont from "next/font/local";
import styles from "./relay/relay.module.css";
import "./globals.css";
import "./workspace.css";

const display = localFont({
  src: "../../node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2",
  variable: "--font-relay-display",
  weight: "400 900",
});
const sans = localFont({
  src: "../../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2",
  variable: "--font-relay-sans",
  weight: "400 700",
});
export const metadata: Metadata = {
  title: "Relay • Team timelines",
  description:
    "Create a team project, schedule tasks and coordinate handoffs in a fictional local workspace.",
  icons: { icon: "/relay/relay-icon.svg" },
  openGraph: {
    title: "Relay • Team timelines",
    description: "Plan tasks and handoffs in a local team workspace.",
  },
};

// Resolve the saved choice before the first paint, including on static pages.
const theme = `(()=>{const root=document.documentElement,media=matchMedia('(prefers-color-scheme: dark)');
function sync(){let mode='system';try{mode=localStorage.getItem('relay.theme')||mode}catch{}
root.dataset.theme=mode==='system'?(media.matches?'dark':'light'):mode}
sync();media.addEventListener('change',sync);window.addEventListener('storage',sync)})()`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body className={display.variable + " " + sans.variable}>
        <div className={styles.relayRoot}>{children}</div>
      </body>
    </html>
  );
}
