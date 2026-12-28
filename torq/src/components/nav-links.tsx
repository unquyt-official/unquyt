"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BadgePercent,
  Bell,
  Building2,
  Gift,
  ShieldCheck,
  MessageCircle,
  ClipboardList,
  Dumbbell,
  Home,
  CreditCard,
  IndianRupee,
  LayoutGrid,
  Inbox,
  Wallet,
  X,
  QrCode,
  LineChart,
  Salad,
  Settings,
  Sparkles,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

// Icons are referenced by name: Server Components can't pass components to Client Components.
const ICONS = {
  home: Home,
  members: Users,
  trainers: Dumbbell,
  plans: ClipboardList,
  food: Salad,
  progress: LineChart,
  workout: Dumbbell,
  settings: Settings,
  profile: UserRound,
  offers: BadgePercent,
  reminders: MessageCircle,
  referrals: Gift,
  coach: Sparkles,
  checkin: QrCode,
  fees: IndianRupee,
  billing: CreditCard,
  gyms: Building2,
  alerts: Bell,
  shield: ShieldCheck,
  enquiries: Inbox,
  expenses: Wallet,
} satisfies Record<string, LucideIcon>;

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS };

function useIsActive() {
  const pathname = usePathname();
  // Exact match for portal roots (/owner), prefix match for sections (/owner/members/...).
  return (href: string) =>
    href.split("/").length <= 2
      ? pathname === href
      : pathname === href || pathname.startsWith(href + "/");
}

type Props = { items: NavItem[]; className?: string };
const noneActive = () => false;

/** Pill navigation in the dark header (highlights the current section). */
export function NavLinks(props: Props) {
  return <Pills {...props} isActive={useIsActive()} />;
}

/** Same pills without highlighting: Suspense fallback before the URL is known. */
export function NavLinksFallback(props: Props) {
  return <Pills {...props} isActive={noneActive} />;
}

function Pills({
  items,
  className,
  isActive,
}: Props & { isActive: (href: string) => boolean }) {
  return (
    <nav
      className={cn("flex gap-1 overflow-x-auto", className)}
      aria-label="Main"
    >
      {items.map(({ href, label, icon }) => {
        const Icon = ICONS[icon];
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-header-foreground/70 hover:bg-header-foreground/10 hover:text-header-foreground",
            )}
          >
            <Icon className="size-4" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** App-style bottom tab bar for phones. With more than 6 sections, the
 * first 5 show as tabs and the rest open from a "More" sheet. */
export function TabBar({ items }: { items: NavItem[] }) {
  return (
    <Tabs items={items} isActive={useIsActive()} pathname={usePathname()} />
  );
}

export function TabBarFallback({ items }: { items: NavItem[] }) {
  return <Tabs items={items} isActive={noneActive} />;
}

const MAX_TABS = 6;

function TabLink({
  item: { href, label, icon },
  active,
}: {
  item: NavItem;
  active: boolean;
}) {
  const Icon = ICONS[icon];
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium",
        active ? "text-primary" : "text-muted-foreground",
      )}
    >
      <span
        className={cn(
          "rounded-full px-4 py-1 transition-colors",
          active && "bg-primary/12",
        )}
      >
        <Icon className="size-5" />
      </span>
      {label}
    </Link>
  );
}

function Tabs({
  items,
  isActive,
  pathname,
}: {
  items: NavItem[];
  isActive: (href: string) => boolean;
  pathname?: string;
}) {
  // The sheet belongs to the page it was opened on: navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = pathname !== undefined && openOn === pathname;
  const overflow = items.length > MAX_TABS;
  const main = overflow ? items.slice(0, MAX_TABS - 1) : items;
  const rest = overflow ? items.slice(MAX_TABS - 1) : [];
  const restActive = rest.some((i) => isActive(i.href));
  const columns = main.length + (overflow ? 1 : 0);

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setOpenOn(null)}
          />
          <div
            id="more-sheet"
            role="dialog"
            aria-label="More"
            className="bg-background absolute inset-x-0 bottom-0 rounded-t-3xl border-t p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="bg-muted-foreground/30 mx-auto mb-4 h-1 w-10 rounded-full" />
            <ul className="grid grid-cols-4 gap-2">
              {rest.map((item) => (
                <li key={item.href}>
                  <TabLink item={item} active={isActive(item.href)} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <nav
        aria-label="Main"
        className="bg-background/95 fixed inset-x-0 bottom-0 z-50 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul
          className="mx-auto grid max-w-md"
          style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
        >
          {main.map((item) => (
            <li key={item.href}>
              <TabLink item={item} active={isActive(item.href)} />
            </li>
          ))}
          {overflow && (
            <li>
              <button
                type="button"
                aria-expanded={open}
                aria-controls="more-sheet"
                onClick={() =>
                  pathname !== undefined && setOpenOn(open ? null : pathname)
                }
                className={cn(
                  "flex w-full flex-col items-center gap-0.5 py-2.5 text-xs font-medium",
                  restActive || open ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "rounded-full px-4 py-1 transition-colors",
                    (restActive || open) && "bg-primary/12",
                  )}
                >
                  {open ? <X className="size-5" /> : <LayoutGrid className="size-5" />}
                </span>
                More
              </button>
            </li>
          )}
        </ul>
      </nav>
    </>
  );
}
