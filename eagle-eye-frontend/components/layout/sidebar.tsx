"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Shield,
  FileSearch,
  Settings,
  Activity,
  AlertTriangle,
  TrendingUp,
  Users,
  Package,
  ChevronLeft,
  ChevronRight,
  Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  badgeVariant?: "default" | "destructive" | "warning";
}

const mainNavItems: NavItem[] = [
  {
    title: "Command Center",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Live Feed",
    href: "/live-feed",
    icon: Activity,
  },
  {
    title: "Risk Alerts",
    href: "/alerts",
    icon: AlertTriangle,
    badgeVariant: "destructive",
  },
  {
    title: "Analytics",
    href: "/analytics",
    icon: TrendingUp,
  },
];

const levelNavItems: NavItem[] = [
  {
    title: "L1: Identity Engine",
    href: "/identity",
    icon: Users,
  },
  {
    title: "L2: Classification",
    href: "/classification",
    icon: Package,
  },
  {
    title: "L3: Valuation",
    href: "/valuation",
    icon: TrendingUp,
  },
  {
    title: "L4: Protection",
    href: "/protection",
    icon: Shield,
  },
];

const secondaryNavItems: NavItem[] = [
  {
    title: "Investigation",
    href: "/investigation",
    icon: FileSearch,
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
  },
];

interface SidebarProps {
  className?: string;
}

export function Sidebar({ className }: SidebarProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const pathname = usePathname();

  const NavLink = ({ item }: { item: NavItem }) => {
    const isActive = pathname === item.href;
    const Icon = item.icon;

    const link = (
      <Link
        href={item.href}
        className={cn(
          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all hover:bg-sidebar-accent",
          isActive
            ? "bg-sidebar-accent text-[#DAA520] font-medium"
            : "text-sidebar-foreground/70 hover:text-sidebar-foreground",
          collapsed && "justify-center px-2"
        )}
      >
        <Icon className={cn("h-4 w-4 shrink-0", isActive && "text-[#DAA520]")} />
        {!collapsed && (
          <>
            <span className="flex-1">{item.title}</span>
            {item.badge !== undefined && (
              <span
                className={cn(
                  "ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-medium",
                  item.badgeVariant === "destructive"
                    ? "bg-red-500 text-white"
                    : item.badgeVariant === "warning"
                    ? "bg-yellow-500 text-black"
                    : "bg-[#DAA520] text-white"
                )}
              >
                {item.badge}
              </span>
            )}
          </>
        )}
      </Link>
    );

    if (collapsed) {
      return (
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>{link}</TooltipTrigger>
          <TooltipContent side="right" className="flex items-center gap-2">
            {item.title}
            {item.badge !== undefined && (
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-medium",
                  item.badgeVariant === "destructive"
                    ? "bg-red-500 text-white"
                    : "bg-[#DAA520] text-white"
                )}
              >
                {item.badge}
              </span>
            )}
          </TooltipContent>
        </Tooltip>
      );
    }

    return link;
  };

  return (
    <TooltipProvider>
      <aside
        className={cn(
          "flex h-screen flex-col border-r border-sidebar-border bg-sidebar transition-all duration-300",
          collapsed ? "w-16" : "w-64",
          className
        )}
      >
        {/* Header */}
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2">
              <div className="relative h-8 w-8 overflow-hidden rounded-lg bg-white p-1">
                <Image
                  src="/logo.png"
                  alt="MIJASS"
                  fill
                  className="object-contain"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-bold text-[#DAA520]">MIJASS</span>
                <span className="text-[10px] text-sidebar-foreground/60">
                  Command Center
                </span>
              </div>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Navigation */}
        <ScrollArea className="flex-1 px-3 py-4">
          <nav className="flex flex-col gap-1">
            {/* Main Navigation */}
            {mainNavItems.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}

            <Separator className="my-3 bg-sidebar-border" />

            {/* Level Navigation */}
            {!collapsed && (
              <span className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">
                Intelligence Engines
              </span>
            )}
            {levelNavItems.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}

            <Separator className="my-3 bg-sidebar-border" />

            {/* Secondary Navigation */}
            {secondaryNavItems.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}
          </nav>
        </ScrollArea>

        {/* Footer */}
        <div className="border-t border-sidebar-border p-4">
          {!collapsed && (
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DAA520]">
                <Shield className="h-4 w-4 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-medium text-sidebar-foreground">
                  WCO Hackathon 2026
                </span>
                <span className="text-[10px] text-sidebar-foreground/60">
                  UAE ICP Customs
                </span>
              </div>
            </div>
          )}
        </div>
      </aside>
    </TooltipProvider>
  );
}

// Mobile sidebar toggle button
export function MobileSidebarTrigger({
  onClick,
  className,
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn("lg:hidden", className)}
      onClick={onClick}
    >
      <Menu className="h-5 w-5" />
    </Button>
  );
}
