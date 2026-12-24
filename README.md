# राशन साथी • उत्तर प्रदेश (v5)
Independent Hindi ration-card information portal built with Next.js, TypeScript and Supabase. Public eligibility aggregates load on the portal itself, without redirecting users to the source.

## Run locally (Windows PowerShell)
Requires Node.js 20.9+ (Node 24 recommended).
```powershell
npm.cmd install
npm.cmd run dev
```
Open http://localhost:3000. Select जनपद → ग्रामीण → ब्लॉक → ग्राम पंचायत → राशन दुकान / कोटेदार. The app shows the dealer name and the published PHH/AAY card and beneficiary counts. The shop list supports search, pagination, individual shop totals, and CSV download. No Supabase credentials are required to start.

### Live public lookup (new in v4)
`npm.cmd run dev` automatically starts the local public-report API and Next.js on the same origin. When a selected section is missing from the bundled snapshot or Supabase, the backend fetches the official public eligibility report for that selection, verifies the contents, and sends only the public aggregate fields to the UI. No arbitrary upstream URLs are accepted. The public API uses a serialized, bounded queue, 1.5-second interval, ten-minute in-memory cache, date validation, and cool-down on source failures. It never follows household-level links.

**Live availability is source-dependent:** the UP NFSA site must publish the relevant shop table and allow ordinary access from the server. A government outage, report timestamp change, rate limit, or absent child link does not produce fake dealer records. If the active report timestamp changes, click रिपोर्ट रीलोड and choose the location again. A known zero-card gram legitimately may have no shop report. Duplicate displayed gram names are distinguished using the official report row number.

### Production Node.js deployment
```powershell
npm.cmd install
npm.cmd run build:server
npm.cmd start
```
Use a Node.js server/VM/container with outbound HTTPS permission to UP FCS/NFSA. The backend binds to loopback port 4315; only Next.js's public port is exposed. Keep the internal port identical at build and start if overriding NFSA_API_PORT. Put a reverse proxy with HTTPS, request rate limits, and monitoring in front of the app when exposing it publicly. The local live service is read-only; optional Supabase synchronization is handled separately by the existing admin importer.

`npm.cmd run build` remains the **static export** for static hosts such as the existing ChatGPT Site. A static host cannot run this Node service; it displays the bundled records and optionally Supabase imported sections. To enable on-demand lookups use the Node deployment above. Live API responses do not automatically write to Supabase. Cache entries expire in memory and are not permanent.

Tests: `npm.cmd run typecheck` and `npm.cmd run test:import` check types, aggregate parsing, duplicate names, URL restrictions, hierarchy, cache, same-date enforcement and HTTP API validation.

## Architecture
```
Official UP FCS homepage → NFSA public eligibility reports (HTML)
     → scripts/public-report-api.mjs → /api/live-report/ → Next.js (on-demand)
     → scripts/nfsa-public-import.mjs (rate-limited, aggregate-only)
     → public/api/district-reports.json (local verified static API)
     → optional Supabase up_public_report_sections (REST API)
     → Next.js district, block/town, पंचायत, and shop UI
```
The portal only reads government-published aggregate card and beneficiary counts (PHH, AAY), published district/area names and dealer/shop names. It never follows individual household-list links, scrapes personal card/member data, or requests Aadhaar/OTP.

Source: https://nfsa.up.gov.in/Food/citizen/Default.aspx, accessed through the published eligibility link on https://fcs.up.gov.in/. The importer follows observed public links and maintains ordinary per-host HTTP sessions. It checks robots.txt (404 means no robots file), uses at least 1 second between requests, respects access and rate restrictions, validates column names, report timestamp, row totals, and table footer totals, and checkpoints sections. It stops on access restrictions or publication time changes rather than bypassing them.

