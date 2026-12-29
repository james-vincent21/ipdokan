"use client";

import { Icon } from "@/components/ui/icons";
import { OPEN_SEARCH } from "@/lib/search-event";

// Phones: a search bar at the top of the hero, in place of the badge. Opens the header's search window.
export function HeroSearch() {
  return <button className="hx-search" type="button" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH))}><Icon name="search" /><span>Search proxies, VPS, GB packs…</span></button>;
}
