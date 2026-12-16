# Implementation status

**Pre-release. No public deployment.** A production build succeeds. The real Supabase service has not been configured or tested. The local preview is suitable for evaluating the workflow with fictional data.

## Implemented and exercised locally

- Next.js App Router, TypeScript strict mode, Tailwind CSS and Motion. Supplied sunset artwork, alternate spring artwork, animated petals, reduced motion, focus and dark themes.
- Dashboard, current titles, activity, counts, projects, Inbox, watchlist and viewing progress. Watch Mode and Quick Capture retain episode context. Capture, reload, conversion to a linked permanent scene, search and export passed in Chromium.
- Generic record editors for catalogue, episodes, personal assessments, scorecards, characters, scenes, dialogue, visual references, tags, essays, projects, sources, glossary, comments, story arcs, sagas, tropes and custom categories. These modules share a form and linking system. Advanced module-specific interactions are incomplete.
- Tag vocabulary, multi-tag selection, aliases, merging visible references, theme classification, match all, match any, exclusions and filters. Critical and production averages exclude personal experience.
- Excel mapping, validation and preview. Tested reading the original blank template, inserting two matching titles into a separate fixture, skipping one duplicate and checking persistence after reload. Full migration of a populated research library remains unverified.
- CSV, Markdown, Excel, Word and clip list downloads. Automated checks cover text output and Office file signatures. Print brief content checked before printing. Final PDF rendering through a device print dialog remains unverified.
- Chromium dashboard views at 390, 768, 1024 and 1440 pixels. Actual iPad Safari, file picking and keyboard interactions require device testing.
- Automated PGlite tests execute both migrations with substitute Auth and Storage schemas. Checks include owner access, hidden private rows and revisions, viewer write denial, image metadata visibility, restricted project search, stale version rejection and denied role changes. Production startup without Supabase shows only configuration guidance.

## Implemented, awaiting integration verification

- Sign-in by existing-user email link, administrator membership controls, role enforcement, project reader grants and private storage with signed URLs. Invitations are sent through Supabase administration. No external invitations were sent.
- PostgreSQL records, membership, revision snapshots, links, project grants and workspace state. Typed common columns and relational edges are combined with flexible JSONB fields for module-specific attributes. This is a hybrid schema. Episodes, scores and individual domain fields do not all have independent database constraints.
- Indexed PostgreSQL full-text lookup plus browser filtering, transactional batch save, conflict detection, single active draft autosave, version loading, archive and restore. Verify PostgREST relations, permissions, storage API, reconnects, expired sessions and simultaneous edits on staging before use. Test one owner, one collaborator, a restricted viewer and an uninvited account. Test direct storage and database requests as each role, not just UI visibility.

## Remaining work

- Release blockers include a provisioned private staging environment, real Auth and Storage tests, backup and restore drill, access revocation checks, cross-device persistence, a security and accessibility review, and device acceptance tests.
- Improve autosave queueing, conflict resolution, recovery after connection loss, orphan image cleanup, signed URL refresh and large archive performance. Search currently loads accessible rows into browser memory. One draft per user can be superseded across tabs. Selected files are uploaded on save only.
- Finish specialised project task assignment and feedback notifications, fully linked legacy workbook IDs, granular permission controls for viewer exports, richer profile views, image zoom and mood boards, spoiler controls, selectable table layouts, media bundles and advanced project brief composition. Comments and approvals currently use linked records and fields. Progress and deadlines require manual input. No permanent delete by design at this stage.
- Add deeper per-module test coverage and larger migration fixtures. Validate actual Word, Excel and PDF layouts. Preserve separate private notes when editing shared records.
- Optional later work includes AI features, metadata services, offline synchronisation, timelines, comparison charts and transcript search. No external analytics or AI providers are connected.
