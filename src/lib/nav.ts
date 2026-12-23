import {
  Activity,
  BarChart3,
  BedDouble,
  Cpu,
  Droplets,
  FileText,
  LayoutDashboard,
  Settings,
  Sparkles,
} from "lucide-react";

export const NAV = [
  { group: "Monitor", href: "/", label: "Overview", icon: LayoutDashboard, mobile: true },
  { group: "Monitor", href: "/live", label: "Live monitor", icon: Activity, mobile: true },
  { group: "Monitor", href: "/rooms", label: "Rooms & floors", icon: BedDouble, mobile: true },
  { group: "Monitor", href: "/water", label: "Water", icon: Droplets, mobile: false },
  { group: "Analyse", href: "/analysis", label: "Consumption", icon: BarChart3, mobile: false },
  { group: "Analyse", href: "/reports", label: "Reports", icon: FileText, mobile: false },
  { group: "Act", href: "/workflows", label: "AI workflow", icon: Sparkles, mobile: true },
  { group: "Setup", href: "/devices", label: "Devices", icon: Cpu, mobile: false },
  { group: "Setup", href: "/settings", label: "Settings", icon: Settings, mobile: false },
] as const;
