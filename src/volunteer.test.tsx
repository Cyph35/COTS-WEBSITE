import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { SURVEYS } from "./data/seed";
import { addSurvey, areas, auditLog, generateReports, initStore, reviewSurvey, setStatus, setTrained, surveys, users } from "./store";

vi.mock("./LevelMap", () => ({ default: () => null, addBasemap: () => {} }));
const as = (u: string) => localStorage.setItem("cw_user", u);
beforeEach(async () => {
  window.matchMedia = () => ({ matches: true }) as MediaQueryList;
  URL.createObjectURL = () => "blob:x"; URL.revokeObjectURL = () => {};
  localStorage.clear(); await initStore(); as("volunteer1");
});
const idOf = (username: string) => users().find((u) => u.username === username)!.id;
const go = (path: string) => { window.history.pushState({}, "", path); return render(<App />); };
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const untrain = () => { as("admin1"); setTrained(idOf("volunteer1"), false); as("volunteer1"); };

test("start page lists only Open areas, with the announcement, and opens the form on that area", async () => {
  localStorage.setItem("cw_areas", JSON.stringify(areas().map((a) => (a.id === "a1" ? { ...a, announcement: "Please film the north side.", closes: "2027-01-31" } : a))));
  go("/");
  expect(await screen.findByRole("heading", { name: "Open areas" })).toBeTruthy();
  expect(screen.getByText("Please film the north side.")).toBeTruthy();
  expect(screen.getByText(/Until 2027-01-31/)).toBeTruthy();
  expect(screen.queryByText("Site F (demo)")).toBeNull(); // closed
  expect(screen.queryByText(/Outbreak/)).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "New report here: Site A (demo)" }));
  expect((screen.getByLabelText(/^Survey area/) as HTMLSelectElement).value).toBe("a1");
});

test("a closed area in the link is not preselected", async () => {
  go("/new?area=a6");
  expect((await screen.findByLabelText(/^Survey area/) as HTMLSelectElement).value).toBe("");
});

const sendWithLength = async () => {
  go("/new?area=a1");
  expect(await screen.findByRole("heading", { name: "New report" })).toBeTruthy();
  expect(screen.queryByLabelText(/^Who recorded/)).toBeNull(); // the account decides, not the form
  type(/^Start time/, "08:30"); type(/^How filmed/, "tow"); type(/shallowest/i, "3"); type(/deepest/i, "9");
  fireEvent.click(screen.getByLabelText("I know the path length"));
  type(/^Path length/, "150");
  fireEvent.change(document.querySelector('input[accept*="video"]')!, { target: { files: [new File(["x"], "dive.mp4", { type: "video/mp4" })] } });
  await waitFor(() => expect(screen.queryByText("Reading file…")).toBeNull(), { timeout: 10000 });
  fireEvent.click(screen.getByRole("button", { name: /upload and analyze/i }));
  await screen.findByRole("heading", { name: "Survey sv12" });
  return surveys().at(-1)!;
};

test("trained volunteer: a known path length gives tier B, optional details may stay empty", async () => {
  const s = await sendWithLength();
  expect(s).toMatchObject({ tier: "B", source: "volunteer", reporter: "Volunteer Diver (demo)", uploadedBy: "volunteer1", status: "Uploaded" });
  expect(s.details!.secchiM).toBeUndefined();
  expect(s.details!.visibilityM).toBeUndefined();
  expect(screen.queryByText(/undefined|NaN/)).toBeNull();
}, 15000);

test("untrained volunteer: the same report is capped at tier C", async () => {
  untrain();
  const s = await sendWithLength();
  expect(s).toMatchObject({ tier: "C", source: "public" });
}, 15000);

test("the form tells an untrained volunteer why the report stays at tier C", async () => {
  untrain();
  go("/new");
  expect(await screen.findByText(/not marked as trained/)).toBeTruthy();
});

test("the store caps an untrained volunteer's report at tier C and always records the real uploader", () => {
  const { id: _id, ...row } = { ...SURVEYS[0], tier: "B" as const, status: "Uploaded" as const, source: "sbps" as const };
  untrain();
  expect(addSurvey(row)).toMatchObject({ tier: "C", source: "public" });
  expect(addSurvey({ ...row, uploadedBy: "pamo1" }).uploadedBy).toBe("volunteer1");
});

test("My reports lists only the volunteer's own uploads and only their areas", async () => {
  go("/mine");
  expect(await screen.findByRole("heading", { name: "My reports" })).toBeTruthy();
  expect(screen.getAllByRole("link", { name: /^sv/ }).map((l) => l.textContent)).toEqual(["sv10", "sv04"]);
  expect([...(screen.getByLabelText("Site") as HTMLSelectElement).options].map((o) => o.textContent)).toEqual(["All sites", "Site B (demo)", "Site E (demo)"]);
});

