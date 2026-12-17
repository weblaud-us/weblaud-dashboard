import { TodayProvider, TodayShortcut } from "./today";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Form, Link, useLocation, useNavigation } from "react-router";
import { Dialog } from "radix-ui";
import {
  ChevronDown,
  ChevronRight,
  Ellipsis,
  ExternalLink,
  LogOut,
  Menu,
  PanelLeft,
  Settings,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  navigation,
  isCurrent,
  type Area,
  type NavGroup,
  type NavItem,
} from "~/lib/dashboard-navigation";
import type { PortalUser } from "~/lib/types";
import type { WorkContext } from "~/lib/work";
import { ThemeMenu } from "./theme";
import logo from "~/assets/weblaud-logo.svg";

function Badge({ count }: { count?: number }) {
  return count ? (
    <span className="dash-count">
      {count > 99 ? "99+" : count}
      <span className="sr-only"> pending</span>
    </span>
  ) : null;
}

function Destination({
  item,
  shortcut = false,
  close,
}: {
  item: NavItem;
  shortcut?: boolean;
  close?: () => void;
}) {
  const { pathname } = useLocation();
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      onClick={close}
      className="dash-destination"
      aria-current={isCurrent(item, pathname) ? "page" : undefined}
    >
      <Icon size={shortcut ? 20 : 17} aria-hidden />
      <span>{shortcut ? (item.short ?? item.label) : item.label}</span>
      <Badge count={item.count} />
    </Link>
  );
}

function Group({ group, close }: { group: NavGroup; close?: () => void }) {
  const { pathname } = useLocation();
  const active = group.items.some((item) => isCurrent(item, pathname));
  const [expanded, setExpanded] = useState(
    active || !["Website content", "Site settings", "Leads"].includes(group.label),
  );
  useEffect(() => {
    if (active) setExpanded(true);
  }, [active, pathname]);
  const collapsible = group.label !== "Overview" && group.label !== "Account";
  return (
    <div className="dash-group">
      {collapsible && (
        <button
          className="dash-group-title"
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {group.label}
          {!expanded && (
            <Badge count={group.items.reduce((sum, item) => sum + (item.count ?? 0), 0)} />
          )}
          <ChevronDown size={14} className={expanded ? "" : "-rotate-90"} aria-hidden />
        </button>
      )}
      {expanded &&
        group.items.map((item) => <Destination key={item.to} item={item} close={close} />)}
    </div>
  );
}

interface Props {
  area: Area;
  user: PortalUser;
  role: string;
  newHome?: boolean;
  counts: Record<string, number | undefined>;
  work: WorkContext | null;
  children: ReactNode;
  notifications?: ReactNode;
  onLogout?: () => void;
}

