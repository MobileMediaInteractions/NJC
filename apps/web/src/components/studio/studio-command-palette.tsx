"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { StudioSearchResult } from "@/app/api/v1/studio/search/route";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  studioNavigationHref,
  type StudioNavigationHub,
} from "@/lib/studio-navigation";

type QuickAction = {
  id: string;
  label: string;
  description: string;
  href: string;
};

export function StudioCommandPalette({
  open,
  onOpenChange,
  hubs,
  cleanStudioPaths,
  quickActions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hubs: StudioNavigationHub[];
  cleanStudioPaths: boolean;
  quickActions: QuickAction[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; results: StudioSearchResult[]; failed: boolean }>({ query: "", results: [], failed: false });
  const wanted = query.trim();
  const searching = wanted.length >= 2 && found.query !== wanted;
  useEffect(() => {
    if (!open || wanted.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/v1/studio/search?q=${encodeURIComponent(wanted)}`, { signal: controller.signal });
        const payload = await response.json();
        setFound({ query: wanted, results: response.ok ? payload.data : [], failed: !response.ok });
      } catch {
        if (!controller.signal.aborted) setFound({ query: wanted, results: [], failed: true });
      }
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, wanted]);

  function navigate(href: string) {
    onOpenChange(false);
    router.push(studioNavigationHref(href, cleanStudioPaths));
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Studio command center"
      description="Search every available workspace or start common work."
      className="sm:max-w-2xl"
    >
      <Command>
        <CommandInput value={query} onValueChange={setQuery} placeholder="Search stories, NJC+ titles, media and pages" />
        <CommandList className="max-h-[26rem]">
          {found.query === wanted && found.results.length ? null : <CommandEmpty>{searching ? "Searching" : found.failed ? "Search could not reach the newsroom database." : "Nothing matches. Try part of a headline or a page name."}</CommandEmpty>}
          {wanted.length >= 2 && found.query === wanted && found.results.length ? (
            <CommandGroup heading="Found in the newsroom" forceMount>
              {found.results.map((result) => (
                <CommandItem key={`${result.kind}-${result.id}`} value={`${wanted} ${result.kind} ${result.id}`} onSelect={() => navigate(result.href)}>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{result.title}</span><span className="block truncate text-xs text-muted-foreground">{result.detail}</span></span>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
          {quickActions.length ? (
            <>
              <CommandGroup heading="Start work">
                {quickActions.map((action) => (
                  <CommandItem
                    key={action.id}
                    value={`${action.label} ${action.description}`}
                    onSelect={() => navigate(action.href)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{action.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {action.description}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandSeparator />
            </>
          ) : null}
          {hubs.map((hub) => (
            <CommandGroup key={hub.id} heading={hub.label}>
              {hub.items.map((item) => (
                <CommandItem
                  key={item.id}
                  value={`${hub.label} ${item.label} ${hub.description}`}
                  onSelect={() => navigate(item.href)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{item.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {hub.description}
                    </span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
