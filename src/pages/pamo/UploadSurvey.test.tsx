import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../../auth";
import { areas as areasOf, initStore, presets, surveys } from "../../store";
import UploadSurvey from "./UploadSurvey";

const gpx = `<gpx><trk><trkseg><trkpt lat="5.9" lon="125.1"><time>2026-12-01T01:00:00Z</time></trkpt><trkpt lat="5.9009" lon="125.1"><time>2026-12-01T01:01:00Z</time></trkpt></trkseg></trk></gpx>`;

beforeEach(async () => {
  localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "pamo1");
  URL.createObjectURL = () => "blob:x"; URL.revokeObjectURL = () => {};
});
const mount = () => render(<AuthProvider><MemoryRouter initialEntries={["/upload"]}><Routes>
  <Route path="/upload" element={<UploadSurvey />} /><Route path="/surveys/:id" element={<p>saved page</p>} /></Routes></MemoryRouter></AuthProvider>);
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

test("shows errors and saves nothing when the form is empty", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: /upload and analyze/i }));
  expect((await screen.findAllByRole("alert")).length).toBeGreaterThan(3);
  expect(surveys().length).toBe(11);
});

test("a complete upload with GPX and a preset is saved as tier A, status Uploaded", async () => {
  mount();
  type(/^Start time/, "08:30"); type(/^How filmed/, "tow"); type(/survey area/i, "a1"); type(/secchi/i, "8"); type(/horizontal visibility/i, "10"); type(/^Depth \(m\)/, "6"); type(/shallowest/i, "3"); type(/deepest/i, "9"); type(/planned number/i, "20");
  fireEvent.change(document.querySelector('input[accept*="video"]')!, { target: { files: [new File(["x"], "GH010042.MP4", { type: "video/mp4" })] } });
  fireEvent.change(document.querySelector('input[accept*=".gpx"]')!, { target: { files: [new File([gpx], "tow.gpx")] } });
  await screen.findByText(/tow.gpx/);
  expect(screen.getByText("Tier A · Calibrated")).toBeTruthy();
  await waitFor(() => expect(screen.queryByText("Reading file…")).toBeNull(), { timeout: 10000 });
  fireEvent.click(screen.getByRole("button", { name: /upload and analyze/i }));
  await screen.findByText("saved page");
  const s = surveys().at(-1)!;
  expect(s).toMatchObject({ id: "sv12", tier: "A", status: "Uploaded", areaId: "a1" });
  expect(s.details).toMatchObject({ startTime: "08:30", filmedMethod: "tow" });
  expect(s.details?.videos[0].name).toBe("GH010042.MP4");
}, 15000);

test("only Open survey areas are offered (UC-21)", () => {
  const list = JSON.parse(JSON.stringify(areasOf()));
  list[0].status = "closed";
  localStorage.setItem("cw_areas", JSON.stringify(list));
  mount();
  const names = [...(screen.getByLabelText(/^Survey area/) as HTMLSelectElement).options].map((o) => o.textContent);
  expect(names.some((n) => n?.startsWith(list[0].name))).toBe(false);
  expect(names.some((n) => n?.startsWith(list[1].name))).toBe(list[1].status === "open");
});

test("only active height presets are offered, and an empty list still opens the page (UC-17)", () => {
  localStorage.setItem("cw_presets", JSON.stringify(presets().map((p) => ({ ...p, active: p.id === "p2" }))));
  const { unmount } = mount();
  const sel = () => screen.getByLabelText(/^Camera height preset/) as HTMLSelectElement;
  expect([...sel().options].map((o) => o.value)).toEqual(["", "p2"]);
  expect(sel().value).toBe("p2");
  unmount();
  localStorage.setItem("cw_presets", "[]");
  mount();
  expect(sel().value).toBe("");
});

test("a draft without a GPX track is not tier A, so it stores no preset, even when the preset was just made inactive", async () => {
  mount();
  type(/^Start time/, "08:30"); type(/^How filmed/, "tow"); type(/survey area/i, "a1"); type(/secchi/i, "8"); type(/horizontal visibility/i, "10"); type(/^Depth \(m\)/, "6"); type(/shallowest/i, "3"); type(/deepest/i, "9");
  localStorage.setItem("cw_presets", JSON.stringify(presets().map((p) => ({ ...p, active: false }))));
  type(/planned number/i, "20");
  fireEvent.click(screen.getByRole("button", { name: "Save as draft" }));
  await screen.findByText("saved page");
  const s = surveys().at(-1)!;
  expect(s.status).toBe("Created");
  expect(s.tier).toBe("C");
  expect(s.details!.presetId).toBeUndefined();
  expect(s.details!.preset).toBeUndefined();
});

test("Fill demo form gives a valid tier A upload", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: /fill demo form/i }));
  fireEvent.click(screen.getByRole("button", { name: /upload and analyze/i }));
  await screen.findByText("saved page");
  const s = surveys().at(-1)!;
  expect(s).toMatchObject({ tier: "A", status: "Uploaded", minutes: 33 });
  expect(s.details).toMatchObject({ filmedMethod: "tow", startTime: "09:00", pathLengthM: 2000, pathSource: "gpx", depthM: 7.5, cameraModel: "GoPro HERO12 Black", flags: [] });
  expect(s.details!.preset?.id).toBe("p1");
});

test("a depth and a start point outside the area are saved with flags, shown before upload (FR-24, Table 31)", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: /fill demo form/i }));
  type(/^Depth \(m\)/, "30"); type(/^Start point/, "6.5, 125.5");
  expect(screen.getByText("Flagged for the analyst:")).toBeTruthy();
  expect(screen.getByText(/Mean speed 1.01 m\/s \(2.0 knots/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /upload and analyze/i }));
  await screen.findByText("saved page");
  expect(surveys().at(-1)!.details!.flags).toEqual(["Depth of 30 m is outside the area's depth range (3 to 12 m)", "Start point lies outside the area polygon"]);
});

test("with no track or length, two points give the path: under 100 m is tier C and flagged", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: /fill demo form/i }));
  fireEvent.click(screen.getByLabelText("I do not know"));
  expect(screen.getByText("Tier C · Counts only")).toBeTruthy();
  type(/^Start point/, "5.858, 124.976"); type(/^End point/, "5.862, 124.976"); // about 440 m apart, inside Site A
  expect(screen.getByText("Tier B · Count and path")).toBeTruthy();
  expect(screen.getByText(/from start and end points/)).toBeTruthy();
  type(/^End point/, "5.8585, 124.976"); // about 55 m
  expect(screen.getByText("Tier C · Counts only")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /upload and analyze/i }));
  await screen.findByText("saved page");
  const s = surveys().at(-1)!;
  expect(s.tier).toBe("C");
  expect(s.details).toMatchObject({ pathSource: "points", pathLengthM: 56, flags: ["Path of 56 m is shorter than the 100 m minimum for tier B: kept at tier C"] });
});
