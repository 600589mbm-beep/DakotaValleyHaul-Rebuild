# Dakota Valley Haul Rebuild

This repository is the free GitHub-based rebuild for Dakota Valley Junk Removal.

The original full-stack source remains in `600589mbm-beep/DakotaValleyHaul`. This rebuild keeps the strongest business content and turns it into a fast, conversion-focused front end that is easier to deploy, test, and iterate.

## What changed

- Fast Astro static site (React islands where interactivity is needed)
- Free GitHub Pages deployment workflow
- Clearer hero offer and calls to action
- Cleaner service-area presentation
- Quote helper flow with lead-friendly summary
- Photo quote form with field validation, removable previews, upload limits, and recovery guidance
- SEO basics: sitemap, robots.txt, metadata, and structured data

## Organic traffic and city pages

Use `/leadreport YYYY-MM` in the existing private operations chat. Months use UTC. The first page counts as both one session and one view. Later page loads and restored pages add views. The browser keeps the channel in the current tab until 30 minutes of inactivity or a new recognized search, profile or ad channel. A phone or text tap measures interest only. A form start counts the first edit, and only a received quote counts as a request. Action measurement began December 16, 2026. Filters separate recognized Google and Bing search, tagged Business Profile visits, paid clicks and other sources. Organic landing totals group all views by the page where each session began. Older visits cannot supply pageview counts retroactively. Treat the rollout month as partial.

Use `/?dv_internal=1` in a testing tab to exclude its first-party views and contact actions. Use `/?dv_internal=0` to resume. This does not disable quote delivery or third-party tools. A busy minute is flagged for review and remains in the totals. A source label alone cannot identify bots. Missing referrers and blocked scripts affect coverage.

For a monthly growth target of 1,500 additional organic views, compare the organic pageviews row across complete, comparable reporting periods. Check quote requests and confirmed pickups as well. Set the Business Profile website link to the tagged URL in the tracking setup below so those visits stay separate from ordinary Google search.

Use `cityServicePath` for new service links. General pickup belongs on the city page. The older junk-pickup paths remain live with an immediate static redirect to the city page, a matching canonical URL and no duplicate tracking. Keep them out of sitemaps. Test all routes with `npm run build && npm test`.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Free GitHub Pages hosting

This repo includes `.github/workflows/deploy-pages.yml` for free GitHub Pages hosting.

In GitHub, open the repo settings and set Pages to deploy from GitHub Actions. The custom domain file is `public/CNAME` and is currently set to:

```text
dakotavalleyjunkremovalservice.com
```

## Photo quote form

GitHub Pages is static hosting, so it cannot safely store or use a Telegram bot token by itself. Do not put the bot token in the React app or in any public GitHub file.

Use `telegram-worker.js` as a tiny free Telegram bridge. Deploy it as a free Cloudflare Worker, then set these Worker secrets:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`
- `TELEGRAM_THREAD_ID` optional, only for Telegram forum topics

The form posts to the existing Worker URL configured in `src/data/booking.js`. The Worker caps multipart bodies at 26 MiB (including overhead) and verifies up to six images, 10 MiB each and 25 MiB total, against JPEG, PNG, WebP and HEIC/HEIF headers. Header checks identify the format; they are not full image decoding or malware scanning. HEIC and HEIF are delivered to the crew as documents. The homepage and `/quote/` share the same form; `/quote/?city=Eagan` prefills the city. A request does not reserve a pickup: the customer approves the written total before confirming an available window.

Customer uploads are limited to 6 photos, 10 MB each and 25 MB total. JPG, PNG, WebP and HEIC/HEIF are supported, including an original-file fallback when the browser cannot show a preview. Files and details stay in the page after a failed request.

The shared quote form includes an optional pickup calendar and one-hour choices in Central Time. For a rolling three-week window (today through today + 20 calendar days), the owner-confirmed schedule is Monday/Tuesday/Thursday booked; Wednesday/Saturday/Sunday 8 AM–9 PM; Friday 6 PM–9 PM. Starting today + 21 days, choose Morning, Afternoon, or Evening pending route confirmation; this does not show route availability. Pickup is closed on New Year’s Day, Independence Day, Thanksgiving, Christmas Eve, and Christmas Day. Past dates are disabled and labeled Closed, including when browsing earlier months; no historical appointments are implied. The last appointment starts at 8 PM. `src/lib/pickup-schedule.js` is shared by the browser and Worker; elapsed hours and the rolling boundary use America/Chicago, including daylight-saving changes. `STRUCTURED_SCHEDULE_WEEKS` controls the window. A selected hour is a preference sent with the quote, not an automatic reservation or a live inventory of confirmed jobs. The crew approves the price and confirms the appointment by text. Update the shared schedule when capacity changes; its Worker deployment runs on schedule edits. Roll out new pickup-window values Worker-first: dispatch Deploy Telegram Worker from the reviewed branch, confirm the deployment and a staging/mock delivery, then merge to deploy the Pages UI. An updated Worker accepts legacy exact-hour selections for future dates as daypart preferences, but an old Worker cannot accept the new daypart values.

## Customer navigation and verification

The shared mobile menu links to `/services/`, `/pricing/`, `/service-areas/`, `/reviews/`, `/faq/` and `/quote/`. Service-area search uses local city/ZIP hints in `src/data/serviceAreaZips.js`; these locate city pages, not guaranteed pickup boundaries.

Run `npm run build && npm test` to verify generated destinations, metadata/sitemap coverage, ZIP search and reset behavior, menu keyboard behavior, and form validation/upload/recovery with mocked responses. Tests never send a lead to the crew.

## New Telegram bot setup

1. Open Telegram and message `@BotFather`.
2. Send `/newbot`.
3. Give it a name, such as `Dakota Valley Leads`.
4. Give it a username ending in `bot`, such as `DakotaValleyLeadsBot`.
5. Copy the token and save it as the Worker secret `TELEGRAM_BOT_TOKEN`.
6. Open the new bot and send `/start`.
7. Visit `https://api.telegram.org/botYOUR_TOKEN_HERE/getUpdates`.
8. Copy the `chat.id` value and save it as `TELEGRAM_CHAT_ID`.

