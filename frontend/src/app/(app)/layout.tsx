import { NavLink } from "@/components/ui/NavLink";
import { AccountMenu } from "@/components/AccountMenu";
import { BrandLink } from "@/components/shell/BrandLink";
import { SiteFooter } from "@/components/shell/SiteFooter";
import { SkipLink } from "@/components/shell/SkipLink";
import { StickyHeader } from "@/components/shell/StickyHeader";

/** Server-rendered shell only: it never calls the backend. Data loads in client components. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SkipLink />
      {/* Named group: the footer's width follows main (max-w-3xl, or 5xl when a page has [data-wide]). */}
      <div className="group/shell flex min-h-screen flex-col">
      {/* One row from sm up: brand, the three work pages, then the account menu. The header is always 5xl wide, so
          the brand does not move between pages. On phones the nav wraps to a second row. DOM order is brand, nav,
          menu (the tab order). */}
      <StickyHeader innerClass="max-w-5xl sm:gap-x-6">
          <BrandLink href="/documents" className="order-1" />
          <nav aria-label="Main" className="order-3 flex basis-full gap-1 sm:order-2 sm:basis-auto">
            <NavLink href="/chat">Chat</NavLink>
            <NavLink href="/documents">Documents</NavLink>
            <NavLink href="/compare">Compare</NavLink>
          </nav>
          <div className="order-2 ml-auto sm:order-3">
            <AccountMenu />
          </div>
      </StickyHeader>
      <main id="content" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 p-4 sm:py-6 focus:outline-none has-[[data-wide]]:max-w-5xl">{children}</main>
      {/* Same container rule as the header and main, so the footer lines up with the page. */}
      <SiteFooter containerClass="max-w-3xl group-has-[[data-wide]]/shell:max-w-5xl" />
      </div>
    </>
  );
}
