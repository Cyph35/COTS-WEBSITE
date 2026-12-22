import { useEffect, useState } from "react";
import ChangePassword from "./pages/ChangePassword";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { needsFirstAdmin, surveys, users } from "./store";
import FirstAdmin from "./pages/FirstAdmin";
import { AuthProvider, useAuth } from "./auth";
import Layout from "./Layout";
import Login from "./pages/Login";
import Overview from "./pages/pamo/Overview";
import UploadSurvey from "./pages/pamo/UploadSurvey";
import SurveyPage from "./pages/SurveyPage";
import DraftPage from "./pages/DraftPage";
import ReportPage from "./pages/ReportPage";
import Areas from "./pages/admin/Areas";
import Presets from "./pages/admin/Presets";
import AreaReports, { AreaReportView } from "./pages/analyst/AreaReports";
import Surveys from "./pages/Surveys";
import OpenAreas from "./pages/OpenAreas";
import SiteLevels from "./pages/SiteLevels";
import Accounts from "./pages/admin/Accounts";
import Settings from "./pages/analyst/Settings";
import AuditLog from "./pages/admin/AuditLog";
import type { Role } from "./data/seed";
import { useAuth as useRole } from "./auth";

function Home() {
  return useRole().user?.role === "volunteer" ? <OpenAreas /> : <Overview />;
}

// No administrator yet: nothing else is reachable until one is created. useAuth re-renders this after sign-in.
function FirstRun({ children }: { children: React.ReactNode }) {
  useAuth();
  return needsFirstAdmin() ? <FirstAdmin /> : <>{children}</>;
}
// Re-reads the account on every page change, so a user deactivated while signed in is signed out.
function Private({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  useLocation();
  const [, refresh] = useState(0);
  const me = user && users().find((u) => u.id === user.id && u.status === "approved");
  useEffect(() => { if (user && !me) logout(); }, [user, me, logout]);
  if (me?.mustChange) return <ChangePassword onDone={() => refresh((n) => n + 1)} />;
  return me ? <>{children}</> : user ? null : <Navigate to="/login" replace />;
}
function Allow({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user } = useAuth();
  return user && roles.includes(user.role) ? <>{children}</> : <p className="text-muted">Your role does not have access to this page.</p>;
}
// Table 33: a volunteer sees only the surveys they uploaded. Same message for a missing survey, so ids reveal nothing.
function OwnIfVolunteer({ children }: { children: React.ReactNode }) {
  const { user } = useAuth(), { id } = useParams();
  if (user?.role === "volunteer" && surveys().find((s) => s.id === id)?.uploadedBy !== user.username)
    return <p>This is not one of your reports. <Link className="text-brand underline" to="/mine">Back to My reports</Link></p>;
  return <>{children}</>;
}
export default function App() {
  return (
    <AuthProvider><BrowserRouter basename={import.meta.env.BASE_URL}><FirstRun><Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Private><Layout /></Private>}>
        <Route path="/" element={<Home />} />
        <Route path="/upload" element={<Allow roles={["pamo", "analyst"]}><UploadSurvey /></Allow>} />
        <Route path="/new" element={<Allow roles={["volunteer"]}><UploadSurvey /></Allow>} />
        <Route path="/mine" element={<Allow roles={["volunteer"]}><Surveys mine /></Allow>} />
        <Route path="/surveys" element={<Allow roles={["pamo", "analyst", "admin"]}><Surveys /></Allow>} />
        <Route path="/levels" element={<Allow roles={["pamo", "analyst", "admin"]}><SiteLevels /></Allow>} />
        <Route path="/settings" element={<Allow roles={["analyst"]}><Settings /></Allow>} />
        <Route path="/audit" element={<Allow roles={["admin"]}><AuditLog /></Allow>} />
        <Route path="/accounts" element={<Allow roles={["admin"]}><Accounts /></Allow>} />
        <Route path="/sites" element={<Allow roles={["admin"]}><Areas /></Allow>} />
        <Route path="/presets" element={<Allow roles={["admin"]}><Presets /></Allow>} />
        <Route path="/reports" element={<Allow roles={["pamo", "analyst", "admin"]}><AreaReports /></Allow>} />
        <Route path="/reports/:rid" element={<Allow roles={["pamo", "analyst", "admin"]}><AreaReportView /></Allow>} />
        <Route path="/surveys/:id/report" element={<OwnIfVolunteer><ReportPage /></OwnIfVolunteer>} />
        <Route path="/surveys/:id/draft" element={<Allow roles={["pamo", "analyst"]}><DraftPage /></Allow>} />
        <Route path="/surveys/:id" element={<OwnIfVolunteer><SurveyPage /></OwnIfVolunteer>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></FirstRun></BrowserRouter></AuthProvider>
  );
}