Keep the bot token private. Do not commit it to this repository.

## Profile attribution and completed jobs

Use this website URL in the Google Business Profile website field:

```text
https://dakotavalleyjunkremovalservice.com/?utm_source=google&utm_medium=organic&utm_campaign=google_business_profile
```

The site keeps recognized campaign information in session storage across navigation, with a 30-minute inactivity limit. Each quote receives a stable random reference, including during retries. The Worker suppresses concurrent sends for that reference within one isolate and uses the existing lead record in LEAD_STORE to acknowledge later retries. KV is eventually consistent and does not provide an atomic cross-isolate lock or a guaranteed exactly-once Telegram send; missing reporting storage still does not block quotes. A quote conversion is recorded only after the Telegram API acknowledges receipt. If some photos do not arrive, the Worker tries to add a manual-follow-up warning to the crew message or reply in its thread. It never sends an automatic customer text. The quick quote helper does not count as a submitted request.

The Worker deployment workflow prepares a Cloudflare KV namespace named `dakota-valley-lead-reporting`, binds it as `LEAD_STORE`, and configures a private Telegram webhook. It uses the existing deployment secrets. The Cloudflare token must have Workers KV Storage edit permission in addition to its existing Worker deployment permissions. Setup stops before deployment if the bot already has a different webhook, preserving that integration.

After successful setup, received quote messages have **Quoted**, **Pickup confirmed**, **Completed**, and **Closed** buttons. The crew must select the actual job status. Marking a request **Completed** also posts a ready-to-copy Google review request in the crew chat (see `REVIEW_URL` in `worker/lead-tracking.js`); nothing is sent to the customer. In the configured Telegram chat, `/leadreport` shows the current month's request cohort; `/leadreport YYYY-MM` selects another month. Reports compare recorded website sessions, acknowledged requests and their current crew-entered statuses, including the Google Business Profile subset. They are not Google's profile-view or click totals and do not include phone/text-only leads. Blocked scripts, unavailable storage and cross-device visits can limit attribution; recent KV updates may take about a minute to appear.

Reporting records retain random references, recognized campaign fields, canonical landing paths, delivery state and status timestamps for up to 400 days. They do not store names, phone numbers, addresses, free-text request details or photos. Customer quote details are delivered separately to the existing Telegram chat. Reporting outages do not prevent quote delivery.

## Business Profile and hosting follow-through

The website now consistently describes paid staged pickup, written photo quotes, customer price approval and subsequent pickup confirmation. The primary service category to verify in the Business Profile is **Junk removal service**; retain additional categories only for services the business actually performs. Review furniture, mattress, appliance and yard-debris pickup descriptions against `src/data/servicePolicy.js`. Specialty projects require separate quotes. Category and service settings still require an authenticated account review; search terms alone do not establish the current settings.

The homepage, city galleries and service heroes use authentic job photographs supplied by the business. The homepage's six-photo gallery replaces the illustrated before/after sliders; these uploads do not establish matched before/after pairs. Photo descriptions state what is visible without assigning unverified city locations or job dates. `src/data/photos.js` controls photo selection, intrinsic dimensions and captions, and the image sitemap lists the actual homepage, city and service images. See `public/PHOTO-SHOT-LIST.md` when adding future photos.

In [GitHub Pages settings](https://github.com/600589mbm-beep/DakotaValleyHaul-Rebuild/settings/pages), enable **Enforce HTTPS** to redirect HTTP traffic. Canonical URLs already use HTTPS; the hosting switch requires repository administration access and cannot be implemented as a static-site response header.

