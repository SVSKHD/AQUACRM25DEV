# Change log (newest first, max 25 entries — older ones move to changes-archive.md)

### 2026-12-25 — Social posts: YouTube Shorts (connection, per-post options and status)

- What:
  - Social Posts: a "YouTube connection" panel beside Instagram and Threads (full-width row in the new UI): channel name, picture and handle, health (connected / not checked / needs reconnecting / check failed / not connected / not configured), connected and last-check times; Connect / Reconnect, Test connection and Disconnect (confirmed) with settings.manage. Handles the return from Google (`?meta=…&platform=youtube&reason=`). Hidden on 403.
  - Review drawer (Reels only): a "YouTube Shorts" panel under the Publish panel: "Also upload it to YouTube" tick; title (≤ 100), description (≤ 5000), tags (YouTube's 500-character rule), visibility (private default / unlisted / public), video language (Telugu default), category, made-for-kids and synthetic-content disclosure, with Save; then its own status (waiting / uploading / processing / published / failed / check YouTube / skipped), next try, "Open on YouTube" link, error text, Try YouTube again and Skip YouTube (confirmed; never reposts Instagram or Threads).
  - Post cards: a "YouTube · <state>" badge after the Threads badge.
- How: new `utils/youtube.ts` (types, normalizers, labels, tag rules), `SocialPost.youtube/youtubeOnPublish/youtubeMeta`, `socialPostsService.setYoutubeOptions` (PUT `/youtube`), `retryYoutube`, `skipYoutube`; new `youtubeConnectionService` (`/social/youtube/*`, only follows accounts.google.com URLs); new `YoutubeConnectionPanel`, `YoutubePublishPanel`.
- Files: src/utils/{youtube.ts,youtube.test.ts,socialPosts.ts,socialPostCard.ts}, src/services/{socialPostsService.ts,youtubeConnectionService.ts}, src/components/modular/social/{YoutubeConnectionPanel.tsx,YoutubePublishPanel.tsx}, src/components/tabs/SocialPostsTab.tsx, src/newui/social/SocialPostsScreen.tsx.
- Why: user's "YouTube integration and MCP automatic publishing" task (backend branch `feat/youtube-shorts`).
- Watch: needs that backend; older servers send no YouTube fields and the panels stay empty/hidden. vitest 556/556, typecheck 30 (pre-existing), build OK. Not checked in a browser.

### 2026-12-24 — Social posts: "Automatic" badge and the stored versions of imported Reels

- What:
  - Post cards (new UI `postBadges` and the classic list, same place in both): an "Automatic · <client>" badge before the schedule badge for posts published by a trusted MCP client.
  - Imported Reel panel: a collapsible "Stored versions" list — Original (as uploaded), Without the server overlay, With the server overlay — with size, resolution, which one is published (or "kept, not published") and Download links. The original upload is always kept and reachable here.
- How: `ExternalReel.variants` + `ExternalVariant` (`variantOf`) in `utils/socialReels.ts`; badge in `utils/socialPostCard.ts` and `SocialPostsTab`; list in `ReelEditor` (published = the version whose URL is the post's video).
- Files: src/utils/{socialReels.ts,socialReels.test.ts,socialPostCard.ts,socialPostCard.test.ts}, src/components/tabs/SocialPostsTab.tsx, src/components/modular/social/ReelEditor.tsx.
- Why: user asked for a PR with the remaining CRM features of the overlay/automatic-publishing task.
- Watch: uses the backend's `reel.external.variants` (merged in AQUAKARTBACKEND #123); older imports have none and show no list. vitest 548/548, typecheck 30 (pre-existing), build OK. Not checked in a browser.

### 2026-12-24 — Social posts: branding overlay switch, automatic publishing status and master switch

- What:
  - Imported (MCP) Reel panel in the review drawer: an "Add the Aquakart logo + aquakart.co.in overlay" switch. Off by default for videos Claude declared pre-branded. Switching picks the other stored version (no new render); the player always shows the version in use, which is the one published. Disabled with the reason when only one version exists or while publishing; an approved/scheduled post goes back to draft for approval. Shows "already carries the Aquakart logo" and "published exactly as uploaded" when true; the Branding row says which branding is on the video.
  - Publish panel: an "Automatic publishing · publish now / <time> · <client>" strip for posts published by a trusted MCP client, with "Switch to manual approval" (confirmed; cancels the automatic publish and returns the post to draft) while it is pending. The Cancel schedule text explains an automatic one. A collapsible "Publishing log (n)" lists the post history, newest first. Existing retry/failure lines are unchanged.
  - Social Posts: "Automatic publishing" panel (master switch, `social.autoPublish.enabled`, off by default, settings.manage) under the Threads panel; in the new UI on its own full-width row. Hidden on older servers.
- How: `ExternalReel.preBranded/overlay/keptAsUploaded` and `PublishSchedule.auto/client` (`utils/socialReels.ts`); `SocialPost.publishMode`, `log`, `review.auto` (`utils/socialPosts.ts`); `socialPostsService.setReelOverlay` (PUT `/reel/overlay`) and `manualPublishing` (POST `/publish-mode/manual`); new `AutoPublishPanel`.
- Files: src/utils/{socialReels.ts,socialPosts.ts,socialV2.ts,socialReels.test.ts,socialPosts.test.ts}, src/services/socialPostsService.ts, src/components/modular/social/{ReelEditor.tsx,PublishPanel.tsx,AutoPublishPanel.tsx}, src/components/tabs/SocialPostsTab.tsx, src/newui/social/{SocialPostsScreen.tsx,socialScreens.css}.
- Why: user's "optional branding overlay + automatic publishing" task (backend branch `feat/reel-overlay-autopublish`).
- Watch: needs that backend; older servers send none of the new fields and nothing changes. vitest 546/546, typecheck 30 (all pre-existing), build OK. Not checked in a browser; no DOM tests.

### 2026-12-24 — Social posts: Reels imported through MCP (finished videos from Claude Code)

- What:
  - A Reel whose video was sent in through MCP (`reel.external` from the backend) shows an "Imported video · <client>" badge in the review drawer and "Reel · Imported video" on the post cards (new UI `postBadges`) and the classic list.
  - Its drawer panel plays the branded video (audio included) with the FFprobe line, and lists category, language, audio (kept / converted to AAC / silent) and branding. A replaced video shows "needs approval again".
  - Reel settings, audio, Generate video, Render again and Post as a picture aren't shown for it: the server never renders it again and refuses those calls (`REEL_EXTERNAL`). Caption editing, approval, Instagram/Threads choice, Publish now and Schedule are unchanged.
- How: `ExternalReel` + `normalizeExternalReel` in `utils/socialReels.ts`; early return in `ReelEditor` (the FFprobe line moved into `videoSpecs`, shared by both panels); badge text in `SocialPostsTab`.
- Files: src/utils/socialReels.ts, src/utils/socialReels.test.ts, src/utils/socialPostCard.ts, src/utils/socialPostCard.test.ts, src/newui/social/SocialPostsScreen.tsx, src/components/modular/social/ReelEditor.tsx, src/components/tabs/SocialPostsTab.tsx.
- Why: user's MCP external reel ingestion task (backend branch `feat/mcp-external-reels`).
- Watch: needs the backend with `reel.external`; older servers send none and nothing changes. Typecheck count unchanged (30, all pre-existing).

### 2026-12-21 — New UI: Cards | Table on every list; bigger pictures that enlarge

- What:
  - Every list in `/app` built on `AquaGenericTable` (invoices, quotations, pre-invoices, GST register, leads, deals, activities, customers, broadcasts, service reminders, stock, jobs, environment, commerce admin, live analytics, the SEO tables) gets a Cards | Table switch beside the record count. Cards show the first column as the title, the other columns as label / value pairs, and the row's actions underneath; clicking a card does what clicking the row does. Same filters, sorting, paging and selection. The choice is remembered per list in this browser; the default stays Table. On phones the existing card layout is unchanged (no switch there).
  - Categories and Subcategories get their own cards (picture, title, parent category, description, product count, keywords, Edit / Delete) besides the table, like Products. Products' and Blogs' switch now says "Cards | Table". Orders (cards only before) gets a table: order ID (copy), customer, products, dates, total, status chips, with the status select and actions under each row. Each screen remembers its choice; cards are the default there.
  - Pictures: in the Products, Categories, Subcategories and Blogs tables the picture on the left is bigger (64px) and opens an enlarged view on click (the click doesn't open the editor). Cards have an enlarge button on the picture's corner. The enlarged view shows the picture large, every picture of the item with previous / next (buttons or arrow keys) and a strip to pick one, and "Open full size". Escape closes it and focus goes back.
- How: `AquaGenericTable` takes `cardView` (default on; off where a screen has its own cards) and `viewKey`; the switch shows only with the new-UI look (`useDrawerLook() === "newui"`), so classic tables are unchanged. Styles `newui/tableCards.css`. `newui/useImageLightbox.tsx` (one dialog per screen, on `NuiDialog`), `newui/ImageLightbox.tsx` (`ZoomThumb`, `ZoomButton`), `newui/imageLightbox.css`. `newui/catalog/CatalogViewSwitch.tsx` + `useCatalogView.ts` for the screens with their own cards. Orders' `OrderControls` is the status select and actions, shared by card and row.
- Files:
  - New: src/newui/{useImageLightbox.tsx,ImageLightbox.tsx,imageLightbox.css,tableCards.css}, src/newui/catalog/{CatalogViewSwitch.tsx,useCatalogView.ts}.
  - Changed: src/components/modular/invoices/invoiceTable.tsx, src/newui/NewApp.tsx, src/newui/catalog/{ProductsScreen.tsx,TaxonomyScreen.tsx,catalogScreens.css}, src/newui/content/{BlogsScreen.tsx,contentScreens.css}, src/newui/sales/{OrdersScreen.tsx,salesScreens.css}.
- Why: user asked for card and table views for categories and products and then every list, and a clear left picture that enlarges.
- Watch:
  - Not lists of records, so no switch: Social posts and Image studio (cards), the slot board, WhatsApp conversations, settings forms.
  - Checked in a browser with fixture data only (desktop light and dark, phone): Products, Categories, Subcategories, Orders and Invoices in both views, enlarge from a table row and a card, picture 2 of 2, Escape and focus return, and Cards on 13 more lists (most with empty fixture data; Site data and Live analytics didn't load with the generic fixture). Nothing was saved. No DOM tests.

### 2026-12-21 — New UI: Social → Posts and Image studio rebuilt, with motion

- What:
  - `/app/social/posts` renders `SocialPostsScreen`: header with an Image studio link; Instagram and Threads connection panels (side by side from 1100px); a filter switch (Waiting for approval / Approved / Posted / Rejected / All) whose highlight slides between options, the post count and Refresh; a grid of post cards (picture, Reel tag, title, status chip, badges as classic, caption, planned time) with a progress strip per post: Drafted → Video (Reels) → Approved → Posted, showing the step in progress, failed steps and "Rejected". A card click opens the same review drawer. Pager, error with Retry, loading skeletons, empty text per filter.
  - `/app/social/studio` renders `ImageStudioScreen`: 4 cards (GPT Image ready, cost per picture, budget left, pictures today), the "not ready" list with Open settings, the New post form (A topic | From a blog; same fields, errors and Generate), the campaign board, and the queue: each job with its status, a progress strip over the studio steps, what it is doing, problems, the concept (headline, subjects, people, creative direction, caption), picture check, cost, pictures and the same actions (Review, Details, Retry/Resume, Run now, New photo, New concept, Cancel, each confirmed as classic).
  - `/app/social/settings` opens Automation settings and scrolls to the Social media section.
  - Motion (framer-motion): cards enter with a short capped stagger and slide into place when the list changes; status chips cross-fade; pictures fade in when they load or arrive; the progress strip fills per step and has a light sheen on the step being worked on. All of it is off with reduced motion.
- How: `tabs/useSocialPostsScreen.ts` (filter, paging, list and open-post polling) and `tabs/useImageStudio.ts` (status, list, form, actions, confirm, refresh) hold the logic, moved unchanged from SocialPostsTab and ImageStudioTab, which use them and keep their layout. `utils/socialPostCard.ts` builds the card badges (same as classic) and the post steps. ImageStudioTab exports its small parts (`Thumb`, `DirectionSummary`, `VisualCheckLine`, …) for reuse.
- Files:
  - New: src/newui/social/{SocialPostsScreen.tsx,ImageStudioScreen.tsx,Pipeline.tsx,socialMotion.ts,socialScreens.css}, src/components/tabs/{useSocialPostsScreen.ts,useImageStudio.ts}, src/utils/socialPostCard.ts + socialPostCard.test.ts (3).
  - Changed: src/components/tabs/{SocialPostsTab.tsx,ImageStudioTab.tsx}, src/newui/WorkspacePanel.tsx, src/newui/content/AutomationSettingsScreen.tsx.
- Why: user asked to rebuild the Social screens with rich motion.
- Watch:
  - The connection panels, campaign board, review drawer and job drawers keep their classic markup (in the new-UI drawer style).
  - Checked in a browser with fixture data only (light and dark at 1440px, phone at 390px, filter, card click to drawer, Escape, reduced motion, settings scroll). Nothing was saved, approved or posted. No DOM tests.

### 2026-12-21 — New UI: page in a centred column

- What: inside `/app`, the header bar, the sub-tab row and the screen now stop at 1440px and sit in the middle of wide windows, instead of stretching across the whole window. Below 1472px nothing changes. The dock was already centred. Drawers still open from the window's right edge.
- How: `--nui-page-max: 1440px` on `.nui` (the prototype uses 1600px; change this one value to widen or narrow the column). `.nui-bar` gets `max-width` and auto side margins; `.nui-toolbar` and `.nui-main` get the same plus their 16px side padding. Live analytics' two tables now always stack: they need more than 1440px to sit side by side.
- Files: src/newui/newui.css, src/newui/home/reportScreens.css.
- Why: user asked for the content to sit in a centred container instead of the whole window.
- Watch: checked in a browser with fixture data at 1920px (column from 240 to 1680px, same margins both sides), 1280px and a phone (no change, no sideways scrolling) on Invoices, Products and Live analytics. No DOM tests.

### 2026-12-21 — DEV1: merged main (social, calendar, Aureon, products in several categories)

- What: main's 15 newer commits are merged into DEV1, so PR #136 has no conflict. Main's product changes (several categories/subcategories per product, `productRequestBody`, draft taxonomy handling, category filter by every category) now live in `useCatalogScreen.tsx`, where DEV1 had moved that code from ProductsTab. So both the classic Products tab and the new-UI Products screen use them, and the product drawer gets `subcategories` / `categoryTitle` as on main.
- Files: src/components/tabs/{useCatalogScreen.tsx,ProductsTab.tsx}, .claude/changes.md, .claude/changes-archive.md (both sides' entries kept, newest first).
- Watch: the Social screens, Calendar and Image Studio from main still show their classic layout inside the new UI. Checked in a browser with fixture data: a product in two categories on /app/catalog/products and its edit drawer. Nothing was saved.

### 2026-12-21 — New UI is the default after sign-in

- What: signing in, `/` and `/dashboard` now open the new UI (`/app`). Classic `?tab=` links open the same screen in the new UI. "Classic UI" in the new profile menu still switches to classic and is remembered in this browser; opening `/app` switches back.
- How: `getUiPreference()` returns "classic" only when the browser stored "classic"; anything else (nothing stored yet) is "new". Routing in App.tsx is unchanged.
- Files: src/newui/uiPreference.ts.
- Why: user ran DEV1 and still landed on the classic UI.
- Watch:
  - Everyone who never picked a UI moves to the new UI; anyone who chose "Classic UI" stays on classic.
  - Social posts / studio / settings still show the classic layout inside the new shell.
  - Checked in a browser with fixture data: `/`, `/dashboard`, `/dashboard?tab=products`, the Classic UI switch and a later `/dashboard` visit. No DOM tests.

### 2026-12-20 — Social Posts: cinematic layout setting, new slide transitions, "Needs review" banner

- What: (1) Blog Automation → Settings → Social media → Picture design: "Layout" select (Cinematic: photo card, small text, logo watermark / Editorial: navy band; `social.creative.layout`, shown only when the server sends it) with a short explanation; the Editorial-layout tick text now mentions the topic's subjects. (2) Slide transitions "Rounded reveal" (`mask_reveal`, the server's new default) and "Soft wipe up" (`wipe_up`) in the Reel editor's slide panel and Settings. (3) Review drawer: draft notes starting with "NEEDS REVIEW:" show as an amber "Needs review: the slide Reel wasn't made" panel with the reason (`needsReviewReason`) instead of small grey text. The new composite check rows (text share, watermark, domain, corners) show through the existing checks list.
- Files: src/utils/{reelSlides,socialV2,socialPosts}.ts, src/utils/socialPosts.test.ts (+1), src/components/modular/content/SocialSettingsPanel.tsx, src/components/tabs/SocialPostsTab.tsx
- Why: user's "Premium Cinematic Social Creatives V3" spec (backend AQUAKARTBACKEND claude/upbeat-feynman-7zma69: `src/content/creative/{topics,cinematic}.js`, docs/SOCIAL_CREATIVE.md, docs/SOCIAL_SLIDES.md). The server no longer swaps a failed slide Reel for a single picture; it flags the draft.
- Watch: needs the backend branch deployed (older servers: no `layout`, so the select hides; old transitions only). Not checked in a browser; no DOM tests.

### 2026-12-19 — Social Posts: Aureon Music (browse, preview, pick, mixed/silent result, settings, Test)

- What: (1) Audio Library gets an "Aureon Music | Uploaded audio" switch (shown only when the server has the Aureon routes; opens on Aureon when it is set up). `AureonMusicPanel`: connection badge (Connected / Degraded / Problem / Not set up), commercial track count, service and job queue, Cloudflare Access, whether Aureon picks music for Reels, plain-language errors, Check again; search (debounced), category, instrumental only, paging; each track shows artist, length, genre, bpm, moods and licence (commercial use, credit), Preview (signed link on our API, played by the existing `AudioPlayer`) and, from the Reel editor, "Use this track" (disabled for uncleared tracks or when Settings use the Audio Library). "Suggest for this post" asks Aureon's recommender (topic, caption, video length) and offers each track from its best part. (2) Reel editor: "Choose a track" can be an Aureon track (`config.music`, sent as `audioMode: manual`; slide Reels too via `saveSlideReel`), with start in the track (empty = Aureon picks) and music volume; the saved pick's details and preview are fetched from Aureon. Under the video: "Music from Aureon: title — artist (from 12.5 s)" plus the licence credit, or "Silent Reel: <reason>" (e.g. Aureon not allowed to fetch the video, key refused). (3) Blog Automation → Settings: Providers and keys has an "Aureon Music" row (base URL, write-only key, Cloudflare Access id/secret, timeout; Test checks health and counts tracks) shown only when the server sends those keys (`visibleProviders`); Social media → "Music for Reels" (`social.music`: source Aureon/Audio Library, pick automatically, keep the silent Reel when music fails, wait time, volume, brand tone) shown only when the server sends it.
- Files: src/utils/aureonMusic.ts (new) + aureonMusic.test.ts (new, 12), src/components/modular/social/AureonMusicPanel.tsx (new), src/components/modular/social/{AudioLibraryDrawer,ReelEditor}.tsx, src/services/socialPostsService.ts (`aureonStatus`, `aureonCategories`, `aureonTracks`, `aureonTrack`, `aureonRecommend`; `saveSlideReel` music), src/utils/socialReels.ts (`config.music`, `render.music`), src/utils/socialV2.ts (`MusicSettings`, checks), src/utils/contentAutomation.ts (`aureon` provider, `visibleProviders`), src/components/modular/content/SocialSettingsPanel.tsx, src/components/tabs/ContentAutomationTab.tsx
- Why: user's "Integrate the Aureon Music REST API directly" request (backend AQUAKARTBACKEND claude/upbeat-feynman-7zma69: `src/social/audio/aureonMusic.js`, `src/social/reels/music.js`, docs/SOCIAL_MUSIC.md). The API key never reaches the browser.
- Watch: needs the backend branch deployed (older servers: no Aureon tab, row or section; editor unchanged). Aureon needs `res.cloudinary.com` in its `MUSIC_FETCH_HOSTS` or every mix stays silent. Checked in a browser with a throwaway harness and mocked API answers at 390 px and 1280 px (no overflow, no console errors); not against a live Aureon.

### 2026-12-19 — Blog Automation: Content Calendar (8 views, forecast, budget, festivals, occurrence actions)

- What: (1) New fourth Blog Automation view "Calendar" (switch, sidebar). It is one read model from the server (`GET /content-automation/calendar*`) of real jobs, social posts, manual blogs and projections from the schedule. Views: Overview, Month, Week, Day, Agenda, Pipeline, Budget and History. They share the filters (type, platform, status, actual/projected, festival, campaign, provider, approval, search) and keep them in localStorage (not the search text). Projected entries are dashed and marked as estimates; costs are "billed / estimated / not recorded" and never shown as $0 when unknown. (2) Item drawer:
  - details, cost lines, history
  - Review (existing `ReviewDrawer`) or Job details (`ContentJobDrawer`)
  - Retry and Run now (existing job actions)
  - "Skip this one" / "Restore" (`POST /calendar/occurrences/skip|restore`)
  - "Times for this day only" for blog slots (`/occurrences/move`) vs "Change every day (Settings)"
  - publish-time change for scheduled posts (existing schedule call)
  - every change is confirmed first. Week view: drag a scheduled post or blog slot (confirmed; the drawer is the keyboard alternative).
    (3) Budget: alerts (80 %, 95 %, projected over a limit, may-have-been-billed), today/week/month spend, limit meters with projections, daily spend and projected-cost charts (SVG), breakdowns by type/model/provider, a list of what isn't tracked (Claude, Gemini, rendering), USD only. (4) Pause/Resume automation; Resume first shows the 30-day estimate (`forecast?assumeEnabled=1`). (5) Settings: per festival "Calendar details" (kind, repeats once/every year, days before, post time, creative style, date source; `FestivalExtras`); Image generation: optional Weekly and Monthly limits (`budget.weeklyUsd` / `monthlyUsd`, empty = none). (6) `LiquidPlainButton` (unstyled button primitive for chips/cells).
- Files: src/components/tabs/ContentCalendarTab.tsx (new), src/components/modular/calendar/{CalendarItemChip,CalendarGrids,CalendarLists,CalendarBudget,CalendarOverview,CalendarItemDrawer,CalendarFilterBar}.tsx (new), src/components/modular/content/FestivalExtras.tsx (new), src/utils/contentCalendar.ts (new) + contentCalendar.test.ts (new, 17), src/services/contentCalendarService.ts (new), src/utils/{contentAutomation,imageGeneration}.ts + contentAutomation.test.ts (+1), src/components/modular/content/{ContentViewSwitch,ImageGenerationPanel}.tsx, src/components/tabs/ContentAutomationTab.tsx, src/pages/Dashboard.tsx, src/components/ui/liquid.tsx, docs/ELEMENTS.md, docs.md
- Why: user's "Unified Content Calendar & Automation Control Center" spec (backend AQUAKARTBACKEND claude/upbeat-feynman-7zma69: `src/content/calendar/*`, docs/CONTENT_CALENDAR.md).
- Watch: needs the backend branch deployed (older servers: 404 → "isn't available on the server yet"; no festival extras / weekly-monthly fields). Moving a single day's time covers blog slots only; Instagram/festival times follow Settings. Checked in a browser with a throwaway harness and fixtures produced by the real backend calendar service on in-memory records, 390 px and 1280 px, dark and light (no overflow, no console errors); not against a live backend.

### 2026-12-19 — Social Posts: multi-slide Reels (edit slides, previews, new picture per slide, single ⇄ slides)

- What: (1) Reel editor: for slide Reels a "Single picture | Slides" switch (confirm; each mode keeps its settings on the server) and `SlideReelPanel` instead of length/motion/background: transition and its length, total Reel length (12–15 s hint), per slide the picture (or the finished preview), small heading, headline, the answer (slide 1) or 2–3 points and a closing line (value slides), seconds on screen, picture motion, move up/down for value slides (slide 1 stays first), character counters and the server's limits checked before saving. "Preview slides" shows the finished slides from the server (nothing saved) with failed checks listed. "New picture": Close-up / Wider crop (free crops of slide 1's photo, value slides only) or "New photo (paid)" with a description (confirm; requestId kept after a network failure so a resend can't pay twice; a photo rejected by the check isn't used); saved at once, unsaved words kept. Words, order and transition are saved with the audio by "Generate video" (`saveSlideReel`), so changing audio never turns a slide Reel back into a single picture. (2) Settings → Social media → "Slide Reels (blog posts)": on/off, slides per Reel, seconds per slide, transition and length, own photo for a takeaway slide (`social.reels.slides`; shown only when the server sends it).
- Files: src/utils/reelSlides.ts (new) + reelSlides.test.ts (new, 7), src/components/modular/social/SlideReelPanel.tsx (new), src/components/modular/social/ReelEditor.tsx, src/services/socialPostsService.ts (`saveSlideReel`, `previewSlides`, `setSlideArt`, `setReelMode`), src/utils/socialReels.ts (`reel.slides`), src/utils/socialV2.ts (`ReelSlideSettings`, checks) + test (+1), src/components/modular/content/SocialSettingsPanel.tsx
- Why: user's "Multi-slide educational Reel engine" spec (backend AQUAKARTBACKEND claude/upbeat-feynman-7zma69: `src/content/creative/slides.js`, `src/social/reels/slideEditor.js`, docs/SOCIAL_SLIDES.md).
- Watch: needs the backend branch deployed (older servers: no `slides`, so the editor is unchanged). Only Reels made by Blog Automation have slides. Each new photo is one paid picture plus one Claude check. Checked in a browser with a throwaway harness and fake post data at 390 px and 1280 px (no overflow, no console errors); not against a live backend.

### 2026-12-19 — Image Studio and Settings: creative system v2 (style, people, close-up, picture check)

- What: (1) Image Studio cards show Claude's creative direction for v2 concepts: style (one of eight: product showcase, technical spotlight, problem and solution, comparison, installation, human interaction, maintenance and education, seasonal and festival) with the reason, the message, People (Yes/None with the reason), the close-up and why, the Reel motion ("title and logo stay still"), and which real catalogue photos GPT Image was given. (2) Under the pictures: "Picture check passed / failed / off · score/10", Claude's summary, and "Check details" listing warnings and earlier pictures it turned down (reasons, link). (3) Blog Automation → Settings → Social media → "Picture design": Editorial layout, Give GPT Image the real catalogue photo, Check each picture with Claude, Pictures to try (1–3); shown only when the server sends `social.creative`. New `StudioDirection`, `StudioVisualCheck`, `compositionLabel`, `COMPOSITION_LABELS`, `MOTION_LABELS`.
- Files: src/utils/imageStudio.ts + test (+1), src/components/tabs/ImageStudioTab.tsx (`DirectionSummary`, `VisualCheckLine`), src/utils/socialV2.ts (`creative`, check) + test (+1), src/components/modular/content/SocialSettingsPanel.tsx
- Why: user's "Dynamic Social Creative Engine V2" spec (backend AQUAKARTBACKEND claude/upbeat-feynman-7zma69: `src/content/creative/*`, docs/SOCIAL_CREATIVE.md).
- Watch: needs the backend branch deployed (older servers: no direction / visualCheck / `social.creative`, so nothing new shows). Each check is one extra Claude call; each extra try one paid picture. Not checked in a browser (no logged-in backend here); no DOM tests.

### 2026-12-17 — New UI: GST filing, Live analytics and Sales report rebuilt in the prototype design; Sales report load fix

- What:
  - `/app/billing/gst` renders `GstScreen`:
    - Header "GST filing" with Refresh invoices and Export working paper (same export, same disabled rules).
    - "Period and settings" card: financial year, period, month or quarter, supplier GSTIN, default rate, price basis, HSN digits, the ledger tick box and the note. Same fields; changing a setting clears the tick as before.
    - The load error with Retry and the "Check the settings" notice.
    - 4 summary cards: Reviewed sales (with B2B / B2CL / B2CS counts), Needs invoice review (amber; with the excluded count), Taxable sales, GST on reviewed sales (with cess). The IGST / CGST / SGST / Cess line under them.
    - Sales register (N) | GSTR-3B reconciliation switch.
      - Register: search ("/" focuses it; invoice, date, customer or GSTIN) and a Review pill (All / Needs review / Reviewed / Excluded with counts; the classic filter buttons). Table with Invoice, Customer, Recipient GSTIN, Place of supply, Saved value and Review status (Reviewed / Needs review / Excluded chip with the issues or reason). "Review tax details" under each row; a row click opens the same review drawer.
      - GSTR-3B: the four totals, then each "amounts from your books" row with what was entered ("Blank, counts as zero" when empty) and Enter / Edit (same drawer), the reconciled tick box and the warning.
    - The draft / reviewed status line and the guidance links.
  - `/app/home/analytics` renders `AnalyticsScreen`: header with "last updated" and Refresh; 4 cards (Active now, Page views today, Visitors today, Avg engagement); Live visitors and Top pages tables (sortable, paged; side by side from 1600px). Still refreshes every 15 seconds.
  - `/app/home/sales-report` renders `SalesReportScreen`: header with Refresh (new; reloads with the same four calls); 8 cards (won green, lost red); Deal conversion rate with a meter; Average deal value; Pipeline summary; Deals by stage (new: count and amount per stage as bars, from the same deals). "Open pipeline" (open deal amounts) is new; "Total pipeline value" keeps the classic figure (closed-won amounts).
- Fix (both UIs): the Sales report read each list as `response.data`, but the API wraps lists (`{ success, data: [...] }`), so `deals.reduce` threw and the report stayed on its spinner. It now reads them with `extractArrayPayload`, like the Leads, Deals and Activities screens; a bare array still works.
- How:
  - `modular/reports/useGSTFiling.ts` holds the GST state, invoice load, reviews, GSTR-3B amounts and export, moved unchanged from `GSTFilingReport`; `GSTDialogs` (exported from GSTFilingReport.tsx) holds the review and GSTR-3B drawers.
  - `tabs/useLiveAnalytics.ts` (from AnalyticsTab) and `tabs/useSalesStats.ts` (from ReportsTab's SalesAnalytics).
  - ReportsTab is classic only again (its `view` prop is gone). The classic tabs keep their layout.
  - Styles: `newui/home/reportScreens.css`.
- Files:
  - New: src/newui/billing/GstScreen.tsx, src/newui/home/{AnalyticsScreen.tsx,SalesReportScreen.tsx,reportScreens.css}, src/components/modular/reports/useGSTFiling.ts, src/components/tabs/{useLiveAnalytics.ts,useSalesStats.ts}.
  - Changed: src/components/modular/reports/GSTFilingReport.tsx, src/components/tabs/{AnalyticsTab.tsx,ReportsTab.tsx}, src/newui/WorkspacePanel.tsx.
- Why: user asked to rebuild GST and the reports.
- Watch:
  - Review and GSTR-3B changes still stay on the screen only and never change invoices, as classic.
  - The prototype's GSTR-1 tab and calendar view aren't built (classic has no GSTR-1 view; the export holds it).
  - SalesAnalytics' 4 existing `any` lint errors moved into useSalesStats.ts.
  - Checked in a browser with fixture data only (desktop light and dark, phone; review drawer, GSTR-3B drawer, "/" search; classic Reports and Live Analytics). Nothing was saved or exported. No DOM tests.

### 2026-12-16 — New UI: review fixes (contrast, classic content on /app pages, labels)

- What: a review of every `/app` screen in light, dark and on a phone (41 routes), with fixes for what it found:
  - Light status colours are darker so chips and red/amber/green text reach 4.5:1 on the wallpaper: `--good` #0a5c1b, `--warn` #7a4100, `--bad` #a31f1f.
  - Classic content still shown inside /app (GST filing, Live analytics, Sales report, Social screens, Assistant, the SEO views' parts) used classic greys (slate-500, white/40–60, `--aqua-tx3`, Liquid muted text) that were too faint on the wallpaper. They now use the new-UI secondary text colour (`--text-2`) in both themes; rose/red-500 text uses `--bad` in light.
  - Classic cards (`glass-card`, `liquid-panel`) on /app pages get the new-UI card (surface, hairline, panel radius, no blur), so text on them is measured against a solid surface.
  - Liquid fields and buttons on /app pages get the same prototype style as inside drawers (previous entry). The Liquid button's white highlight sat behind the label and made light primary buttons unreadable.
  - Dark: the selected segment of a switch and `kbd` hints get the main text colour.
  - Both UIs: the table "Rows per page" select (`AquaGenericTable`) had no accessible name; it now has `aria-label="Rows per page"`. No visual change.
- How it was checked:
  - axe-core on every route, plus a contrast check on the real composited pixels (axe can't see the wallpaper, which `.nui::before` paints, so its contrast results there are false positives).
  - Light went from 154 failing text runs to 0, dark from 51 to 0. What's left is text under the dock or the top bar, and a fixture error toast.
  - Focus is visible on every tabbed element; no horizontal overflow at desktop or phone widths.
  - Fixture data only; nothing was saved. No DOM tests.
- Files: src/newui/{newui.css,drawerContents.css}, src/components/modular/invoices/invoiceTable.tsx.
- Watch:
  - Not rebuilt yet (still the classic layout under the new shell): GST filing, Live analytics, Sales report, Social posts / studio / settings.
  - Render errors seen in the crawl (analytics, sales report, orders, service reminders, SEO views, jobs) came from the generic fixture missing fields, not from the app.

### 2026-12-16 — New UI: closing animations for drawers and dialogs

- What: inside `/app`, drawers and the new-UI dialogs now animate out instead of vanishing:
  - Drawers slide back off to the right in 200ms while the dim behind them clears. On phones the sheet slides down.
  - Dialogs fade and drop slightly in 160ms while the dim clears. On phones the sheet slides down.
  - The page can be used at once: while a drawer or dialog animates out it takes no clicks, keyboard focus or screen-reader attention, so N (new) or a row click works straight away.
  - With reduced motion they disappear at once, as before.
- Classic drawers and dialogs are unchanged (they close at once).
- How:
  - New `components/ui/useExitGhost.ts`. When a drawer or dialog leaves the page (closed, or its screen stops rendering it), a static copy of it takes its place for the animation, then is removed. The real drawer and the forms in it unmount at the same moment as before, so no state, effects or saves change. This also works for drawers that screens render as `{open && <Drawer open />}`.
  - The copy keeps the scroll position and typed field values. It has `inert`, `aria-hidden` and no pointer events. It has no ids, `role` or `aria-modal`, so screens that skip their shortcuts while a dialog is open don't see it as one.
  - `ResizableFloatingSidebar` (new-UI look only) and `NuiDialog` use it. The keyframes are in `newui/drawers.css` and `newui/dialogs.css`.
- Files:
  - New: src/components/ui/useExitGhost.ts.
  - Changed: src/components/ui/ResizableFloatingSidebar.tsx, src/newui/{NuiDialog.tsx,drawers.css,dialogs.css}.
- Why: user asked for closing animations.
- Watch:
  - Closing during the 420ms opening slide jumps to fully open, then slides out.
  - Live content (a spinner, a countdown) freezes in the copy for those 200ms.
  - Checked in a browser with fixture data only:
    - lead, customer and product drawers: mid-close copy, scroll position and typed values kept, gone afterwards;
    - desktop and phone; reduced motion and a classic drawer close at once;
    - reopening with N during the close;
    - the stock-status dialog: Escape, Tab and focus return.
  - Nothing was saved. No DOM tests.

### 2026-12-16 — New UI: drawer and dialog contents in the prototype form style

- What: inside `/app`, the forms inside every drawer (product, category, lead, deal, activity, customer, invoice, quotation, pre-invoice, stock, coupon, staff, environment and the rest) and inside the new-UI dialogs now look like the prototype's forms:
  - Fields, text areas, selects and dropdowns: 10px corners, a solid field colour with a hairline border, and a focus ring in the accent colour. No glass blur, no hover lift.
  - Labels: 13px, semi-bold, in the main text colour.
  - Sections (`FormSection` and top-level `LiquidPanel` cards): flat groups split by a hairline, instead of nested rounded cards. Their titles are 16px sentence case, not small uppercase. Cards inside a section stay as quiet boxes.
  - No uppercase tracked labels anywhere inside drawers and dialogs.
  - Buttons: primary in the accent colour; secondary white (dark: the control fill) with a border; ghost plain; danger a quiet red (red text on a pale red fill, as in the prototype) instead of solid red.
  - Tick boxes: square-ish, filled with the accent when ticked.
  - The violet AI helpers (Fill with Claude, AI title and typo corrections) use the accent blue; the new UI has no purple.
  - Works in light, dark and on phones.
- Classic drawers and dialogs are unchanged.
- How:
  - New `newui/drawerContents.css`, imported by NewApp. Every rule is under `.nui-drawer` or `.nui-modal`, which only the new UI adds.
  - `FormSection` gets the hook classes `aqua-form-section`, `aqua-form-section-title` and `aqua-form-section-desc`. The invoice form's `SectionHeader` title gets `aqua-section-title`. These hook classes don't change how classic looks.
- Files:
  - New: src/newui/drawerContents.css.
  - Changed: src/newui/NewApp.tsx, src/components/ui/FormSection.tsx, src/components/modular/invoices/invoiceFormParts.tsx.
- Why: user asked to restyle what's inside the drawers.
- Watch:
  - Only appearance changed. The forms' fields, order, validation, drafts and saves are the classic ones.
  - "Clear draft" and other danger buttons are now quiet red buttons, not solid red. They still act straight away, as before.
  - Button corners are 22px, so a label that wraps to two lines (the narrow Add CRM stock drawer) gives a rounded rectangle, not a capsule.
  - Compact table controls (`aqua-ctl`) keep their look.
  - Checked in a browser with fixture data only: 12 create drawers in light, dark and on a phone, the four new-UI dialogs, and a classic drawer. Nothing was saved or sent. No DOM tests.

### 2026-12-16 — New UI: dialog contents rebuilt in the prototype design

- What: inside `/app`, four dialogs now have new-UI contents, not only the new-UI frame:
  - Invoice view (Billing → Invoices):
    - The title is the invoice number, with "Issued on …" under it and Paid / Delivery / GST chips. The delivery chip shows the date and who delivered on hover, as classic.
    - Customer opened and Invoice enrichment are two status cells.
    - Customer and GST details are label / value rows.
    - Products are a table: name and serial, quantity, item total with base and GST under it, and a grand total row. `productPrice` is the line value, as classic.
    - Payment method and reference.
    - Footer: Close, Customer view, Admin view.
  - Send stock status (Catalog → Stock):
    - Products / Units / Total valuation figures.
    - A products table that scrolls.
    - The WhatsApp number (the same saved draft) beside the message preview with Copy.
    - Footer: Clear draft, Close, Send stock status.
  - Send WhatsApp message (Broadcasts):
    - A customer row (initial, name, phone, total spent) and the same template form.
    - Footer: Cancel, Send WhatsApp.
  - New broadcast (was "Compose message"):
    - Message (title and template form).
    - Recipients: a Selected / High value / All switch with the selected count. High value shows the minimum amount; Selected shows a list of tick boxes with each customer's email, phone and spend; All shows a note.
    - The failures list.
    - Footer: Clear draft, Close, Send to N customers.
- Every one uses the new `NuiDialog`:
  - Header with a round close button; the body scrolls; buttons sit in a footer bar.
  - On phones it is a bottom sheet with the buttons stacked.
  - Escape and a scrim click close it, and Tab stays inside. Focus returns to the button that opened it. An open dropdown inside takes Escape first.
  - A short rise-in, off with reduced motion.
- Same state, drafts, validation and send calls as classic. Classic dialogs are unchanged.
- How:
  - `newui/NuiDialog.tsx` (with `NuiDialogSection`, `NuiFacts`).
  - `newui/billing/InvoiceViewDialog.tsx` has the same props as `AquaInvoiceViewDialog`; InvoicesScreen uses it.
  - `modular/stock/useStockStatusSend.ts` holds the phone draft, totals, message, copy and send, moved unchanged from `StockStatusSendDialog`. `newui/catalog/StockStatusDialog.tsx` uses it, and `StockDialogs` takes an optional `SendDialog`, which StockScreen passes.
  - `newui/customers/BroadcastsDialogs.tsx` uses the same `useBroadcastsScreen` state as the classic `BroadcastDialogs`; BroadcastsScreen uses it.
  - The previous entry's frame classes are removed from the classic invoice, stock and broadcast dialogs, which /app no longer renders; `useModalLook` keeps only the AI popover. Their `role="dialog"` and labelled titles stay.
- Files:
  - New: src/newui/{NuiDialog.tsx,billing/InvoiceViewDialog.tsx,catalog/StockStatusDialog.tsx,customers/BroadcastsDialogs.tsx}, src/components/modular/stock/useStockStatusSend.ts.
  - Changed: src/newui/{dialogs.css,billing/InvoicesScreen.tsx,catalog/StockScreen.tsx,customers/BroadcastsScreen.tsx}, src/components/modular/stock/StockStatusSendDialog.tsx, src/components/tabs/{StockTab.tsx,NotificationsTab.tsx}, src/components/modular/invoices/invoiceView.tsx, src/components/ui/drawerTheme.ts.
- Why: user asked to restyle the dialogs' contents.
- Watch:
  - "Clear draft" is now a quiet button, not red; it still clears straight away, as classic.
  - The recipient list's React key now also uses phone and position, so customers without an email no longer share a key. Ticking still goes by email, as classic, so two such customers still tick together.
  - Closing is instant.
  - The template form (`WhatsAppTemplateForm`) keeps its Liquid fields.
  - Checked in a browser with fixture data only (desktop light and dark, phone, classic stock dialog; Escape, Tab and focus return). Nothing was sent. The invoice view and the single-message dialog weren't opened on a phone. No DOM tests.

### 2026-12-16 — New UI: dialogs, dropdown menus and the field AI popover in the prototype design

- What: inside `/app`, the pop-ups not built on the drawer now match the new-UI drawers and follow the app theme:
  - Centred dialogs: invoice view (Billing → Invoices), Send CRM stock status (Catalog → Stock), Send WhatsApp message and Compose message (Customers → Broadcasts). Each gets an opaque new-UI surface with the sheet radius, hairline border and shadow over a plain scrim (no blur). The header and footer use new-UI spacing and the title is 20px/650. On phones each is a bottom sheet.
  - Liquid dropdown menus (LiquidDropdown / LiquidMultiSelect / LiquidCombobox): a light or dark new-UI menu instead of the always-dark glass one, with accent-soft hover and the selected option in the accent colour.
  - The field AI popover (AIAssist): new-UI surface.
- Fixes (new UI):
  - These dialogs and menus render in a portal outside `.nui`, so their `dark:` styles followed the OS setting, not the app theme. They now follow the app theme.
  - The two Broadcasts dialogs (z-50) sat under the dock; they are now above it.
  - On phones the stock-status dialog's header was pushed off the top; it now stays on screen and the body scrolls.
  - Primary and danger buttons in light dialogs get the same readable accent and red as in light drawers.
- Classic dialogs and menus are unchanged.
- How:
  - `useModalLook()` in `components/ui/drawerTheme.ts` returns class names (scrim, panel, head, title, body, foot, popover). They are empty outside /app.
  - The dialogs append them to their existing classes. Liquid menus add `nui-layer nui-modal nui-menu` when `useDrawerLook()` is "newui".
  - Styles: `newui/dialogs.css`.
  - Tailwind `darkMode` gains `&:is(html.dark .nui-modal *)`.
  - The dialogs also get `role="dialog"`, `aria-modal` and a labelled title (both UIs).
- Files:
  - New: src/newui/dialogs.css.
  - Changed: src/components/ui/{drawerTheme.ts,liquid.tsx}, src/components/modular/invoices/invoiceView.tsx, src/components/modular/stock/StockStatusSendDialog.tsx, src/components/tabs/NotificationsTab.tsx, src/components/ai/AIAssist.tsx, src/newui/{NewApp.tsx,drawers.css}, tailwind.config.js.
- Why: user asked to rebuild the other dialogs after the drawers.
- Watch:
  - The dialogs' contents (cards, uppercase labels, Liquid buttons) keep their classic markup. Only the frame and colours change.
  - Opening still uses the classic framer-motion scale, which ignores reduced motion (as before). Closing animates as before.
  - Not changed: the classic-only invoice delete confirm (the new UI has its own), the upload progress pop-up, the lock and re-login screens, and browser confirm / prompt boxes.
  - Tailwind config changes need a dev-server restart.
  - Checked in a browser with fixture data only (desktop light and dark, phone, classic stock dialog). Nothing was sent or saved. The invoice view and the single-message dialog weren't opened on a phone. No DOM tests.

### 2026-12-16 — New UI: drawers in the prototype design

- What: inside `/app`, every drawer (`ResizableFloatingSidebar`, so `SidebarDialog` and the forms, confirms and detail drawers built on it) now looks like the prototype:
  - A floating panel 12px from the edges with the new-UI surface, border, shadow and corner radius; it follows the app theme (light or dark) instead of being always dark.
  - Header with the title, subtitle and a round close button; toolbar, body and footer bar in the new-UI spacing; the resize handle is a thin grip line.
  - The panel slides in and the scrim fades in (no animation with reduced motion). On phones it is a bottom sheet with a grab handle.
  - In light mode the classic content inside it (white text, white/5 fills, white borders, slate-900 panels, tinted 100–300 text, Liquid fields and buttons) is mapped to the new-UI text, line and fill colours, so it stays readable.
- Classic drawers are unchanged (always dark).
- How:
  - `components/ui/drawerTheme.ts`: `DrawerLookContext` ("classic" by default; NewApp provides "newui") and `useHtmlDark`, which watches html.dark.
  - `ResizableFloatingSidebar` renders the new-UI classes when the look is "newui". With app dark it adds `dark`, so the existing dark styles apply.
  - Styles: `newui/drawers.css`. The new-UI tokens also apply to `.nui-layer`, because drawers render in a portal outside `.nui`.
  - Tailwind `darkMode`: OS dark no longer applies inside `.nui-layer`, and `dark:` applies inside a drawer only when it has the `dark` class.
- Files:
  - New: src/components/ui/drawerTheme.ts, src/newui/drawers.css.
  - Changed: src/components/ui/ResizableFloatingSidebar.tsx, src/newui/{NewApp.tsx,newui.css}, tailwind.config.js.
- Why: user asked to rebuild the drawers next.
- Watch:
  - Closing is instant (no exit animation), as before.
  - Menus a drawer opens in a portal keep the page theme.
  - Dialogs not built on the drawer (e.g. the Claude fill dialog and the custom liquid-panel pop-ups) are unchanged.
  - The fields and buttons inside drawers are still the Liquid controls, recoloured.
  - Tailwind config changes need a dev-server restart.
  - Checked in a browser with fixture data only: 12 create drawers in light, dark and on a phone, the Site data detail drawer, and a classic drawer. Nothing was saved. No DOM tests.

### 2026-12-16 — New UI: SEO → SEO control rebuilt in the prototype design (SEO workspace done)

- What: `/app/seo/seo` now renders its own `SeoControlScreen` (it showed the classic control center under the new header):
  - Header "SEO control" with the recommendations chip, Fill with Claude (N) and Add SEO (N).
  - 4 summary cards (Total pages, Complete, Incomplete, Needs SEO); a click picks that status filter, as the classic cards did.
  - Search pill ("/" focuses it; page, page key, route or SEO title, as classic), Status pill, Refresh.
  - SEO coverage table: Page (and type), Page key, Route, SEO status chip, Missing. Under each row "Edit / review", "Review suggestion" or "Add SEO" (classic's third label is "NEEDS SEO") and Fill with Claude when not complete; a row click opens the editor. Pages of 25/50/100.
  - Google product readiness table (Product, Merchant status, Identifiers, Google category, Missing; "N/M ready") and the three indexing endpoints.
  - The same editor drawer (deep links, browser drafts, JSON and bulk import, Claude fill, Approve & Save, Enable / Disable) and Claude dialog.
- How: `components/tabs/useSeoControl.ts` holds the helpers, state, loaders, deep links, drafts, imports, Claude fill and saves, moved unchanged from `SeoTab`. `SeoControlDialogs` (exported from SeoTab.tsx) holds the editor drawer and Claude dialog. SeoTab is classic only again (its `layout` prop is gone; the classic look is unchanged).
- Files:
  - New: src/components/tabs/useSeoControl.ts.
  - Changed: src/components/tabs/SeoTab.tsx, src/newui/seo/{SeoControlScreen.tsx,seoScreens.css}.
- Why: user asked to rebuild the SEO screens' insides.
- Watch:
  - SeoTab's 12 existing lint problems moved with the code into useSeoControl.ts.
  - The drawer keeps its classic look. Checked in a browser with fixture data only (desktop, phone, dark, classic); nothing was saved, the Claude dialog was opened and closed. No DOM tests.

### 2026-12-16 — New UI: SEO → Keywords rebuilt in the prototype design

- What: `/app/seo/keywords` now renders `KeywordsScreen`:
  - 6 summary cards (Site readiness, Critical pages, Keywords tracked, Strong, Weak, Failing), the on-page-score note, the re-score banner.
  - "SEO checks: filled vs missing" panel: progress bar, filled / missing / checks, five before/after cards against the baseline, New baseline (same stored baseline as classic).
  - The unmatched-page-key warning and the SEO load error, as classic.
  - Filled & missing / Keyword rankings / Page rankings switch:
    - Filled & missing: "What improved since …" list and the checks table by group (filled, missing, coverage, since baseline). "Where" on a check opens the pages missing it in a drawer (classic expands the row).
    - Keyword rankings: search ("/"), Status, Page type, Keyword source and Sort pills, Clear filters; table Rank, Keyword, Page, Score, Why it's failing. A row click or Details opens the keyword's checks, readiness issues, keyphrases and suggestions in a drawer.
    - Page rankings: search, Page type, Priority, Clear filters, Fill critical with Claude (N); table Rank, Page, Score (with the change after a re-score), Priority, Breakdown, Missing keyphrases, Top issue. Fix (or Details) and Fill with Claude under each row; the drawer holds the same keyphrase, fix and keyword panels as classic, with Fill with Claude in its footer.
  - Pages of 25/50/100 replace "Show 50 more".
- How: `modular/ai/useSeoKeywords.ts` holds the options and the coverage, keyword-table and page-ranking logic (`useSeoCoverage`, `useKeywordTable`, `usePageRankings`), moved unchanged from `SeoView`. `modular/ai/useCoverage.ts` holds the labels and sums moved from CoverageReport. SeoView exports `KeywordDetail`, `ScoreDelta` and the new `PageRankDetail` (the classic expanded page row). Classic keeps its layout.
- Also: in the new-UI SEO filter rows, the primary pill no longer wraps (it made the pills tall on phones).
- Files:
  - New: src/newui/seo/KeywordsScreen.tsx, src/components/modular/ai/{useSeoKeywords.ts,useCoverage.ts}.
  - Changed: src/components/modular/ai/{SeoView.tsx,CoverageReport.tsx}, src/newui/seo/{SiteToolsScreen.tsx,seoScreens.css}.
- Why: user asked to rebuild the SEO screens' insides.
- Watch:
  - The prototype's Competing column and Columns picker aren't built (classic has no competing count).
  - Checked in a browser with fixture data only (desktop, phone, dark); nothing was saved, the Claude dialog wasn't opened. No DOM tests.

### 2026-12-16 — New UI: SEO → Autopilot rebuilt in the prototype design

- What: `/app/seo/autopilot` now renders `AutopilotScreen`:
  - The re-score banner after Apply (same text as classic).
  - 7 summary cards: Site score now, Projected (green when higher), Pages to improve, Total score gain, Weak copy (amber), AI drafts, Catalog edits (red; manual changes).
  - Options as three tick cards (Fix SEO records, Rewrite weak copy with AI, Add top keyphrases); AI is disabled when the server has no AI, as classic.
  - Scope switch (All pages (N) / Top 10 / Critical only), Select all / Select none, Stop drafting, "1. Draft AI copy (N) ~X min" and "Apply N pages" (asks first, as classic); drafting progress and failures.
  - Pages table: Include tick box, #, Page (type, title, priority, storefront link; dimmed when out of scope), Score (now → projected), Gain, Changes (tags), Copy. "Changes (N)" under each row and a row click open the page's planned changes in a drawer (classic expands the row).
- How: `modular/ai/useAutopilot.ts` holds the plans, scope, selection, AI drafting and apply, moved unchanged from `AutopilotView`. `PlanDetail` (exported from AutopilotView.tsx) is the expanded panel, used in both. Classic keeps its layout.
- Files:
  - New: src/newui/seo/AutopilotScreen.tsx, src/components/modular/ai/useAutopilot.ts.
  - Changed: src/components/modular/ai/AutopilotView.tsx, src/newui/seo/{SiteToolsScreen.tsx,seoScreens.css}.
- Why: user asked to rebuild the SEO screens' insides.
- Watch:
  - Checked in a browser with fixture data only (desktop, phone, dark); one Apply of 3 pages went to a mock that echoes the record. AI drafting wasn't run (no AI in the fixture). No DOM tests.

### 2026-12-16 — New UI: SEO → Site data rebuilt in the prototype design

- What: `/app/seo/site-data` now renders `SiteDataScreen`:
  - 6 summary cards: Products, Categories, Subcategories, Blogs, SEO records ("N pages without one", amber when above zero), Target keywords.
  - Search pill ("/" focuses it; title, URL or keyword, as classic), Page type pill, SEO record pill (Any / Missing only; replaces the classic tick box), Critical only (N) toggle, Clear filters, and Fill with Claude (N) (same targets, up to 10, asks first).
  - Pages table: Page (type, title, storefront link), SEO record (Yes / Missing chip), Readiness (score bar), Words, Keywords, Links in (+ listing), Links out; every column sorts. Details and Fill with Claude under each row (Fill only where classic offers it). Pages of 25/50/100 replace "Show 60 more".
  - A row click (or Details) opens the page details in a drawer: SEO title, meta description, catalog keywords, readiness issues, linked from, links out (classic expands the row); Fill with Claude in the drawer footer when the page needs it.
- How: `modular/ai/useSiteDataView.ts` holds the filters, look-ups and Claude fill, moved unchanged from `SiteDataView`, plus `detailFor(page)`. `PageDetail` is exported from SiteDataView.tsx and used in both. The drawer renders the classic parts (it is always dark).
- Files:
  - New: src/newui/seo/SiteDataScreen.tsx, src/components/modular/ai/useSiteDataView.ts.
  - Changed: src/components/modular/ai/SiteDataView.tsx, src/newui/seo/{SiteToolsScreen.tsx,seoScreens.css}.
- Why: user asked to rebuild the SEO screens' insides.
- Watch:
  - The prototype's Columns picker isn't built; it also has no summary cards, kept here because classic has them.
  - Checked in a browser with fixture data only (desktop, phone, dark); the Claude dialog was opened, not run. No DOM tests.
