import {
  BookOpen,
  ChartLine,
  ClipboardList,
  Flame,
  GraduationCap,
  Home,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";

import { useApp } from "../lib/app-context";
import { IS_LOCAL } from "../lib/runtime";
import { initials, pct } from "../lib/utils";
import { PAGES, SearchPalette } from "./SearchPalette";
import { ProgressRing } from "./ProgressRing";

const NAV_GROUPS = [
  {
    label: "学习",
    items: [
      { path: "/", title: "学习台", icon: Home },
      { path: "/study", title: "新学", icon: GraduationCap },
      { path: "/review", title: "复习", icon: RotateCcw },
      { path: "/quiz", title: "小测", icon: ClipboardList },
    ],
  },
  {
    label: "语料",
    items: [
      { path: "/vocabulary", title: "词库", icon: BookOpen },
      { path: "/stats", title: "学习统计", icon: ChartLine },
    ],
  },
  {
    label: "工具",
    items: [
      { path: "/tutor", title: "AI 老师", icon: Sparkles },
      { path: "/settings", title: "设置", icon: Settings },
    ],
  },
];

const MOBILE_NAV = [
  { path: "/", title: "学习台", icon: Home },
  { path: "/vocabulary", title: "词库", icon: BookOpen },
  { path: "/study", title: "新学", icon: GraduationCap },
  { path: "/review", title: "复习", icon: RotateCcw },
  { path: "/settings", title: "设置", icon: Settings },
];

function pageFor(pathname: string) {
  if (pathname === "/") return PAGES[0];
  const found = PAGES.find((page) => page.path !== "/" && pathname.startsWith(page.path));
  return found || PAGES[0];
}

export function Layout() {
  const { dashboard, settings, theme, toggleTheme } = useApp();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("kotoba.sidebar") === "1";
    } catch {
      return false;
    }
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const page = pageFor(location.pathname);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.title = `${page.title} · Kotoba 言葉`;
  }, [page.title]);

  useEffect(() => {
    try {
      localStorage.setItem("kotoba.sidebar", collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  const goal = useMemo(() => {
    const dailyNew = dashboard?.plan.dailyNew || Number(settings["study.dailyNew"]) || 20;
    const today = dashboard?.plan.newToday ?? 0;
    return { value: pct(today, dailyNew), today, dailyNew };
  }, [dashboard, settings]);

  const streak = dashboard?.streak ?? 0;
  const reduceMotion = Boolean(settings["display.reduceMotion"]);

  return (
    <div className="shell">
      {!reduceMotion ? (
        <div className="petals" aria-hidden="true">
          {Array.from({ length: 7 }).map((_, index) => (
            <span className="petal" key={index} />
          ))}
        </div>
      ) : null}

      <aside className={`sidebar${collapsed ? " collapsed" : ""}`}>
        <div className="side-brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 3c1.6 2.2 2.4 4.1 2.4 5.7 0 1.8-1 3.1-2.4 4.3-1.4-1.2-2.4-2.5-2.4-4.3C9.6 7.1 10.4 5.2 12 3Z"
                fill="currentColor"
                opacity=".9"
              />
              <path
                d="M12 13.2c3.4-1.2 6.2-.4 8.2 1.5-1.9 2-4.6 2.8-7.2 1.4-.6-.3-1-.9-1-1.6v-1.3Z"
                fill="currentColor"
                opacity=".62"
              />
              <path
                d="M12 13.2c-3.4-1.2-6.2-.4-8.2 1.5 1.9 2 4.6 2.8 7.2 1.4.6-.3 1-.9 1-1.6v-1.3Z"
                fill="currentColor"
                opacity=".8"
              />
            </svg>
          </span>
          <div className="brand-text">
            <div className="brand-name">言葉 Kotoba</div>
            <div className="brand-sub">JLPT STUDY ROOM</div>
          </div>
          <button
            type="button"
            className="collapse-btn"
            onClick={() => setCollapsed((current) => !current)}
            aria-label={collapsed ? "展开侧栏" : "折叠侧栏"}
            aria-expanded={!collapsed}
            title={collapsed ? "展开侧栏" : "折叠侧栏"}
          >
            {collapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
          </button>
        </div>

        <nav className="side-nav">
          {NAV_GROUPS.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/"}
                    className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
                    title={collapsed ? item.title : undefined}
                  >
                    <span className="nav-icon">
                      <Icon size={18} strokeWidth={1.9} />
                    </span>
                    <span className="nav-text">{item.title}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="side-foot">
          <div className="side-goal" title={`今日新词 ${goal.today} / ${goal.dailyNew}`}>
            <ProgressRing value={goal.value} size={42} stroke={4.5} label={`${goal.today}`} />
            <div className="side-goal-text">
              <b>今日新词</b>
              <span>
                {goal.today} / {goal.dailyNew} 个
              </span>
            </div>
          </div>
        </div>
      </aside>

      <div className="content">
        <header className={`topbar${scrolled ? " scrolled" : ""}`}>
          <div className="topbar-left">
            <span className="page-kicker">{page.kicker}</span>
            <h1 className="page-title">{page.title}</h1>
          </div>
          <div className="topbar-right">
            <button type="button" className="search-trigger" onClick={() => setSearchOpen(true)}>
              <Search size={15} />
              <span>搜索词汇与页面</span>
              <span className="kbd">Ctrl K</span>
            </button>
            <span className="streak-pill" title="连续学习天数">
              <Flame size={14} />
              连续 {streak} 天
            </span>
            {IS_LOCAL ? (
              <span className="badge soft" title="离线安装版：数据保存在本机，不依赖服务器">
                离线版
              </span>
            ) : null}
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="切换主题" title="切换深浅色">
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <div className="avatar" title={settings["profile.name"] || "学习者"}>
              {initials(settings["profile.name"])}
            </div>
          </div>
        </header>

        <main className="main">
          <Outlet />
        </main>
      </div>

      <nav className="mobile-nav" aria-label="主导航">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <Icon size={19} strokeWidth={1.9} />
              <span>{item.title}</span>
            </NavLink>
          );
        })}
      </nav>

      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
