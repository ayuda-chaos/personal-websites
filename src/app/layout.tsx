import type { Metadata } from "next";
import { Newsreader } from "next/font/google";
import "./globals.css";

// One font for everything — a warm on-screen serif (à la darioamodei.com).
// Variable font: covers weights incl. 600, and font-optical-sizing gives the
// text/display optical variants automatically.
const serif = Newsreader({
  variable: "--font-serif",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "Aayush Timalsina",
  description:
    "A curious person paying attention to what's reshaping how we live: AI and large language models, crypto, and financial markets, and the question of understanding underneath it all.",
  openGraph: {
    title: "Aayush Timalsina",
    description:
      "Someone fascinated by AI, crypto, and markets, and what they show us about understanding.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the gate-hold script below adds `gate-pending`
    // before hydration for first-time visitors (same pattern as theme classes).
    <html lang="en" className={serif.variable} suppressHydrationWarning>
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
