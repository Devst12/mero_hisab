"use client";

import {
  Bank,
  Basket,
  Briefcase,
  Bus,
  Coins,
  DeviceMobile,
  DotsThree,
  FilmStrip,
  ForkKnife,
  Gift,
  GraduationCap,
  HandCoins,
  Heartbeat,
  House,
  Laptop,
  Lightbulb,
  Money,
  PiggyBank,
  PlusCircle,
  Storefront,
  TShirt,
  Users,
  WifiHigh,
  type Icon,
} from "@phosphor-icons/react";
import type { AccountType } from "@/lib/types";

export const CATEGORY_ICONS: Record<string, Icon> = {
  basket: Basket,
  fork: ForkKnife,
  house: House,
  bus: Bus,
  bulb: Lightbulb,
  wifi: WifiHigh,
  cap: GraduationCap,
  heart: Heartbeat,
  shirt: TShirt,
  gift: Gift,
  users: Users,
  film: FilmStrip,
  dots: DotsThree,
  briefcase: Briefcase,
  storefront: Storefront,
  laptop: Laptop,
  handcoins: HandCoins,
  piggy: PiggyBank,
  plus: PlusCircle,
  bank: Bank,
  mobile: DeviceMobile,
  money: Money,
  coins: Coins,
};

export const ICON_CHOICES: { key: string; label: string }[] = [
  { key: "basket", label: "Groceries" },
  { key: "fork", label: "Food" },
  { key: "house", label: "Home" },
  { key: "bus", label: "Transport" },
  { key: "bulb", label: "Utilities" },
  { key: "wifi", label: "Internet" },
  { key: "cap", label: "Education" },
  { key: "heart", label: "Health" },
  { key: "shirt", label: "Shopping" },
  { key: "gift", label: "Gifts" },
  { key: "users", label: "Family" },
  { key: "film", label: "Fun" },
  { key: "briefcase", label: "Work" },
  { key: "storefront", label: "Business" },
  { key: "laptop", label: "Freelance" },
  { key: "handcoins", label: "Remittance" },
  { key: "piggy", label: "Savings" },
  { key: "money", label: "Cash" },
  { key: "bank", label: "Bank" },
  { key: "coins", label: "Coins" },
  { key: "plus", label: "Other" },
  { key: "dots", label: "Misc" },
];

export function CategoryIcon({
  name,
  size = 18,
  weight = "regular",
  className,
}: {
  name: string;
  size?: number;
  weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
  className?: string;
}) {
  const Component = CATEGORY_ICONS[name] ?? DotsThree;
  return <Component size={size} weight={weight} className={className} aria-hidden="true" />;
}

export const ACCOUNT_ICONS: Record<AccountType, Icon> = {
  cash: Money,
  bank: Bank,
  wallet: DeviceMobile,
  savings: PiggyBank,
  credit: Coins,
};

export function AccountIcon({ type, size = 18, className }: { type: AccountType; size?: number; className?: string }) {
  const Component = ACCOUNT_ICONS[type] ?? Bank;
  return <Component size={size} className={className} aria-hidden="true" />;
}
