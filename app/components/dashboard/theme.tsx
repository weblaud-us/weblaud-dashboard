import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { Toaster } from "~/components/ui/sonner";
import { Monitor, Moon, Sun } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  parseChoice,
  readChoice,
  resolveTheme,
  storageKey,
  type ThemeChoice,
} from "~/lib/dashboard-theme";

const ThemeContext = createContext<{ choice: ThemeChoice; change: (value: string) => void }>({
  choice: "system",
  change: () => {},
});

export function DashboardTheme({ active, children }: { active: boolean; children: ReactNode }) {
  const [choice, setChoice] = useState<ThemeChoice | null>(null);

  useLayoutEffect(() => {
    function update(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setChoice(readChoice());
    }
    setChoice(readChoice());
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);

  useLayoutEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const theme = active ? resolveTheme(choice ?? readChoice(), media.matches) : "dark";
      document.documentElement.dataset.theme = theme;
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", active ? (theme === "light" ? "#f5f7fb" : "#0d1421") : "#000000");
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [active, choice]);

  function change(value: string) {
    try {
      localStorage.setItem(storageKey, value);
    } catch {
      /* The choice still lasts for this session. */
    }
    setChoice(parseChoice(value));
  }
  return (
    <ThemeContext.Provider value={{ choice: choice ?? "system", change }}>
      {children}
      <Toaster theme={active ? (choice ?? "system") : "dark"} />
    </ThemeContext.Provider>
  );
}

const options = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
] as const;

export function ThemeMenu() {
  const { choice, change } = useContext(ThemeContext);
  const Icon = options.find((option) => option.value === choice)!.icon;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="dash-icon"
          aria-label={`Appearance, ${choice}`}
          title="Appearance"
        >
          <Icon size={18} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={choice} onValueChange={change}>
          {options.map(({ value, label, icon: ItemIcon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <ItemIcon size={16} />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
