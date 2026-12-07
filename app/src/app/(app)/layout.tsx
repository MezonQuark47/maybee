import { SiteHeader } from "@/components/SiteHeader";
import { SkyApp } from "@/components/sky/SkyApp";

/** The app's pages: a watercolour sky at the top of each page, the header, then the page itself. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <SkyApp>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-10 pb-28">{children}</main>
      <footer className="mx-auto w-full max-w-6xl px-6 pb-10 text-sm text-ink-soft italic">
        Maybee runs on Solana devnet. Points are for play only and have no value.
      </footer>
    </SkyApp>
  );
}
