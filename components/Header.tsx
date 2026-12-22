"use client";
import Mark from "./Mark";

import { useState, useEffect } from "react";
import { Key, Sun, Moon, LogOut, PanelLeftClose, PanelLeft, Search, RefreshCw } from "lucide-react";
import Link from "next/link";

type HeaderProps = {
  apiKey: string;
  validatedApiKey?: string;
  onSearch?: () => void;
  onRefresh?: () => void;
  onApiKeyChange: (key: string) => void;
  onApiKeyCommit?: (key: string) => void;
  onSignOut: () => void;
  onToggleSidebar?: () => void;
  sidebarCollapsed?: boolean;
  onThemeChange?: (theme: string) => void;
};

export default function Header({
  apiKey,
  validatedApiKey,
  onSearch,
  onRefresh,
  onApiKeyChange,
  onApiKeyCommit,
  onSignOut,
  onToggleSidebar,
  sidebarCollapsed,
  onThemeChange,
}: HeaderProps) {
  const [showKey, setShowKey] = useState(false);
  const [isDark, setIsDark] = useState(false);

  // Initialize theme
  useEffect(() => {
    if (typeof document !== "undefined") {
      const observer = new MutationObserver(() => setIsDark(document.documentElement.classList.contains("dark")));
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      const frame = requestAnimationFrame(() => setIsDark(document.documentElement.classList.contains("dark")));
      return () => { observer.disconnect(); cancelAnimationFrame(frame); };
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    const themeName = next ? "dark" : "light";
    if (next) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    try { localStorage.setItem("findash-theme", themeName); } catch { /* unavailable */ }
    onThemeChange?.(themeName);
  };

  return (
    <header className="sticky top-0 z-40 h-[60px] border-b border-[var(--border)] bg-[var(--bg-card)]">
      <div className="flex h-full w-full items-center justify-between gap-4 px-4">
        {/* Left: Sidebar toggle + Logo */}
        <div className="flex items-center gap-2">
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              className="hidden md:flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? (
                <PanelLeft className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
          <div className="flex items-center gap-2">
            <Mark size={29}/>
            <span className="hidden sm:inline text-sm font-semibold text-[var(--text-primary)]">
              FinDash
            </span>
          </div>
          <Link href="/?account=1" className="text-xs text-[var(--accent-blue)]">Research</Link>
        </div>

        {/* Right: API key, theme, sign out */}
        <div className="flex items-center gap-2">
          <button onClick={onSearch} aria-label="Search stocks" title="Search stocks (Ctrl/⌘ K)" className="p-2"><Search className="h-4 w-4" /></button>
          <button onClick={onRefresh} aria-label="Refresh market data" className="p-2"><RefreshCw className="h-4 w-4" /></button>
          {/* API Key input */}
          <div className="relative">
            <button aria-label="Market connection" className="flex gap-1 items-center p-2 text-xs" onClick={()=>setShowKey(!showKey)}><Key size={15}/><span className="hidden sm:inline">{validatedApiKey?"Connected":"Connect"}</span></button>
            {showKey&&<div className="absolute right-0 top-10 w-56 p-3 border rounded-xl bg-[var(--bg-card)] shadow-lg text-sm">
              <p>Optional Finnhub quotes</p>
              <input className="w-full my-3 border rounded p-1" type="password" aria-label="Finnhub API key" placeholder="Personal key" value={apiKey} onChange={e=>onApiKeyChange(e.target.value)}/>
              <button disabled={!apiKey.trim()} onClick={()=>{onApiKeyCommit?.(apiKey);setShowKey(false)}}>Connect</button>
              {validatedApiKey&&<button className="ml-3" onClick={()=>{onApiKeyCommit?.("");setShowKey(false)}}>Disconnect</button>}
            </div>}
          </div>
          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-active)] hover:text-[var(--text-primary)]"
          >
            {isDark ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {/* Sign out */}
          <button
            onClick={onSignOut}
            aria-label="Sign out"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-red)] hover:text-[var(--accent-red)]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
