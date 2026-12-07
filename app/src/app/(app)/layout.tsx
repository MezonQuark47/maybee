import { SiteHeader } from "@/components/SiteHeader";
import { SkyApp } from "@/components/sky/SkyApp";

/** The app itself (parent dashboard, kid zone, curator) lives under one sky with a shared header. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <SkyApp>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-8 pb-28">{children}</main>
      <footer className="sky-text-soft mx-auto w-full max-w-6xl px-6 pb-10 text-sm font-medium text-ink-soft">
        Maybee runs on Solana devnet. Points are for play only and have no value.
      </footer>
    </SkyApp>
  );
}