## Use the public report importer (persistent snapshot / Supabase)
```powershell
# Import the 75 district totals, all rural blocks and urban towns.
npm.cmd run sync:nfsa -- --depth regions --resume --max-requests 100

# Import all panchayats for all blocks of Varanasi.
npm.cmd run sync:nfsa -- --district Varanasi --depth panchayats --resume

# All shops for one block, subject to request budget and source availability.
npm.cmd run sync:nfsa -- --district Varanasi --depth shops --block PINDARA --resume --max-requests 150

# Narrow a shop import to one panchayat.
npm.cmd run sync:nfsa -- --district Varanasi --depth shops --block PINDARA --panchayat BABATPUR --resume

# All urban shops in Varanasi.
npm.cmd run sync:nfsa -- --district Varanasi --depth shops --town all --resume
```
By default the importer updates `public/api/district-reports.json`. It writes a temporary file and renames it on each successful section to avoid partial JSON. `--resume` reuses verified sections from the same reporting period. New report timestamps do not reuse stale granular records. For other districts use the exact English name in the district dropdown. For a large database-only import, use `--output .cache/district-reports.json --upload` in a fresh local checkpoint (rather than adding the full statewide dataset into a static client bundle). Shop-level statewide imports require many requests; run bounded district-by-district batches only when permitted and respect source rate limits. Use `--delay-ms 2500` for slower traffic, and do not run multiple importers against the same file concurrently. For a static deployment, rebuild/redeploy after updating JSON. If using Supabase REST, imported sections appear after upload without rebuilding. There is no unattended schedule configured.

## Supabase setup
1. Create/open your own Supabase project.
2. In SQL Editor execute `supabase/schema.sql` for the existing statewide snapshot and `supabase/report-sections.sql` for the public hierarchy REST API. The older `district-reports.sql` is optional legacy compatibility.
3. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. These are public read-only credentials. For administrative uploading also set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` locally; NEVER put the latter in a NEXT_PUBLIC variable, browser code, repository, or shared chat.
4. Run `npm.cmd run seed:reports` to upload the already-imported bundled data without fetching the source again. Only the admin script writes; RLS grants anonymous users read access, not write.
5. For updates add `--upload` to the importer command above. New reporting periods are separate snapshots; child reports are loaded individually by their hierarchy key. If Supabase is not configured or reachable, the verified JSON data is used without a redirect.

## New in v5: source inventory and verification

The "डेटा स्रोत" section lists the UP government services supplied in the research notes and labels access separately as public, OTP, or authorized login. Evidence labels distinguish directly observed public forms, a previously verified dated snapshot, and supplied notes. The source inventory is data in `lib/up-services.ts`. It includes NFSA (eligibility and applications), SCM (lifting, e-challan and allocation), CMS (ONORC and grievances), and Smart-PDS. The FCS homepage is informational; eproc.up.gov.in is the procurement domain, not a citizen eligibility API. No private card or dealer-login route is called by this app.

Verification on 24 December 2026:
- The official ration-card search form was accessible and explicitly states OTP goes to the registered mobile. No card number, CAPTCHA or OTP was submitted; exact private-record fields were not independently inspected.
- A direct request to the eligibility-list URL displayed a placeholder. The normal FCS homepage navigation still returned the 75-district public aggregate table for 23 December 2026, 21:00 IST. Earlier validated village/shop snapshots are kept, not represented as fresh records.
- The district PoS distribution form was reachable. A regular public search for December 2026 / all areas returned "no details available", so no distribution rows were fabricated or imported.
- The Aadhaar-seeding report did not respond in the request timeout. `public/api/seeding-summary.json` contains the **user-provided** statewide member count (147,202,325) and the approximate AAY/PHH, seeding and UIDAI-match figures, with reporting date and independent-verification flag. They are shown separately from ration-card counts in the UI and are not claimed to be independently validated. No exact district seeding values were supplied or invented.

A personal household address is not a public panchayat or shop record. A user should access only their own details (or those they have authority to access) after government verification. The personal-card screen explains this and does not collect card numbers, Aadhaar numbers, addresses, CAPTCHA or OTP. An authorized future integration must use an approved government API/authentication flow; no fake OTP or CAPTCHA proxy is provided.

## Government API access
Official NFSA documentation: https://api.nfsa.gov.in/Help. Ration card detail endpoints require authorized Token/AuthString parameters. A private details interface must use an approved authenticated server flow with consent and access control. The public report importer uses HTML tables, not these restricted government personal-information API endpoints. No credentials were supplied, so this implementation does not claim to call them.
