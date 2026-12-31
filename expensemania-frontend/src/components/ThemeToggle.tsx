import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { useThemeStore } from "@/stores/theme";

export function ThemeToggle({ label = "Toggle theme", className }: { label?: string; className?: string }) {
  const { resolvedTheme, toggleTheme, syncSystemTheme } = useThemeStore();
  const isDark = resolvedTheme === "dark";
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => syncSystemTheme();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [syncSystemTheme]);
  return (
    <button
      type="button"
      aria-label={label}
      title={isDark?"Switch to light theme":"Switch to dark theme"}
      aria-pressed={isDark}
      onClick={toggleTheme}
      className={cn("inline-grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring transition-colors", className)}
    >
      {isDark ? <Sun size={19} aria-hidden="true"/> : <Moon size={19} aria-hidden="true"/>}
    </button>
  );
}
