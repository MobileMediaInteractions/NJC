"use client";

import { PublicLink } from "@/components/studio/public-link";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CircleHelp,
  ExternalLink,
  FilePlus2,
  Menu,
  MessageCircleMore,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  SlidersHorizontal,
  UserRound,
  Users,
} from "lucide-react";
import { ThemeMenu } from "@/components/theme-menu";
import { useTheme } from "@/components/theme-provider";
import { StudioCommandPalette } from "@/components/studio/studio-command-palette";
import { StudioMiniChat } from "@/components/studio/studio-mini-chat";
import { StudioWorkspaceNavigation } from "@/components/studio/studio-workspace-navigation";
import {
  StudioCommunicationControls,
  formatUnread,
  useStudioCommunication,
} from "@/components/studio/studio-communication-controls";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatTipBadge } from "@/lib/newsroom-tips";
import {
  getStudioModuleForPathname,
  resolveStudioNavigation,
  studioEnvironmentForPathname,
  studioNavigationHref,
  usesCleanStudioNavigationPaths,
  type StudioHubId,
  type StudioNavigationHub,
} from "@/lib/studio-navigation";
import type { StudioUser } from "@/lib/types";
import type { SiteConfiguration } from "@/lib/site-settings";
import { cn } from "@/lib/utils";

const sidebarStorageKey = "njc:studio:sidebar-collapsed:v1";
const miniChatStorageKey = "njc:studio:mini-chat-enabled:v1";

