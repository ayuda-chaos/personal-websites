import type { Metadata } from "next";
import { Fraunces, Manrope, Space_Grotesk } from "next/font/google";
import "./globals.css";

const ui = Manrope({
  variable: "--font-ui",
  subsets: ["latin"],
  display: "swap",
});

const display = Space_Grotesk({
  variable: "--font-space",
  subsets: ["latin"],
  display: "swap",
});

// The editorial voice — the gate lines, the home name, the directory room
// names. Variable axes only (SOFT/WONK/opsz); never a `weight` prop.
const serif = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "WONK", "opsz"],
  // true italic for the home motto + the house's whispers — never faux-oblique a serif
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Aayush Timalsina",
  description:
    "The portfolio of Aayush Timalsina — selected work, writing, and experiments across intelligent systems, markets, and attention.",
  openGraph: {
    title: "Aayush Timalsina",
    description:
      "Selected work, writing, and experiments across intelligent systems, markets, and attention.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the gate-hold script below adds `gate-pending`
    // before hydration for first-time visitors (same pattern as theme classes).
    <html lang="en" className={`${ui.variable} ${display.variable} ${serif.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bg-bg text-ink antialiased">
        {/* Before first paint: hold the page so the hero can't race ahead of
            React adding gate-pending (the gate is translucent — leaks show).
            MUST be a raw <script>: next/script beforeInteractive queues inline
            children into self.__next_s and runs them AFTER first paint. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(!sessionStorage.getItem('gate-seen'))document.documentElement.classList.add('gate-pending')}catch(e){}",
          }}
        />
        {children}
      </body>
    </html>
  );
}
