# COTS Watch (prototype)

Website for **COTS on CAM**, a BSIT capstone project at MSU General Santos (team Holy 3nity). It counts crown-of-thorns starfish (COTS) in reef survey video, turns counts into density per 100 m² and infestation levels (AIMS 2024a, per tow, by default; Dumas et al. 2020, per hectare, selectable in Settings), and helps a protected area office decide where to remove starfish.

**Live demo:** https://cyph35.github.io/COTS-WEBSITE/

This is the defense prototype. **All data is demo data, saved only in your browser** (localStorage). There is no server yet; processing is simulated.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5174
npm test           # unit and page tests (Vitest)
npm run typecheck
npm run build      # production build in dist/
```

Needs Node 20 or newer.

## Demo accounts

On the sign-in page, tap a demo account to fill it in.

| Role | Username | Password | Can do |
|---|---|---|---|
| PAMO personnel | `pamo1` | `pamo-pass` | Upload surveys, run processing, correct counts in Draft, see levels and reports |
| Analyst | `analyst1` | `analyst-pass` | Everything PAMO does, plus approve or reject surveys, generate reports, change threshold settings |
| Administrator | `admin1` | `admin-pass` | Accounts, survey areas, height presets, audit log |
| Volunteer (trained) | `volunteer1` | `vol-pass` | Send reports for open areas, see own reports |

Two accounts wait for approval (`maria.santos`, `reefwatch.kiamba`) so the admin can show the approval step.

## Demo buttons

Buttons with an amber **DEMO** tag exist only for the presentation. They call the same code as the real screens.

| Where | Button | What it does |
|---|---|---|
| Header, every page | Demo data ▾ → Restore demo data | Puts all demo data back and signs out |
| Sign-in page | Restore demo data / Start fresh | Demo set back, or an empty system (first administrator screen) |
| Upload survey, New report | Fill demo form | Fills a towed survey: depth, 33 min video, 2.0 km GPS track at about 2 knots, height preset (tier A) |
| Survey page after upload | Run processing | Simulates the processing computer, then the survey waits for review |
| Survey page after upload | Simulate failure | Makes the processing stage fail: the survey is Failed with the error, and PAMO, an analyst or the volunteer who uploaded it can **Reprocess** |
| Reports (analyst) | Generate demo area report | Area report for the area with the most approved surveys |
| Overview, Surveys, Sites, Presets (when empty) | Load demo data | Adds the missing demo areas, presets and surveys |
| First administrator screen | Fill demo administrator | Fills the form |

## Defense demo script (about 10 minutes)

Before you start: on the sign-in page, click **Restore demo data**.

1. **Overview as PAMO** (`pamo1`)
   - The map shows the Sarangani Bay Protected Seascape, the bordering municipalities and the survey sites coloured by level.
   - Open the layers button (top right of the map): switch to **Satellite**, turn layers on and off.
   - Point out the level counts, *Needs attention*, and the site ranking. Levels use the threshold set "AIMS (2024a): system default threshold set", per tow: No Outbreak up to 0.1, Potential Outbreak up to 0.22, Established Outbreak up to 1, Severe Outbreak above 1 COTS per tow. Each site shows a range from the 95% interval of its pooled count: Site A Severe Outbreak (24.5 per tow), Site B Established to Severe Outbreak (0.80), Site F No Outbreak to Severe Outbreak (0.62, a small area gives a wide range), Site C No Outbreak to Established Outbreak (0.16), Site E No COTS Observed to Potential Outbreak (0), Site D No Outbreak (0.017). *Needs attention* lists Sites A, B, F and C, whose range reaches Established or Severe Outbreak; Site D's pending survey sv08 would widen its range to No Outbreak to Established Outbreak once approved.
2. **Upload and process** (still `pamo1`)
   - **Upload survey** → **Fill demo form**. The panel shows the expected tier and the mean speed along the track. Tiers: A needs a trained account (PAMO, analysts, volunteers marked as trained), a GPX track and a height preset, filmed by boat tow, snorkel or scuba; B needs a trained account and a path of at least 100 m (GPX track, declared length, or start and end points); everything else is C. Change **Depth** to 30 m: the upload is still allowed but is **flagged for the analyst** (outside the area's depth range). Set it back, then **Upload and analyze**.
   - On the survey page, **Simulate failure** first: the survey is **Failed** and shows the error. **Reprocess** puts it back to Processing (PAMO, analysts, or the volunteer for their own survey).
   - **Run processing**: the four stages run, then the count, surveyed area and tow sections appear.
   - **Open Draft**: add or remove a box on a frame, then **Finish editing**. The count changes by one per box.
3. **Review as analyst** (sign out, `analyst1`)
   - **Surveys** → open **sv08** (uploaded by PAMO) → **Approve survey**. Approval makes the report in the same step: sv08 (tier A) becomes **Official**, and **View report (PDF)** and **Download CSV** appear. The Draft frames are deleted; the counts stay.
   - Open **sv10** (tier B) → **Approve survey**: it gets its report but stays Approved, unverified. A rejected survey (remarks required) gets no report.
   - Open **sv06** (tier C): no density or level, only **COTS per minute of footage**.
   - Rule to mention: an analyst never approves a survey they uploaded or edited in Draft; the page then asks for another analyst.
   - **Reports** → **Generate demo area report**. **Site levels** and **Settings** show the active threshold set (AIMS 2024a, the system default of the manuscript). In **Settings**, choose **Dumas et al. (2020)** to show the per-hectare levels instead (Site A Confirmed outbreak, Site E No COTS Observed to Non-outbreak, the other sites Non-outbreak); reports keep the set they were made with. **Settings** also holds the Draft interval (5 to 10 s, default 8), the processing sampling rate (1 to 6 frames per second, default 3) and the boundary flag distance (default 10 m).
4. **Administration** (`admin1`)
   - **Accounts**: approve `maria.santos`; **Add account** (full name, username, role) shows a one-time temporary password.
   - **Sites and areas**: edit an area; the map shows the seascape boundary while you draw.
   - **Audit log**: every step above is listed with who did it and when.
5. **Volunteer** (`volunteer1`)
   - **Open areas** → **New report here** → **Fill demo form** → send. **My reports** lists only their own reports.

## The map

The focus area is configuration, not code, so another office can use the app without code changes:

- `.env` sets `VITE_FOCUS=sbps`.
- `public/focus/sbps/focus.json`: name, map bounds, place names, attributions.
- `public/focus/sbps/boundary.geojson`: the seascape boundary. The seaward line is traced from **Proclamation No. 756 (1996)**, corners 1 to 15 from Tinaca Point; the inner edge is the coast. **Indicative only, not for legal use.**
- `public/focus/sbps/municipalities.json`: the seven bordering municipalities (geoBoundaries, NAMRIA/PSA/OCHA, CC BY 3.0 IGO).

*Map* works offline. *Satellite* and *Ocean depth* load Esri tiles and need internet.

## Deploying

Every push to `main` builds and deploys to GitHub Pages (`.github/workflows/pages.yml`). The build sets `VITE_BASE` to the repository name so links work under `/COTS-WEBSITE/`.

This repository is published from the `web-next/` folder of the main project repository; make changes there.

## Limits of the prototype

- No backend: accounts, surveys and reports live in the browser. Clearing site data removes them.
- Processing is simulated; counts are made up but repeatable per survey.
- Passwords are hashed in the browser (SHA-256) for the demo only; the real system will hash on the server.
- Demo sites and counts are not real survey data.

Photos: CC BY / CC0, credited in `src/data/photoCredits.json`.