test.each(["/surveys/sv08", "/surveys/sv08/report", "/surveys/nope"])("a volunteer cannot open %s", async (path) => {
  go(path);
  expect(await screen.findByText(/not one of your reports/)).toBeTruthy();
});
test.each(["/surveys", "/levels", "/reports", "/upload", "/surveys/sv04/draft"])("a volunteer has no access to %s", async (path) => {
  go(path);
  expect(await screen.findByText("Your role does not have access to this page.")).toBeTruthy();
});
test("a volunteer opens their own survey, without review or Draft buttons", async () => {
  go("/surveys/sv10");
  expect(await screen.findByRole("heading", { name: "Survey sv10" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Approve|Reject|Draft/ })).toBeNull();
});

test("admin marks a volunteer as trained and removes the mark; logged; nobody else can", () => {
  const maria = idOf("maria.santos");
  expect(() => setTrained(maria, true)).toThrow(/administrator/);
  as("admin1");
  expect(() => setTrained(maria, true)).toThrow(/active volunteer/); // still pending
  expect(() => setTrained(idOf("pamo1"), false)).toThrow(/active volunteer/);
  setStatus(maria, "approved");
  setTrained(maria, true);
  expect(users().find((u) => u.id === maria)!.trained).toBe(true);
  expect(auditLog()[0]).toMatchObject({ action: "Volunteer marked as trained", target: "maria.santos" });
  setTrained(maria, false);
  expect(auditLog()[0].action).toBe("Trained mark removed");
});

test("the Accounts page has the trained button for active volunteers only", async () => {
  as("admin1");
  go("/accounts");
  fireEvent.click(await screen.findByRole("button", { name: "Remove trained mark: Volunteer Diver (demo)" }));
  expect(users().find((u) => u.username === "volunteer1")!.trained).toBe(false);
  expect(screen.getByRole("button", { name: "Mark as trained: Volunteer Diver (demo)" })).toBeTruthy();
  expect(screen.getAllByRole("button", { name: /trained/ })).toHaveLength(1);
});

test("a volunteer's report leaves out the site level and rank, which pool other people's surveys; staff still see them", async () => {
  const list = surveys();
  localStorage.setItem("cw_surveys", JSON.stringify(list.map((s) => (s.id === "sv08" ? { ...s, uploadedBy: "volunteer1" } : s))));
  as("analyst1"); reviewSurvey("sv08", "Approved", ""); generateReports("sv08");
  as("volunteer1");
  const { unmount } = go("/surveys/sv08/report");
  expect(await screen.findByText("COTS counted")).toBeTruthy();
  expect(screen.queryByText("Site level")).toBeNull();
  expect(screen.queryByText("Removal priority rank (%)")).toBeNull();
  let csv = "";
  URL.createObjectURL = (b) => { csv = (b as Blob).size + ""; return "blob:x"; };
  fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
  const own = Number(csv);
  unmount();
  as("analyst1");
  go("/surveys/sv08/report");
  expect(await screen.findByText("Site level")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
  expect(Number(csv)).toBeGreaterThan(own); // the same rows are left out of the volunteer's CSV
});

test("losing the trained mark while the form is open: the report is saved as a tier C public report", async () => {
  go("/new?area=a1");
  await screen.findByRole("heading", { name: "New report" });
  type(/^Start time/, "08:30"); type(/^How filmed/, "tow"); type(/shallowest/i, "3"); type(/deepest/i, "9");
  fireEvent.click(screen.getByLabelText("I know the path length"));
  type(/^Path length/, "150");
  fireEvent.change(document.querySelector('input[accept*="video"]')!, { target: { files: [new File(["x"], "dive.mp4", { type: "video/mp4" })] } });
  await waitFor(() => expect(screen.queryByText("Reading file…")).toBeNull(), { timeout: 10000 });
  expect(screen.queryByText("Tier C · Counts only")).toBeNull(); // the form still shows the trained result
  untrain();
  fireEvent.click(screen.getByRole("button", { name: /upload and analyze/i }));
  await screen.findByRole("heading", { name: "Survey sv12" });
  expect(surveys().at(-1)!).toMatchObject({ tier: "C", source: "public", uploadedBy: "volunteer1" });
  expect(surveys().at(-1)!.details!.sourceKind).toBe("public"); // the stale form said trained_volunteer
}, 15000);

test("volunteers have no Save as draft: they cannot add the video later", async () => {
  go("/new");
  await screen.findByRole("heading", { name: "New report" });
  expect(screen.queryByRole("button", { name: "Save as draft" })).toBeNull();
});

test("demo surveys saved by an older version get their uploader", async () => {
  localStorage.setItem("cw_surveys", JSON.stringify(SURVEYS.map(({ uploadedBy: _u, ...s }) => s)));
  await initStore();
  expect(surveys().find((s) => s.id === "sv10")!.uploadedBy).toBe("volunteer1");
});