export function StudioShellClient({
  children,
  viewer,
  newTipCount,
  unreadChatCount,
  chatEnabled,
  pressEnabled,
  alertsEnabled,
  financeEnabled,
  domainControlAllowed = false,
  studioConfiguration,
}: {
  children: React.ReactNode;
  viewer: StudioUser;
  newTipCount: number;
  unreadChatCount: number;
  chatEnabled: boolean;
  pressEnabled: boolean;
  alertsEnabled: boolean;
  financeEnabled: boolean;
  domainControlAllowed?: boolean;
  studioConfiguration: SiteConfiguration["studio"];
}) {
  const pathname = usePathname();
  const { resolvedTheme } = useTheme();
  const cleanStudioPaths = usesCleanStudioNavigationPaths(pathname);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [miniChatEnabled, setMiniChatEnabled] = useState(false);
  const [miniChatOpen, setMiniChatOpen] = useState(false);
  const communication = useStudioCommunication({
    enabled: chatEnabled,
    initialUnread: unreadChatCount,
  });
  const context = {
    role: viewer.role,
    chatEnabled,
    pressEnabled,
    alertsEnabled,
    financeEnabled,
    domainControlAllowed,
    modules: studioConfiguration.modules,
  };
  const { hubs, activeHub, activeItem } = resolveStudioNavigation(
    pathname,
    context,
  );
  const requestedModule = getStudioModuleForPathname(pathname);
  const moduleDisabled =
    requestedModule && studioConfiguration.modules[requestedModule] === false;
  const tipBadge = formatTipBadge(newTipCount);
  const chatBadge = communication.unreadChat
    ? formatUnread(communication.unreadChat)
    : null;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setCollapsed(window.localStorage.getItem(sidebarStorageKey) === "true");
      setMiniChatEnabled(
        window.localStorage.getItem(miniChatStorageKey) === "true",
      );
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!studioConfiguration.experience.commandPalette) return;
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((current) => !current);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [studioConfiguration.experience.commandPalette]);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem(sidebarStorageKey, String(next));
      return next;
    });
  }

  function toggleMiniChat() {
    if (!miniChatEnabled) {
      window.localStorage.setItem(miniChatStorageKey, "true");
      setMiniChatEnabled(true);
      setMiniChatOpen(true);
      return;
    }
    setMiniChatOpen((current) => !current);
  }

  function disableMiniChat() {
    window.localStorage.setItem(miniChatStorageKey, "false");
    setMiniChatEnabled(false);
    setMiniChatOpen(false);
  }

  const navigationProps = {
    hubs,
    activeHub,
    activeItem,
    tipBadge,
    newTipCount,
    chatBadge,
    unreadChatCount: communication.unreadChat,
    cleanStudioPaths,
  };
  const environment = studioEnvironmentForPathname(pathname);
  const primaryAction = getPrimaryAction(activeHub.id, pressEnabled, activeItem?.id);
  const quickActions = getQuickActions(hubs, pressEnabled);
  const standaloneWorkspace = activeHub.id === "teamspace";

  return (
    <div className="studio-app min-h-screen" data-environment={environment} data-bs-theme={resolvedTheme} data-sidebar-hidden={collapsed ? "true" : "false"}>
      <a href="#studio-main" className="studio-skip">Skip to content</a>
      <div className="studio-frame">
        <aside className="studio-side">
          <StudioWorkspaceNavigation {...navigationProps} environment={environment} />
        </aside>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="left"
            showCloseButton={false}
            className="studio-side-sheet w-[20rem] max-w-[92vw] gap-0 p-0"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>Newsroom Studio navigation</SheetTitle>
            </SheetHeader>
            <StudioWorkspaceNavigation
              {...navigationProps}
              environment={environment}
              onNavigate={() => setMobileOpen(false)}
            />
          </SheetContent>
        </Sheet>

        <div className="min-w-0">
          <header className="studio-bar">
            <div className="flex min-w-0 items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open Studio navigation"
              >
                <Menu />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="hidden lg:inline-flex"
                onClick={toggleCollapsed}
                aria-pressed={collapsed}
                aria-label={
                  collapsed
                    ? "Show workspace navigation"
                    : "Hide workspace navigation"
                }
                title={
                  collapsed
                    ? "Show workspace navigation"
                    : "Hide workspace navigation"
                }
              >
                {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
              </Button>
              {studioConfiguration.experience.commandPalette ? (
                <Button
                  type="button"
                  variant="outline"
                  className="studio-find"
                  onClick={() => setCommandOpen(true)}
                  aria-label="Open Studio command center"
                >
                  <span className="flex items-center gap-2">
                    <Search />
                    <span className="hidden sm:inline">Search stories, titles and pages</span>
                  </span>
                  <kbd className="hidden sm:inline">
                    ⌘K
                  </kbd>
                </Button>
              ) : null}
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5">
              {studioConfiguration.modules.commandReference ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  asChild
                  aria-label="Open Studio commands and shortcuts"
                  title="Commands and shortcuts"
                >
                  <Link
                    href={studioNavigationHref(
                      "/studio/commands",
                      cleanStudioPaths,
                    )}
                  >
                    <CircleHelp />
                  </Link>
                </Button>
              ) : null}
              {chatEnabled && !standaloneWorkspace ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="relative"
                  onClick={toggleMiniChat}
                  aria-pressed={miniChatEnabled && miniChatOpen}
                  aria-label={
                    miniChatEnabled
                      ? "Toggle newsroom mini chat"
                      : "Enable newsroom mini chat"
                  }
                  title={
                    miniChatEnabled
                      ? "Toggle floating Teamspace"
                      : "Enable floating Teamspace"
                  }
                >
                  <MessageCircleMore />
                  {communication.unreadChat ? (
                    <span className="absolute -right-1 -top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[0.58rem] font-black leading-4 text-white">
                      {formatUnread(communication.unreadChat)}
                    </span>
                  ) : null}
                </Button>
              ) : null}
              <StudioCommunicationControls
                enabled={chatEnabled}
                unreadNotifications={communication.unreadNotifications}
                notifications={communication.notifications}
                status={communication.status}
                setStatus={communication.setStatus}
                markNotificationRead={communication.markNotificationRead}
              />
              <ThemeMenu />
              {primaryAction ? (
                <Button asChild size="sm">
                  <Link
                    href={studioNavigationHref(
                      primaryAction.href,
                      cleanStudioPaths,
                    )}
                  >
                    <FilePlus2 />
                    <span className="hidden md:inline">
                      {primaryAction.label}
                    </span>
                    <span className="sr-only md:hidden">
                      {primaryAction.label}
                    </span>
                  </Link>
                </Button>
              ) : null}
              <AccountMenu viewer={viewer} />
            </div>
          </header>

          <main
            id="studio-main"
            className={cn(
              "studio-main",
              standaloneWorkspace && "studio-main--flush",
            )}
          >
            {moduleDisabled ? (
              <div className="mx-auto grid min-h-[60vh] max-w-2xl place-items-center text-center">
                <div className="p-8">
                  <SlidersHorizontal className="mx-auto size-9 text-primary" />
                  <h1>
                    This workspace is paused
                  </h1>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    An administrator disabled this Studio workspace in the
                    central configuration. Its data has not been deleted.
                  </p>
                  {viewer.role === "admin" ? (
                    <Button asChild className="mt-5">
                      <Link
                        href={studioNavigationHref(
                          "/studio/settings",
                          cleanStudioPaths,
                        )}
                      >
                        Open Configuration
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : (
              children
            )}
          </main>
        </div>
      </div>

      {chatEnabled && miniChatEnabled && !standaloneWorkspace ? (
        <StudioMiniChat
          open={miniChatOpen}
          onOpenChange={setMiniChatOpen}
          onDisable={disableMiniChat}
          cleanStudioPaths={cleanStudioPaths}
        />
      ) : null}
      {studioConfiguration.experience.commandPalette ? (
        <StudioCommandPalette
          open={commandOpen}
          onOpenChange={setCommandOpen}
          hubs={hubs}
          cleanStudioPaths={cleanStudioPaths}
          quickActions={
            studioConfiguration.experience.contextualQuickActions
              ? quickActions
              : []
          }
        />
      ) : null}
    </div>
  );
}

function AccountMenu({ viewer }: { viewer: StudioUser }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full"
          aria-label="Open Studio account menu"
        >
          <Avatar className="size-8">
            <AvatarFallback className="bg-brand-blue text-xs text-white">
              {initials(viewer.name)}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 p-2">
        <DropdownMenuLabel className="px-2 py-2">
          <span className="block truncate text-sm font-semibold text-foreground">
            {viewer.name}
          </span>
          <span className="mt-0.5 block text-[0.68rem] font-normal capitalize text-muted-foreground">
            {viewer.role}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="px-2 py-2">
          <Link href="/studio/profile">
            <UserRound /> My profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="px-2 py-2">
          <Link href="/staff">
            <Users /> Public staff site
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="px-2 py-2">
          <PublicLink href="/">
            <ExternalLink /> View publication
          </PublicLink>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function getPrimaryAction(hub: StudioHubId, pressEnabled: boolean, itemId?: string) {
  if (itemId === "mag-engine") {
    return { label: "New magazine", href: "/studio/mag-engine" };
  }
  if (hub === "distribution" && pressEnabled) {
    return {
      label: "New release",
      href: "/studio/press-releases/new",
    };
  }
  if (hub === "njc-plus") {
    return {
      label: "New title",
      href: "/studio/njc-plus/content/new",
    };
  }
  if (hub === "overview" || hub === "editorial") {
    return {
      label: "New story",
      href: "/studio/stories/new",
    };
  }
  return null;
}

function getQuickActions(
  hubs: StudioNavigationHub[],
  pressEnabled: boolean,
) {
  const itemIds = new Set(
    hubs.flatMap((hub) => hub.items.map((item) => item.id)),
  );
  return [
    itemIds.has("stories")
      ? {
          id: "new-story",
          label: "Create a story",
          description: "Start a newsroom draft",
          href: "/studio/stories/new",
        }
      : null,
    pressEnabled && itemIds.has("press-releases")
      ? {
          id: "new-press-release",
          label: "Create a press release",
          description: "Start a release and PDF",
          href: "/studio/press-releases/new",
        }
      : null,
    itemIds.has("njc-plus-content")
      ? {
          id: "new-njc-plus",
          label: "Create NJC+ content",
          description: "Start premium video, audio, or editorial",
          href: "/studio/njc-plus/content/new",
        }
      : null,
  ].filter((action): action is NonNullable<typeof action> => action !== null);
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2);
}