export function DashboardShell({
  area,
  user,
  role,
  counts,
  newHome,
  work,
  children,
  notifications,
  onLogout,
}: Props) {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash.startsWith("#record-"))
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: "center" });
  }, [pathname, hash]);
  const pending = useNavigation().state !== "idle";
  const lastTrigger = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { groups, shortcuts, home, partner } = navigation(area, user, work, counts, newHome);
  const activeGroup = groups.find((g) => g.items.some((i) => isCurrent(i, pathname)));
  const active = activeGroup?.items.find((i) => isCurrent(i, pathname));
  const admin = area === "cpadmin";
  const label = admin ? "Admin" : "Portal";
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ");
  const roleName = partner ? role + " · Partner" : role;
  const close = () => setOpen(false);

  useEffect(close, [pathname]);
  useEffect(() => {
    const desktop = matchMedia("(min-width: 1024px)");
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  function sidebar(mobile: boolean) {
    return (
      <>
        <div className="dash-brand">
          <Link to={home} onClick={close} aria-label={`WebLaud ${label} home`}>
            <img src={logo} alt="" width="110" height="24" />
            <span>{label}</span>
          </Link>
          {mobile && (
            <Dialog.Close aria-label="Close menu" className="dash-icon">
              <X size={19} />
            </Dialog.Close>
          )}
        </div>
        <nav className="dash-nav" aria-label="Main">
          {groups.map((g) => (
            <Group key={g.label} group={g} close={mobile ? close : undefined} />
          ))}
        </nav>
        {admin && (
          <div className="dash-external">
            <a href="/portal" target="_blank" rel="noreferrer">
              Client portal <ExternalLink size={14} />
            </a>
            <a href="/" target="_blank" rel="noreferrer">
              View website <ExternalLink size={14} />
            </a>
          </div>
        )}
      </>
    );
  }

  return (
    <TodayProvider area={area}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <div className="dash-shell">
          <a className="dash-skip" href="#main-content">
            Skip to content
          </a>
          {!collapsed && <aside className="dash-sidebar">{sidebar(false)}</aside>}
          <div className="min-w-0 flex-1">
            <header className="dash-header">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  className="dash-icon hidden lg:flex"
                  aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}
                  aria-expanded={!collapsed}
                  onClick={() => setCollapsed(!collapsed)}
                >
                  <PanelLeft size={18} />
                </button>
                <Dialog.Trigger
                  onClick={(event) => {
                    lastTrigger.current = event.currentTarget;
                  }}
                  className="dash-icon lg:hidden"
                  aria-label="Open menu"
                >
                  <Menu size={20} />
                </Dialog.Trigger>
                <nav className="flex min-w-0 items-center gap-2 text-sm" aria-label="Breadcrumb">
                  <Link
                    to={home}
                    className="hidden sm:block text-muted-foreground hover:text-primary"
                  >
                    {label}
                  </Link>
                  <ChevronRight
                    size={14}
                    className="hidden sm:block shrink-0 text-muted-foreground"
                  />
                  {activeGroup && activeGroup.label !== active?.label && (
                    <span className="hidden items-center gap-2 whitespace-nowrap text-muted-foreground xl:flex">
                      {activeGroup.label}
                      <ChevronRight size={14} />
                    </span>
                  )}
                  <span className="truncate font-medium">{active?.label ?? label}</span>
                </nav>
              </div>
              <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                <TodayShortcut />
                <ThemeMenu />
                {notifications}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" aria-label={`Account, ${name}`} className="dash-account">
                      <span className="dash-initials">
                        {user.firstName?.[0]}
                        {user.lastName?.[0]}
                      </span>
                      <span className="hidden sm:grid max-w-44 text-left">
                        <span className="truncate text-sm font-semibold">{name}</span>
                        <span className="truncate text-xs text-muted-foreground">{roleName}</span>
                      </span>
                      <ChevronDown size={14} className="hidden sm:block text-muted-foreground" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="break-words">
                      {name}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {roleName}
                      </span>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to={`/${area}/settings`}>
                        <Settings />
                        Settings
                      </Link>
                    </DropdownMenuItem>
                    <Form method="post" action={`/${area}`} onSubmit={onLogout}>
                      <input type="hidden" name="intent" value="logout" />
                      <DropdownMenuItem asChild>
                        <button type="submit" className="w-full">
                          <LogOut />
                          Log out
                        </button>
                      </DropdownMenuItem>
                    </Form>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {pending && (
                <div className="dash-loading" role="status">
                  <span className="sr-only">Loading</span>
                </div>
              )}
            </header>
            <main id="main-content" className="dash-main" tabIndex={-1} aria-busy={pending}>
              {children}
            </main>
          </div>
          <nav className="dash-bottom" aria-label="Shortcuts">
            {shortcuts.map((item) => (
              <Destination key={item.to} item={item} shortcut />
            ))}
            <Dialog.Trigger
              onClick={(event) => {
                lastTrigger.current = event.currentTarget;
              }}
              className="dash-destination"
              data-more={!shortcuts.some((item) => isCurrent(item, pathname))}
            >
              <Ellipsis size={20} />
              <span>More</span>
            </Dialog.Trigger>
          </nav>
          <Dialog.Portal>
            <Dialog.Overlay className="dash-scrim" />
            <Dialog.Content
              className="dash-drawer"
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                const trigger = lastTrigger.current;
                if (trigger?.offsetWidth) {
                  event.preventDefault();
                  trigger.focus({ preventScroll: true });
                }
              }}
            >
              <Dialog.Title className="sr-only">Navigation</Dialog.Title>
              {sidebar(true)}
            </Dialog.Content>
          </Dialog.Portal>
        </div>
      </Dialog.Root>
    </TodayProvider>
  );
}
