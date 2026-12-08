# Open Policy Library

A standalone, Material Design 3 Light policy governance, tracked changes revision, review cycle, and governing authority alignment platform built for any K12 school district or higher education institution.

## Core Capabilities

1. **Executive Policy Dashboard**: Tracks active policies, review cycle health by area, upcoming 90 day deadlines, overdue policies, active revisions, governing authority conflicts, and recent activity. Every metric and chart bar links directly to its underlying policies.
2. **White Label Branding & Uploadable Brand Packages**:
   - Upload an official logo (PNG, SVG, JPG) or paste a logo URL, set header layout (`Branded Top Banner` or `Compact Material App Bar`), banner colors, primary brand color, interface and policy document fonts, and custom footer/contact text.
   - Export or import a single reusable **Brand Package (`.json`)** so any K12 school district or university can apply its visual identity across tools in one click.
   - Includes a **Public Policy Manual** two pane reader (grouped by NSBA/NEPN lettered sections or university divisions, nested `Policy` / `AR` / `FILE` exhibits, Quick Search, Favorites, Copy Direct Link, Print/PDF, and Legal References) plus a **Public Portal** mode (`?mode=public`) for public community sharing.
3. **Switchable Institution Presets and Setup**:
   - **Aiken County Public Schools (Branded K12 Demo)**: Demonstrates a BoardPolicyOnline style branded K12 manual with `#18639E` primary blue, centered top banner, `Assistant` + `Arial` typography, NSBA/NEPN sections `A` through `L`, nested `Policy` / `AR` / `FILE` documents, and South Carolina State Board alignment.
   - **Oakhaven County School District (K12 Demo)**: Preloaded with K12 board policies, State Board of Education / State DOE rules, Board First Reading and Board Adoption sign offs, and sample tracked revisions.
   - **Crestview State University (Higher Education Demo)**: Preloaded with university policies, System Office / Accreditation standards, President's Cabinet and President sign offs, and IT alignment reviews.
   - **Start Blank / Custom Institution**: Clean starter workspace for any district or university.
3. **Sentence Level Governing Authority Alignment**: Compares every local policy sentence by sentence against loaded State DOE, Board of Regents, or accreditation manuals. Automatically flags numeric or timeframe mismatches (for example, 30 days vs 14 days), obligation verb conflicts (may vs must/shall), and redundant policies that can be retired.
4. **Tracked Changes Revision Editor and Bulk Decision Queue**:
   - Edit any policy section to generate inline word level redlines with author attribution, category tags, and rationale.
   - Switch between Markup View and Clean Copy View, print or export PDF, collect paragraph comments, and record formal governance sign offs.
   - Review pending edits across all active revisions in one Bulk Decide queue (Accept, Reject, or Reword) without creating bottlenecks.
   - Publish revisions directly to the live register, automatically bumping version history and recording the redline in What Changed.
5. **Document Importer (TXT, Markdown, CSV)**: Upload multiple `.txt` or `.md` policy documents, `.csv` policy registers, and governing authority reference manuals directly from your browser.
6. **Offline Grounded Search, Q&A, and Optional Gemini AI**: Full text search and cited Q&A work offline out of the box. Add an optional Gemini API key in Institution Setup to enable live Gemini (`gemini-2.5-flash`) grounded Q&A and executive alignment summaries.
7. **Backup and Optional Shared Sync**: Export or restore full JSON backups, export filtered CSV registers, or connect the included Google Sheets Apps Script (`apps-script/Code.gs`) for zero server team sync.

## Deployment Options

### Option 1: GitHub Pages (Free Static Hosting)
Push this repository to GitHub and enable **Settings > Pages > Deploy from branch (`main`, root `/`)**.

### Option 2: Google Cloud Run / Docker
```bash
docker build -t open-policy-library .
docker run -p 8080:8080 open-policy-library
```

### Option 3: Shared Google Sheets Sync (Zero Server Backend)
1. Create a new Google Sheet for your district or university.
2. Open **Extensions > Apps Script** and paste the contents of `apps-script/Code.gs`.
3. Click **Deploy > New deployment > Web app** (set access to your organization or anyone with the link).
4. Paste the Web App URL into **Setup & Import > Optional Google Sheets Sync URL** inside the app to push and pull shared state.
