"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import Image from "next/image";
import {
  Home,
  CalendarDays,
  Users,
  FileText,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import React, { useState, useEffect } from "react";

const topNavItems = [
  { href: "/", icon: Home, label: "Pulpit" },
  { href: "/schedule", icon: CalendarDays, label: "Grafiki" },
  { href: "/employees", icon: Users, label: "Pracownicy" },
  { href: "/reports", icon: FileText, label: "Raporty" },
];

const bottomNavItems = [
  { href: "/settings", icon: Settings, label: "Ustawienia" },
];

export function MainNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const getActivePath = () => {
    if (!isClient) return '';
    return pathname + (searchParams.toString() ? `?${searchParams.toString()}` : '');
  }

  const isActive = (href: string) => {
    if (!isClient) return false;
    
    const activePath = getActivePath();
    if (activePath === href) {
        return true;
    }

    const [itemPath, itemQuery] = href.split('?');
    const [activeBasePath, activeQuery] = activePath.split('?');
    
    if (itemPath !== activeBasePath) {
        return false;
    }
    
    if (itemQuery) {
        const itemParams = new URLSearchParams(itemQuery);
        const currentParams = new URLSearchParams(activeQuery || "");
        let match = true;
        itemParams.forEach((value, key) => {
            if (currentParams.get(key) !== value) {
                match = false;
            }
        });
        return match;
    }
    
    // If the link has no query, it should only be active if the current path also has no query.
    return !activeQuery;
  };
  
  const isBaseEmployeesActive = () => {
    if (!isClient) return false;
    // Activate for /employees but not for /employees?tab=...
    return pathname === '/employees' && !searchParams.get('tab');
  }

  const isSettingsActive = (href: string) => {
    if (!isClient) return false;
    // Makes /settings active for /settings and any sub-route like /settings/ai
    if (href === '/settings') {
      return pathname.startsWith('/settings');
    }
    return pathname.startsWith(href);
  }

  return (
    <nav className="flex flex-col justify-between h-full px-2 py-4 sm:px-4">
      <div>
        <div className="mb-6 px-3">
          <Image
            src="/logo.png"
            alt="Ladybird Graf"
            width={180}
            height={60}
            className="w-full h-auto"
            priority
          />
        </div>
        <div className="flex flex-col gap-1">
          {topNavItems.map((item) => {
            // Special handling for the base /employees link
            let active = item.href === '/employees' ? isBaseEmployeesActive() : isActive(item.href);

             return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:bg-accent hover:text-primary font-medium",
                    active && "bg-accent text-primary"
                  )}
                >
                  <item.icon className={cn("h-5 w-5", active && "text-primary")} />
                  <span>{item.label}</span>
                </Link>
             )
          })}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        {bottomNavItems.map((item) => {
          const active = item.href.startsWith('/settings') ? isSettingsActive(item.href) : isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:bg-accent hover:text-primary font-medium",
                active && "bg-accent text-primary"
              )}
            >
              <item.icon className={cn("h-5 w-5", active && "text-primary")} />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  );
}
