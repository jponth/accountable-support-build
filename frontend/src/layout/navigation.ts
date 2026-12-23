import { BookOpen, ChartColumn, Inbox, type LucideIcon } from "lucide-react";

interface NavigationItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

/** The pages in the sidebar, in order. */
export const navigation: NavigationItem[] = [
  { label: "Tickets", path: "/", icon: Inbox },
  { label: "Knowledge base", path: "/articles", icon: BookOpen },
  { label: "Dashboard", path: "/dashboard", icon: ChartColumn },
];
