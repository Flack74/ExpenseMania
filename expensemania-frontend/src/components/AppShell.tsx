import { BarChart3, FolderKanban, History, LayoutDashboard, LogOut, MoreHorizontal, Settings, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuthStore } from "@/stores/auth";

const routes: {to:string; label:string; short:string; icon:LucideIcon}[] = [
  {to:"/",label:"Overview",short:"Home",icon:LayoutDashboard},
  {to:"/history",label:"Transactions",short:"Expenses",icon:History},
  {to:"/income",label:"Income",short:"Income",icon:TrendingUp},
  {to:"/analytics",label:"Analytics",short:"Analytics",icon:BarChart3},
  {to:"/categories",label:"Categories",short:"Categories",icon:FolderKanban},
  {to:"/settings",label:"Settings",short:"Settings",icon:Settings},
];

export function AppShell({eyebrow,title,actions,children}:{eyebrow:string;title:string;actions?:ReactNode;children:ReactNode}) {
  const user=useAuthStore(s=>s.user),logout=useAuthStore(s=>s.logout);
  const location=useLocation(),moreActive=routes.slice(4).some(r=>location.pathname===r.to);
  async function handleLogout(){try{await logout();toast.success("Signed out");}catch{toast.error("Unable to sign out. Try again.");}}
  return (
    <div className="finance-shell min-h-[100svh] bg-background text-foreground">
      <a href="#page-content" className="sr-only focus:not-sr-only focus:fixed focus:z-[100] focus:top-2 focus:left-2 focus:bg-card focus:p-3">Skip to content</a>
      <aside className="finance-sidebar hidden lg:flex" aria-label="Main navigation">
        <Link to="/" className="finance-brand">
          <span className="finance-mark"><Wallet aria-hidden="true" size={22} strokeWidth={1.9}/></span>
          <div><span className="finance-brand-name">ExpenseMania<span>.</span></span><small>PERSONAL FINANCE</small></div>
        </Link>
        <p className="finance-nav-label">WORKSPACE</p>
        <nav aria-label="Workspace" className="finance-nav">
          {routes.slice(0,5).map(({to,label,icon:Icon})=><NavLink end={to==="/"} to={to} key={to} className={({isActive})=>isActive?"finance-nav-link is-active":"finance-nav-link"}><Icon size={18} aria-hidden="true"/><span>{label}</span></NavLink>)}
          {routes.slice(5).map(({to,label,icon:Icon})=><NavLink end to={to} key={to} className={({isActive})=>isActive?"finance-nav-link is-active":"finance-nav-link"}><Icon size={18} aria-hidden="true"/><span>{label}</span></NavLink>)}
        </nav>
        <div className="mt-auto finance-sidebar-foot"><span>Know where your money goes.</span><small>Private workspace · {user?.currencyPreference||"INR"}</small></div>
      </aside>
      <div className="finance-workspace">
        <header className="finance-topbar">
          <div className="min-w-0"><p className="finance-eyebrow">{eyebrow}</p><h1 className="finance-page-title">{title}</h1></div>
          <div className="finance-top-actions">{actions}<ThemeToggle className="finance-theme"/>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><button type="button" className="finance-avatar" aria-label="Open profile menu"><ProfileAvatar user={user} className="h-full w-full rounded-[7px] text-sm"/></button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-w-[min(90vw,16rem)] w-56">
                <DropdownMenuLabel><span className="block truncate">{user?.name||"ExpenseMania"}</span><span className="block truncate text-xs font-normal text-muted-foreground">{user?.email}</span></DropdownMenuLabel>
                <DropdownMenuSeparator/><DropdownMenuItem asChild><Link to="/settings"><Settings className="mr-2 h-4 w-4"/> Settings</Link></DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogout}><LogOut className="mr-2 h-4 w-4"/> Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main id="page-content" tabIndex={-1} className="finance-main">{children}</main>
      </div>
      <nav className="finance-mobile-nav lg:hidden" aria-label="Mobile navigation">
        {routes.slice(0,4).map(({to,short,icon:Icon})=><NavLink end={to==="/"} to={to} key={to} className={({isActive})=>isActive?"finance-tab is-active":"finance-tab"}><Icon size={20} aria-hidden="true"/><span>{short}</span></NavLink>)}
        <DropdownMenu>
          <DropdownMenuTrigger asChild><button type="button" className={moreActive?"finance-tab is-active":"finance-tab"} aria-label="More navigation"><MoreHorizontal size={21} aria-hidden="true"/><span>More</span></button></DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" sideOffset={9} className="w-48">
            {routes.slice(4).map(({to,label,icon:Icon})=><DropdownMenuItem key={to} asChild><Link to={to}><Icon size={17} className="mr-2"/> {label}</Link></DropdownMenuItem>)}
            <DropdownMenuSeparator/><DropdownMenuItem onClick={handleLogout}><LogOut size={17} className="mr-2"/> Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
    </div>
  );
}
