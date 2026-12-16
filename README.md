# Anime Archive

Private research workspace for anime video essays. This is a pre-release build for one team per Supabase project. Read PROGRESS.md before putting confidential research into it.

## Try the workflow

Use Node 24 and npm. From the extracted archive directory run

```sh
npm ci
npm run dev -- -H 127.0.0.1
```

Open http://127.0.0.1:3000 in a browser. Development with both Supabase variables absent runs a sample archive in localStorage. Production with missing configuration shows a setup screen. The optional standalone development preview uses the same sample workflow. Open the downloaded HTML in a desktop browser with JavaScript and local storage enabled. File viewers may block scripts. Sample work stays in that browser, may hit storage limits and does not sync or migrate automatically. Keep real notes and private images out of both demos.

1. Choose a title under Continue watching, or add an Anime record in Watchlist. Enter the season and episode. For per-episode notes, create an Episode record through More records.
2. Press the play button. Tap a category, enter a time such as 12:34 and a short observation. Choose tags or create one. Save & Continue keeps the episode selected. Close the dialog to resume browsing.
3. Open Research Inbox. Select the observation, choose Convert to permanent record, complete details and save. The ID stays the same. Dialogue appears when a Scene has a Dialogue field. Expand Evidence & interpretation to distinguish what happened from your analysis.
4. Create a Project, then associate scenes, characters, essays or sources through Linked records. In More records choose Scorecard to rate critical quality and production usefulness separately. Use Add private note from Record actions for personal material.
5. Search with Cmd/Ctrl + K. Choose a module or filter More records by related title, project or character. Expand Tags & filters for inclusion and exclusion. Export uses the current matching shared records. Choose PDF and Save as PDF in the print dialog. Clips require shared Scene records. Members see all fields of a shared record, including Notes. Keep confidential material in separate Personal records. Only share approved source material.

## Private staging setup

Use a fresh dedicated Supabase project. These instructions do not deploy anything. No privileged key belongs in the web client.

1. In Supabase Auth disable public signup and configure invitation and email links. Restrict the site URL and redirect allowlist to your exact local test origin or approved private origin. Use the same hostname everywhere. Test delivery with a controlled address before relying on email.
2. Run both SQL files in supabase/migrations in filename order in the Supabase SQL editor as project administrator. This creates the research bucket and policies. Check for existing permissive policies before using an existing project. Database and Storage need their normal Supabase auth roles and storage RLS.
3. Invite the first administrator via Supabase Auth. Copy the Auth user UUID. Run the following once, replacing the placeholder.
   
   ```sql
   insert into public.members (id,role)
   values ('REPLACE-WITH-AUTH-UUID'::uuid,'administrator');
   ```
4. Copy .env.example to .env.local and fill in the project URL and public anon or publishable key. Restart development or rebuild for production. Never put a service-role or secret key here. Navigate back to the app after opening the invite and request a sign-in link if needed.
5. In Settings install the shared starter vocabulary once before creating tags. Invite other people through Supabase Auth, then enter their UUID and grant a role under Member access. Viewers can read accessible material. Collaborators and administrators can edit team records. Only the owner changes visibility or images. Private projects can grant individual read access under Record actions. Attachments follow the owning record. Granting project access does not automatically share supporting records.
6. Use Supabase administration to ban or revoke users and terminate sessions when access ends. Existing access tokens and signed image links may remain valid until expiry. Rotate secrets separately. Verify access from independent sessions before any production launch.

## Import a workbook

Back up the original first. In Settings choose Import Excel. Work on one trusted XLSX sheet per import. Skip instruction sheets. Start with Anime Catalogue and inspect the header row, destination and mapping. Preview both accepted and rejected rows. Add missing names or correct validation problems in a copy before retrying. Inserts and links run in one SQL transaction per import. Import never updates or deletes existing entries. Rows matching type, title, anime, season, episode and timestamp are treated as possible duplicates. Review similar titles manually.

The reader skips Excel table formatting and uses cell values. Avoid formula-dependent sheets, embedded files and large workbooks. Import supports up to 10 MB, 10,001 rows and 200 columns per sheet. Prefer small batches. Anime names and tags use case-insensitive matching. Other legacy IDs remain text for manual linking. Confirm time values, source references and record totals before sharing. The original workbook is not bundled.

## Verification and maintenance

```sh
npm test
npm run build
npm start -- -H 127.0.0.1
```

For the development browser suite run npm run dev -- -H 127.0.0.1 -p 3090 in one terminal, then npm run ui in another. Set WORKBOOK to the absolute path of the original blank Excel template to include its import test. The test uses an isolated browser and modifies only an in-memory fixture. The bundled browser runner targets Linux and requires an isolated test environment. Do not point it at a real workspace.

npm run preview writes a self-contained development HTML one directory above this project. It intentionally uses development records and does not include Supabase configuration. Do not serve it as production.

Before accepting real data, configure database backups, copy private storage separately, and test restoring both to a separate project. Retain mapping of object names to record IDs. Research exports omit private rows, images, revisions and relationships that are not shared. They are not disaster recovery backups.
