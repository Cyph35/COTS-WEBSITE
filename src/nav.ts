import { LayoutDashboard, Upload, FileVideo, MapPinned, FileText, Settings, Users, Ruler, ScrollText, Map as MapIcon, type LucideIcon } from "lucide-react";
import type { Role } from "./data/seed";

export interface NavItem { to: string; label: string; Icon: LucideIcon; built: boolean }
const o = (label: string, to: string, Icon: LucideIcon, built = false): NavItem => ({ to, label, Icon, built });

// Menus follow the paper's role matrix (Table 33). PAMO personnel, SBPS analyst and administrator are three different roles.
export const NAV: Record<Role, NavItem[]> = {
  pamo: [o("Overview", "/", LayoutDashboard, true), o("Upload survey", "/upload", Upload, true), o("Surveys", "/surveys", FileVideo, true), o("Site levels", "/levels", MapPinned, true), o("Reports", "/reports", FileText, true)],
  analyst: [o("Overview", "/", LayoutDashboard, true), o("Upload survey", "/upload", Upload, true), o("Surveys", "/surveys", FileVideo, true), o("Site levels", "/levels", MapPinned, true), o("Reports", "/reports", FileText, true), o("Settings", "/settings", Settings, true)],
  admin: [o("Overview", "/", LayoutDashboard, true), o("Surveys", "/surveys", FileVideo, true), o("Site levels", "/levels", MapPinned, true), o("Reports", "/reports", FileText, true), o("Accounts", "/accounts", Users, true), o("Audit log", "/audit", ScrollText, true), o("Sites and areas", "/sites", MapIcon, true), o("Height presets", "/presets", Ruler, true)],
  volunteer: [o("Open areas", "/", MapIcon, true), o("New report", "/new", Upload, true), o("My reports", "/mine", FileVideo, true)],
};
export const ROLE_LABEL: Record<Role, string> = { pamo: "PAMO personnel", analyst: "SBPS analyst", admin: "Administrator", volunteer: "Volunteer" };
