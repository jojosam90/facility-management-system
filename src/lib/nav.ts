import {
  Activity,
  BarChart3,
  BedDouble,
  BookOpenCheck,
  Bot,
  Cpu,
  Droplets,
  FileText,
  Gauge,
  LayoutDashboard,
  Settings,
  Sparkles,
  SunMedium,
  Recycle,
  Users,
  Zap,
} from "lucide-react";

/** Version 3.0 menu: simple, management-focused. */
export const NAV = [
  { group: "Overview", href: "/", label: "Overview", icon: LayoutDashboard, mobile: true },
  { group: "Resources", href: "/energy", label: "Energy & carbon", icon: Zap, mobile: true },
  { group: "Resources", href: "/water", label: "Water", icon: Droplets, mobile: true },
  { group: "Resources", href: "/waste", label: "Waste", icon: Recycle, mobile: false },
  { group: "People", href: "/guests", label: "Guests & visitors", icon: Users, mobile: true },
  { group: "Report", href: "/report", label: "Green Plan report", icon: FileText, mobile: false },
  { group: "Report", href: "/settings", label: "Settings", icon: Settings, mobile: false },
] as const;

/** Version 2.0 menu. Routes live under /v2. */
export const NAV_V2 = [
  { group: "Monitor", href: "/v2", label: "Overview", icon: LayoutDashboard, mobile: true },
  { group: "Monitor", href: "/v2/live", label: "Live monitor", icon: Activity, mobile: true },
  { group: "Monitor", href: "/v2/rooms", label: "Rooms & floors", icon: BedDouble, mobile: true },
  { group: "Monitor", href: "/v2/water", label: "Water", icon: Droplets, mobile: false },
  { group: "Monitor", href: "/v2/energy-mix", label: "Energy mix", icon: SunMedium, mobile: false },
  { group: "Analyse", href: "/v2/analysis", label: "Consumption", icon: BarChart3, mobile: false },
  { group: "Analyse", href: "/v2/metering", label: "Metering coverage", icon: Gauge, mobile: false },
  { group: "Analyse", href: "/v2/reports", label: "Reports", icon: FileText, mobile: false },
  { group: "Act", href: "/v2/agent", label: "AI agent", icon: Bot, mobile: true },
  { group: "Setup", href: "/v2/devices", label: "Devices", icon: Cpu, mobile: false },
  { group: "Setup", href: "/v2/dictionary", label: "Data dictionary", icon: BookOpenCheck, mobile: false },
  { group: "Setup", href: "/v2/settings", label: "Settings", icon: Settings, mobile: false },
] as const;

/** Version 1.0 menu (kept so the two versions can be compared). Routes live under /v1. */
export const NAV_V1 = [
  { group: "Monitor", href: "/v1", label: "Overview", icon: LayoutDashboard, mobile: true },
  { group: "Monitor", href: "/v1/live", label: "Live monitor", icon: Activity, mobile: true },
  { group: "Monitor", href: "/v1/rooms", label: "Rooms & floors", icon: BedDouble, mobile: true },
  { group: "Monitor", href: "/v1/water", label: "Water", icon: Droplets, mobile: false },
  { group: "Analyse", href: "/v1/analysis", label: "Consumption", icon: BarChart3, mobile: false },
  { group: "Analyse", href: "/v1/reports", label: "Reports", icon: FileText, mobile: false },
  { group: "Act", href: "/v1/workflows", label: "AI workflow", icon: Sparkles, mobile: true },
  { group: "Setup", href: "/v1/devices", label: "Devices", icon: Cpu, mobile: false },
  { group: "Setup", href: "/v1/settings", label: "Settings", icon: Settings, mobile: false },
] as const;
