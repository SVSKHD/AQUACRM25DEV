# Change log archive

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

### 2026-12-16 — New UI: SEO → Interlinking rebuilt; SEO parts in the new-UI style

- What:
  - `/app/seo/interlinking` now renders `InterlinkingScreen` (prototype layout): 6 summary cards (Contextual links, Orphan pages and Taxonomy gaps amber when above zero, Broken links red, Unlinked mentions, No contextual links); search pill ("/" focuses it; page or target, as classic), Issue pill (each kind with its count, replaces the classic chip row), Severity pill, Clear filters; a Findings table with Severity, Page (type, title, storefront link), Issue (kind, message, suggestion) and Link to (target and anchor). Copy link HTML under rows that have a link to add (same text and "Copied" as classic). Pages of 20/50/100 replace "Show 60 more".
  - Inside /app, the shared SEO parts (`StatCard`, `Pill`, `TypeBadge`, `RouteLink`, `ScoreBar` in SiteParts) use the new-UI cards, chips and colours, on every SEO screen. Classic is unchanged.
- How: `modular/ai/useInterlinking.ts` holds the filters, counts and copy, moved unchanged from `InterlinkingView` (plus `linkSnippet`). `modular/ai/siteUi.ts` holds `SiteUiContext`, set to "newui" by `AIAssistantTab layout="newui"`. `AIAssistantTab` takes `views` (replacement components with the classic views' props); `SiteToolsScreen` passes the rebuilt ones. Styles in `newui/seo/seoScreens.css`; "/" in `newui/seo/useSlashFocus.ts`.
- Files:
  - New: src/newui/seo/{InterlinkingScreen.tsx,seoScreens.css,useSlashFocus.ts}, src/components/modular/ai/{useInterlinking.ts,siteUi.ts}.
  - Changed: src/components/modular/ai/{InterlinkingView.tsx,SiteParts.tsx}, src/components/tabs/AIAssistantTab.tsx, src/newui/seo/SiteToolsScreen.tsx.
- Why: user asked to rebuild the SEO screens' insides.
- Watch:
  - The prototype's Columns picker and "…" row menu aren't built.
  - Checked in a browser with fixture data only (desktop, phone, dark); the classic view wasn't opened (classic picks it from the sidebar), its code only moved into the hook. No DOM tests.

### 2026-12-16 — New UI: SEO → SEO control under the new-UI header (Content and SEO workspaces done)

- What: `/app/seo/seo` renders `SeoControlScreen`: the new-UI header "SEO control" with the classic description as the lede; below it the classic SEO & Indexing Control Center (coverage, filters, editor drawer, Fill with Claude, Google product readiness, indexing endpoints), unchanged.
- Fix (both UIs): the "Storefront recommendations connected / unavailable" chip had pale text made for dark panels, so it was unreadable in light mode; it now has dark green / amber text in light mode.
- How: `SeoTab` takes `layout` ("classic" | "newui"); `SeoFrame` is TabInnerContent in classic and the new-UI header in /app. `newui/seo/SeoControlScreen.tsx` renders it with `layout="newui"`.
- Files:
  - New: src/newui/seo/SeoControlScreen.tsx.
  - Changed: src/components/tabs/SeoTab.tsx, src/newui/WorkspacePanel.tsx.
- Why: user asked for the Content and SEO screens next.
- Watch:
  - Only the header is new; the panels keep their classic look. SeoTab's 12 existing lint problems are unchanged.
  - Checked in a browser with empty fixture data only (desktop, phone, dark, classic); nothing was saved. No DOM tests.

### 2026-12-16 — New UI: Content → Assistant and SEO → Keywords, Autopilot, Interlinking, Site data under the new-UI header

- What: `/app/content/assistant` and `/app/seo/{keywords,autopilot,interlinking,site-data}` render `SiteToolsScreen`: the new-UI header (left-aligned sentence-case title: AI assistant, SEO & keywords, SEO autopilot, Interlinking, Site data; the classic description as the lede) with "Data from … · loaded …" and a Refresh data pill beside it (not on the Assistant). The chat and the four views below are the classic ones (same site data, services, Claude fill and drawers); with the dark-mode fix of the previous entry they are readable in app dark mode.
- How: `AIAssistantTab` takes `layout` ("classic" | "newui"); its `Frame` is TabInnerContent in classic and the new-UI header in /app. `newui/seo/SiteToolsScreen.tsx` renders it with `layout="newui"` (keyed by view).
- Files:
  - New: src/newui/seo/SiteToolsScreen.tsx.
  - Changed: src/components/tabs/AIAssistantTab.tsx, src/newui/WorkspacePanel.tsx.
- Why: user asked for the Content and SEO screens next.
- Watch:
  - Only the header is new: the views keep their classic stat cards, tables and controls (the prototype shows them much like classic).
  - Checked in a browser with fixture data only (desktop, phone, dark); nothing was saved. No DOM tests.

### 2026-12-16 — New UI: Content → Automation settings in the prototype frame; app-theme dark mode inside /app; readable request banner

- What:
  - `/app/content/automation-settings` renders `AutomationSettingsScreen`: header "Automation settings" with the lede, a row of section links (Schedule, Topic mix, Instagram, …, Providers and keys; only the sections the server sends) that jump to each section, the sections as plain cards, and the Save bar sticking above the dock while there are unsaved changes. The form itself is the classic one: same fields, validation, Save / Discard, keys and tests.
  - Fix (new UI): Tailwind `dark:` styles inside `/app` now follow the app theme (html.dark), not the OS setting. Classic screens shown in the new UI (this form, Assistant, the SEO screens) had dark text on dark cards in app dark mode, and light text on light cards with app light + OS dark. The classic shell still follows the OS, as before.
  - Fix (both UIs): `SidebarRequestBanner` (e.g. "Changes saved", "Could not load") had light text made for the dark drawers, so on light pages it was unreadable; it now has dark text in light mode. Drawers are unchanged.
- How: `ContentAutomationTab` takes `layout` ("classic" | "newui"). With "newui", `Frame` swaps TabInnerContent for the new-UI header and section links (read from the rendered sections), and `Section` renders a plain card with an id. tailwind.config `darkMode`: `@media (prefers-color-scheme: dark) { &:is(:not(.nui *)) }`, `&:is(html.dark .nui *)`, `&:is(.aquacrm-dialog-shell *)` (`:is(…)` so it can sit before pseudo-elements; a bare `:not(…)` broke the build).
- Files:
  - New: src/newui/content/AutomationSettingsScreen.tsx.
  - Changed: src/components/tabs/ContentAutomationTab.tsx, src/components/ui/liquid.tsx, tailwind.config.js, src/newui/content/contentScreens.css, src/newui/WorkspacePanel.tsx.
- Why: user asked for the Content and SEO screens next; the dark text showed up while checking this screen.
- Watch:
  - The fields keep their Liquid look. Tailwind config changes need a dev-server restart.
  - Pre-existing, not changed: the classic shell with app light + OS dark still shows light text on light panels.
  - Checked in a browser with fixture data only (desktop, phone, dark, OS dark, classic); one Save went to a mock. No DOM tests.

### 2026-12-16 — New UI: Content → Blog automation (slot board) rebuilt in the prototype design

- What: `/app/content/slots` now renders `SlotBoardScreen`:
  - Header "Blog automation" with the Day picker and Refresh; a summary line (slots drafted, jobs needing attention in red, spare posts ready, last update).
  - The load error and the "Automation is off" notice with Open settings (opens Content → Automation settings in the new UI).
  - Health and watchdog card: blog job and watchdog lines (failed in red), findings, Cloudinary / disk use; Check now and Run blog job now with settings.manage, as classic.
  - Slots: topic mix line, one card per slot (status chip, 6-step bar with failed / current steps, what is happening, banner or illustration, title / topic, words, attempts, last error, warnings), and the planned slots that have no job.
  - Card actions as classic: Open draft / Open in Social Posts, Details (job drawer), Retry or Resume, Run now, Skip (asks first), History.
  - Sections for Instagram posts (Open Social Posts), Images for existing blogs (Add images to blogs with settings.manage) and Spare posts.
- How: `components/tabs/useSlotBoardScreen.ts` holds the loader, 30-second refresh, actions and confirm, moved unchanged from `ContentSlotBoard`. `SlotBoardDialogs` (exported from ContentSlotBoard.tsx) holds the job drawer, banner drawer and skip confirm. `modular/content/contentHealth.ts` holds `jobLineState` and `useHealthRun`, moved from ContentHealthPanel. The classic board keeps its layout.
- Files:
  - New: src/newui/content/SlotBoardScreen.tsx, src/components/tabs/useSlotBoardScreen.ts, src/components/modular/content/contentHealth.ts.
  - Changed: src/components/tabs/ContentSlotBoard.tsx, src/components/modular/content/ContentHealthPanel.tsx, src/newui/content/contentScreens.css, src/newui/WorkspacePanel.tsx.
- Why: user asked for the Content and SEO screens next.
- Watch:
  - The drawers keep their classic look.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); one Retry went to a mock, the skip confirm was cancelled. No DOM tests.

### 2026-12-16 — New UI: SEO → Page SEO rebuilt in the prototype design

- What: `/app/seo/page-seo` now renders `CommerceAdminScreen` with a new `seo` view (it showed the classic Commerce Admin panel):
  - Header "Page SEO" with Create page SEO (N).
  - Search pill ("/" focuses it): searches on the server as classic does (page 1, every keystroke). Status pill (Active / Disabled, narrows the loaded page), Refresh.
  - Table: Page (page key, route), Search preview (title, canonical URL or route, description or "No description provided"), Social (Configured / Default), Status chip. Edit and Disable / Enable under each row (same update call and toast as classic); a row click edits. Server pages with Previous / Next.
  - The create/edit form opens in a drawer (classic shows it under the list).
- How: `CommerceAdminScreen` gets the `seo` view (copy, columns, actions, status from `active`); its search box uses the hook's server search for this view only. The form is the shared `CommerceAdminForm` SEO form. The classic Commerce Admin tab is unchanged.
- Files: src/newui/admin/{CommerceAdminScreen.tsx,adminScreens.css}, src/newui/WorkspacePanel.tsx.
- Why: user asked for the Content and SEO screens next.
- Watch:
  - The server sends 5 records a page (classic limit), so the table's own pager stays on one page; use Previous / Next below it.
  - Checked in a browser with fixture data only (desktop, phone, dark); one Disable went to a mock. No DOM tests.

### 2026-12-16 — New UI: Content → Blogs rebuilt in the prototype design

- What: `/app/content/blogs` now renders `BlogsScreen`:
  - Header "Blogs" with Blog automation (opens Content → Blog automation in the new UI) and New blog (N).
  - 4 summary cards: Total, Published (green), Drafts, AI drafts to review (amber when above zero). Published and Drafts toggle the status filter, as the classic buttons did.
  - Search pill ("/" focuses it), Status, Category (one category or all; classic multi-select still works in classic) and Sort pills, Grid | List switch (same remembered choice as classic), Refresh. "Showing X of Y blogs" with Select all and Clear filters.
  - Grid: cards with tick box, Draft / Published and AI chips, cover, title, category · date, first 3 tags; Preview, Publish or To drafts, Delete. A card click edits.
  - List: table with Blog (cover, title, excerpt), Category, Status, Created, Tags and tick boxes; Preview / Edit / Publish or To drafts / Delete under each row; a row click edits.
  - The bulk bar (Select all N, Deselect all, Publish N, To drafts N, Delete N, progress while it runs) and the load error with Retry.
- How: `modular/products/tabInnerContent/useBlogsScreen.ts` holds the options, loader, filters, selection, status changes, bulk runs and saves, moved unchanged from `ProductInnerBlog` (it now also returns `setSelectedIds` for the table's tick boxes). `BlogDialogs` (exported from ProductInnerBlog.tsx) holds the editor, preview and delete dialogs. The classic screen keeps its layout.
- Files:
  - New: src/newui/content/{BlogsScreen.tsx,contentScreens.css}, src/components/modular/products/tabInnerContent/useBlogsScreen.ts.
  - Changed: src/components/modular/products/tabInnerContent/ProductInnerBlog.tsx, src/newui/WorkspacePanel.tsx.
- Why: user asked for the Content and SEO screens next.
- Watch:
  - The dialogs keep their classic look. Delete asks first, as classic; bulk actions don't.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); one bulk publish went to a mock. No DOM tests.

### 2026-12-16 — Drawers: readable text in light mode (both UIs)

- What: every drawer (`ResizableFloatingSidebar`, so `SidebarDialog` and the forms, confirms and detail drawers built on it) has an always-dark surface, but in light mode its content used the light theme: dark text on the dark surface (e.g. the Environment drawer's current value and the Multi-line / Secret labels, "GST bill", "Email verified"), bright grey inputs, and light panels such as the product drawer's "AI title and typo corrections", Stock valuation and the Quotation / Pre-invoice product sections. Drawers now look the same in light and dark mode: the dark look they already had in dark mode.
- How: the drawer shell gets the `dark` class, so the `.dark` theme tokens (`--aqua-*`, `--liquid-control-*`) and the existing `.dark …` rules apply inside it. Tailwind `dark:` variants still follow the OS setting everywhere, and now also apply inside the drawer shell (`darkMode` variant in tailwind.config.js). Nothing outside drawers changes.
- Files: src/components/ui/ResizableFloatingSidebar.tsx, tailwind.config.js.
- Why: user asked to fix the drawer text after the Environment screen showed dark text on the dark drawer.
- Watch:
  - Changing tailwind.config needs a dev-server restart to show.
  - Menus a drawer opens in a portal (dropdown lists) keep the page theme.
  - Checked in a browser with fixture data only: 12 create drawers in light mode against dark mode, plus the Environment edit drawer; nothing was saved. No DOM tests.

### 2026-12-16 — New UI: Admin → Environment rebuilt in the prototype design (Admin workspace done)

- What: `/app/admin/environment` now renders `EnvironmentScreen`:
  - Header "Environment" with Import .env / JSON, Firebase service account and New variable (N); only with settings.manage, disabled as in classic (no encryption key, or while loading).
  - The same alerts as classic: encryption key missing, variables that failed to load at the last start, load error with Try again, and the dismissible restart note. The restart / settings.manage note below them.
  - Search pill ("/" focuses it; by key only, never values, as classic) and Kind pill (All / Secret / Plain / Needs attention, new; narrows the loaded list), Refresh.
  - Table: Key (and description), Value (masked as classic; "Not readable" in red), Type (Secret / Plain chip), Updated (time and by whom), Status (Not readable / Not in effect chips, or "In effect").
  - Edit / Delete under each row with settings.manage; a row click edits. Without settings.read: the same no-access message.
- How: `EnvironmentSettings` (SettingsTab.tsx) is exported and takes an optional `View` component with the same props as `EnvironmentView`; loading, saves, imports and every dialog stay there. The classic tab is unchanged.
- Files:
  - New: src/newui/admin/EnvironmentScreen.tsx.
  - Changed: src/components/tabs/SettingsTab.tsx, src/newui/admin/adminScreens.css, src/newui/WorkspacePanel.tsx.
- Why: user asked for the Admin screens next.
- Watch:
  - The dialogs keep their classic look. Pre-existing (all drawers): the drawer surface is always dark but uses the app theme's text colours, so in light mode some text in it (here the current value and the Multi-line / Secret tick labels) is dark on dark.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); placeholder values, nothing was saved, imported or deleted. No DOM tests.

### 2026-12-16 — New UI: Admin → Scheduled jobs rebuilt in the prototype design; readable run/delete confirm

- What: `/app/admin/jobs` now renders `JobsScreen`:
  - Header "Scheduled jobs" with New job (N; needs jobs.manage, disabled until the actions load).
  - Search pill ("/" focuses it; same debounced server search by name) and Enabled, Status, Action and Type pills (the same server filters), Refresh.
  - Table: Name (Built-in chip, description), Action, Schedule, Enabled (switch; same pause/resume call, disabled without jobs.manage or while saving), Next run (Paused / Running now / Due / "in 5 h" with the time in the job's zone), Last status (Success / Failed / Running chip, error on hover, "18 h ago"), Runs ("N failed" in red).
  - Under each row: Run now (disabled while running; messaging jobs ask first, as classic), Edit, History, Delete (custom jobs only, same confirm). A row click opens the job detail page (classic layout).
  - Server pages with Previous / Next; the same "no jobs.read" message.
- Fix (both UIs): the run/delete confirm showed its message in black on the always-dark dialog, so "This job sends real messages…" was unreadable in light mode; it is now light text.
- How: `components/tabs/useJobsScreen.ts` holds the filters, loader, auto refresh, enable switch, run / delete / save handlers, moved unchanged from `JobsTab`. `JobsDialogs` (exported from JobsTab.tsx) holds the form drawer and the confirm. The classic tab keeps its layout.
- Files:
  - New: src/newui/admin/JobsScreen.tsx, src/components/tabs/useJobsScreen.ts.
  - Changed: src/components/tabs/JobsTab.tsx, src/components/modular/jobs/JobConfirmDialog.tsx, src/newui/admin/adminScreens.css, src/newui/WorkspacePanel.tsx.
- Why: user asked for the Admin screens next.
- Watch:
  - The job detail page, form drawer and confirm keep their classic look.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); the resume switch went to a mock, no job was run or deleted. No DOM tests.

### 2026-12-16 — New UI: Admin → Coupons, Payments, Referrals, Staff, Roles, Audit log rebuilt in the prototype design

- What: `/app/admin/{coupons,payments,referrals,staff,roles,audit}` now render `CommerceAdminScreen`:
  - Header with the title and, where classic has one, Create coupon / campaign / staff / role (N).
  - Search pill ("/" focuses it) and pills: Status (Coupons, Payments, Staff, Roles), Role (Staff), Resource (Audit log); Refresh. New: these narrow the loaded records only; the server calls are the classic ones.
  - Tables: Coupons (code, discount with max and minimum order, valid dates, used / limit, status), Payments (transaction and order, gateway, amount, status, created), Staff (name, email, role or "Legacy admin", status), Roles (name with System chip, description, permission count, status), Audit log (date and time, actor or "System", action, resource and id). Status chips are coloured.
  - Under each row: Edit / Archive (coupons; Archive disabled when archived), Reconcile (payments), Edit / Disable or Enable (staff), Edit / Archive (roles; both disabled for system roles), Edit (campaigns). A row click opens the edit form. Coupons and Payments keep the server pages (Previous / Next).
  - Payments: the gateway list with an Enabled switch (same update as the classic button).
  - Referrals: 3 summary cards (Active campaigns, Referrals, Rewards pending), a Campaigns / Referrals / Rewards switch; Referrals and Rewards list everything loaded (classic shows the first 5), rewards keep Approve / Reject.
  - The create/edit form opens in a drawer (classic shows it under the list).
- How: `components/tabs/useCommerceAdminScreen.ts` holds the helpers, loader, saves and every action, moved unchanged from `CommerceAdminTab`, plus `commerceFormTitle`. `components/tabs/CommerceAdminForms.tsx` (`CommerceAdminForm`) holds the role, staff, coupon, campaign and page SEO forms, moved unchanged. The classic tab (also SEO → Page SEO in the new UI) keeps its layout and shows the same form inline. The UI audit baseline moves the forms' raw controls to the new file.
- Files:
  - New: src/newui/admin/{CommerceAdminScreen.tsx,adminScreens.css}, src/components/tabs/{useCommerceAdminScreen.ts,CommerceAdminForms.tsx}.
  - Changed: src/components/tabs/CommerceAdminTab.tsx, src/newui/WorkspacePanel.tsx, scripts/ui-consistency-baseline.json.
- Why: user asked for the Admin screens next.
- Watch:
  - The form keeps its classic look inside the drawer. Archive and reconcile still run without a confirm (same as classic).
  - Pre-existing: classic Commerce Admin picks its section from the sidebar, not `?sub=` in the address.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); writes went to a mock. No DOM tests. Jobs and Environment are still the classic tabs.

### 2026-12-16 — New UI: Catalog → Stock rebuilt in the prototype design (Catalog workspace done)

- What: `/app/catalog/stock` now renders `StockScreen`:
  - Header "CRM stock" with Send stock status and Add stock (N); same dialogs as classic.
  - 4 summary cards: Items ("N products to choose from"), Units, Stock value ("Quantity × distributor price"), Out of stock (amber). Same sums as classic.
  - Search pill ("/" focuses it; new: narrows the loaded list by product, stock ID, price, quantity or value) and Level pill (All / In stock / Out of stock, new), Refresh.
  - Table with Product (and stock ID), Quantity (amber chip at 0 or below), Distributor price, Value, Updated and Recent history (last 2 changes). Edit / Delete under each row; a row click edits.
- How: `components/tabs/useStockScreen.ts` holds the types, helpers, loaders, save, send and delete, moved unchanged from `StockTab`. `StockDialogs` (exported from StockTab.tsx) holds the form, send-status and delete dialogs. The classic tab keeps its layout.
- Files:
  - New: src/newui/catalog/StockScreen.tsx, src/components/tabs/useStockScreen.ts.
  - Changed: src/components/tabs/StockTab.tsx, src/newui/catalog/catalogScreens.css, src/newui/WorkspacePanel.tsx.
- Why: user asked for the Catalog screens next.
- Watch:
  - The dialogs keep their classic look. Five existing type errors moved with the code into useStockScreen.ts; the typecheck baseline stays 30.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); nothing was saved, sent or deleted. No DOM tests.

### 2026-12-16 — New UI: Catalog → Products, Categories, Subcategories rebuilt in the prototype design

- What:
  - `/app/catalog/products` renders `ProductsScreen`:
    - Header with Add product (N).
    - 4 summary cards: Products ("N inactive"), Active, Low stock ("5 or fewer"), Out of stock. Low and Out of stock toggle the stock filter, as the classic chips did.
    - Products (N) | Drafts (N) switch (classic also listed Categories / Subcategories there; they are their own sub-tabs here).
    - Search pill ("/" focuses it), Category (one category or all; classic multi-select still works in classic), Status, Stock and Sort pills, Grid | Table switch (remembered in this browser), Refresh. "Showing X of Y products" with Clear filters.
    - Grid: cards with first photo, title, brand · subcategory, price (struck price and "% off" when discounted), stock chip, Inactive chip, Edit and Delete. Table: Product (photo, title, brand · SKU), Category / Subcategory, Price, Stock, Status, with Edit / Delete under each row. A card or row click opens the editor.
    - Drafts: the same list (Resume, Delete draft, "Original product is no longer available").
    - The load error line with Retry.
  - `/app/catalog/categories` and `/app/catalog/subcategories` render `TaxonomyScreen`: header with Add category / Add subcategory (N), search, (Category pill for subcategories), Sort pill, Refresh; table with Title (photo, first line of the description), Category (subcategories), Products, Keywords (first 4); Edit / Delete under each row, row click edits.
- How: `components/tabs/useCatalogScreen.tsx` holds the types, options, helpers, loaders, filters, drafts, saves and deletes, moved unchanged from `ProductsTab`. `CatalogDialogs` (exported from ProductsTab.tsx) holds the product and taxonomy drawers, the upload pop-up and the delete confirm. The classic tab (also used for Content → Blogs) keeps its layout on top of them.
- Files:
  - New: src/newui/catalog/{ProductsScreen.tsx,TaxonomyScreen.tsx,catalogScreens.css}, src/components/tabs/useCatalogScreen.tsx.
  - Changed: src/components/tabs/ProductsTab.tsx, src/newui/WorkspacePanel.tsx.
- Why: user asked for the Catalog screens next.
- Watch:
  - The drawers and delete confirm keep their classic look. The prototype's Columns picker and "…" row menu aren't built.
  - The Category pill picks one category; a several-category pick made otherwise shows as "Several".
  - Checked in a browser with fixture data only (desktop, phone, dark, classic, Blogs); nothing was saved or deleted. No DOM tests.

### 2026-12-16 — Products in several categories/subcategories (merged with main); dropdowns no longer jump

- What: product drawer Category/Subcategory single dropdowns → `LiquidMultiSelect`s. Subcategories come from all selected categories (parent named when several); removing a category drops its subcategories. With 2+ selected, a list shows Primary / Make primary / Remove; the first entry is the primary (backend `category` / `subCategory`, used by the storefront breadcrumb, coupons and feeds). Save sends `category_ids` / `subcategory_ids` plus the primary single fields (`taxonomyPayload`). Product list: categories/subcategories shown joined, counts per category include every list entry, the category filter hides a product only when all its categories are hidden. Dropdowns (all `LiquidDropdown` / `LiquidMultiSelect`): direction fixed per open, upward menus pinned by `bottom`, list keeps its opening height while searching, hover no longer scrolls the list, list-only scrolling, no hover lift on triggers/options/inputs. Merge with main (2026-12-16): the product save still leaves out `claudeSeo`; Fill with Claude and Create with GPT Image now get every selected category/subcategory (plain titles, primary first) instead of only the primary. The save body is built by `productRequestBody` (form without `claudeSeo` + `taxonomyPayload` + user id), tested.
- Files: src/components/modular/products/{ProductFormPanel,SelectedTaxonomyList (new)}.tsx, productForm.ts, productForm.test.ts (new, 12), src/components/tabs/ProductsTab.tsx, src/utils/{productList,catalogRefs}.ts, productList.test.ts, src/components/ui/liquid.tsx, src/styles/liquidControls.css, docs/ELEMENTS.md
- Why: user wants one product linked to several categories, picked in the CRM product drawer. Backend support is live on main (AQUAKARTBACKEND Catalogue many-to-many C1–C4: `categories` / `subCategories`, `src/utils/productTaxonomy.js`, which accepts `category_ids` / `subcategory_ids`).
- Watch: existing products have only their primary until the backend C2 migration (`npm run catalog:m2m-migrate`, dry run first) runs on production. The storefront category pages don't use the new collection endpoints yet (Phase D). Coupons scoped to a category still match only the primary. Not checked in a browser: check 320/390 px, tablet, desktop and the upward-opening case.

### 2026-12-16 — Social Posts: Threads connection, cross-post switch, per-post Threads state

- What: (1) `ThreadsConnectionPanel` under the Instagram one on Social Posts: status badge (Connected / Check failed / Not checked yet / App removed / …), @username and account id (read by the server from the stored THREADS_ACCESS_TOKEN; no new login), token expiry with days left and the automatic renewal window, last renewal and its error, last check with the token fingerprint, permissions; with settings.manage Test connection, Renew token now (`POST /v1/social/meta/renew`), Connect / Reconnect Threads (threads.net OAuth through the shared `/v1/social/meta/callback`; returns `?meta=…&platform=threads`, which the Instagram panel now ignores). (2) "Also publish to Threads" switch in that panel (`settings.social.threads.crossPost`, saved with the new `contentAutomationService.patchSettings`, off by default). (3) PublishPanel: "Also post it to Threads" tick before publishing (`PUT /:id/threads-option`), then the Threads state (waiting / posting / on Threads with link / failed / uncertain / skipped with reason), "Post to Threads" / "Try Threads again" (`POST /:id/threads/retry`, confirm; uncertain warns about duplicates) and "Skip Threads" (`POST /:id/threads/skip`, lets cleanup run). Cards show a Threads badge; confirm texts say when Threads follows. `useThreadsCrossPost` shares the setting (1-minute cache).
- Files: src/components/modular/social/ThreadsConnectionPanel.tsx (new), src/hooks/useThreadsCrossPost.ts (new), src/utils/threads.test.ts (new, 8), src/components/modular/social/{PublishPanel,InstagramConnectionPanel}.tsx, src/components/tabs/SocialPostsTab.tsx, src/services/{metaConnectionService,socialPostsService,contentAutomationService}.ts, src/utils/{metaConnection,socialV2,socialPosts}.ts, docs.md
- Why: user wants Threads connected from the stored token with automatic renewal and approved Instagram pictures/Reels cross-posted to Threads (backend AQUAKARTBACKEND claude/upbeat-feynman-7zma69).
- Watch: needs the backend branch deployed (older servers: 404 → "Threads isn't available on the server yet"; no `social.threads`, so the switch and tick hide). Only Instagram posts published after the switch is on are sent automatically; older ones only with "Post to Threads". Not checked in a browser (no logged-in backend here); no DOM tests.

### 2026-12-16 — New UI: Customers → Broadcasts rebuilt in the prototype design (Customers workspace done)

- What: `/app/customers/broadcasts` now renders `BroadcastsScreen`:
  - Header "Broadcasts" with New broadcast (N; opens the same bulk compose dialog).
  - 3 summary cards: Total customers, High-value customers ("₹50,000 or more invoiced"), Messages sent. Same counts as classic.
  - Search pill ("/" focuses it; same client filter as classic) and Refresh (reloads customers and history with the same calls).
  - Table of customers built from invoices (highest spend first, as classic): Customer, Phone ("No phone"), Email, Total spent. Send WhatsApp under each row (disabled without a phone); a row click opens the same single-message dialog when there is a phone. Paging 10/25/50.
  - Message history: title, recipients ("High value (₹50,000+)", All, Selected), count, time, message, Sent/Draft chip and delete (same browser confirm).
- How: `components/tabs/useBroadcastsScreen.ts` holds the types, helpers, loaders, bulk send (confirm, 3 at a time, failure list, history record) and single send, moved unchanged from `NotificationsTab`. `BroadcastDialogs` (exported from NotificationsTab.tsx) holds the single-message and compose dialogs. The classic tab keeps its layout on top of them.
- Files:
  - New: src/newui/customers/BroadcastsScreen.tsx, src/components/tabs/useBroadcastsScreen.ts.
  - Changed: src/components/tabs/NotificationsTab.tsx, src/newui/customers/customersScreen.css, src/newui/WorkspacePanel.tsx.
- Why: user asked to continue with Broadcasts.
- Watch:
  - The dialogs keep their classic look. The prototype's row checkboxes ("Bulk message (N)") and Columns picker aren't built; recipients are still picked in the compose dialog.
  - Pre-existing (both UIs): customers with neither email nor phone share the empty key in the compose recipient list, so React warns and ticking one ticks both.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); nothing was sent and the delete confirm was dismissed. No DOM tests.

### 2026-12-15 — Add/Edit Product: Fill with Claude, Create with GPT Image, upload progress pop-up

- What: (1) `ProductClaudeFill` at the top of the product form (enabled once the name has 3+ characters): asks first (lists what it writes, optional note), then a review with ticks for Description (sanitised HTML preview), Keywords and "SEO for the product page"; "Use selected" fills the form. The SEO goes into `form.claudeSeo` (kept in the draft, not sent with the product) and shows as an editable card ("Don't save SEO" removes it); after a successful save `ProductsTab.saveClaudeSeo` calls `POST /admin/seo/claude-apply` with `productPageKey(slug || title)`. (2) `ProductImageCreator` in Photos: "Clean up first photo" (needs a photo) and "Generate from text" (amber warning: may not match the real product, no brand marks). The dialog loads GPT Image status (ready/problems, price of this picture, budget left, pictures today; blocks when over budget/limit), then makes one paid picture (requestId kept after a network failure so Try again can't pay twice), shows it, and offers Add as main photo / Add as extra photo / Discard. (3) Upload progress: product create/update now use `ApiService.sendWithProgress` (XHR, real upload %); `UploadProgressPopup` (bottom-centre, above drawers) shows "Adding <name> · Uploading 3 photos (2 new, 2.4 MB)… 45%", then "Storing photos and saving…", then Done (fades) or the error (stays until closed). GPT Image pictures and the SEO save show there too. Tasks live in `utils/uploadTasks.ts`. `api.ts` error parsing moved into `errorResponse` (shared by fetch and XHR).
- Files: src/components/modular/products/{ProductClaudeFill,ProductImageCreator}.tsx (new), src/components/ui/UploadProgressPopup.tsx (new), src/utils/{productAi,uploadTasks}.ts (new) + productAi.test.ts (new, 7), src/services/productAiService.ts (new), src/services/api.ts (`sendWithProgress`, `errorResponse`), src/services/apiService.ts (product create/update `onProgress`), src/components/modular/products/{ProductFormPanel.tsx,productForm.ts}, src/components/tabs/ProductsTab.tsx, src/index.css (preview + indeterminate bar)
- Why: user wants Fill with Claude and Create with GPT Image when adding a product, and a clean upload progress pop-up (backend AQUAKARTBACKEND feat/seo-claude-fill, `/crm/ai/product-fill`, `/crm/ai/product-image`).
- Watch: needs the backend deployed (404 → "isn't available on the server yet"). GPT Image follows Blog Automation → Settings → Image generation (off by default; budget cap and daily limit apply). Upload % covers the browser → server request; Cloudinary storage afterwards shows as a moving bar. No DOM tests for the dialogs/pop-up.

### 2026-12-15 — SEO & Indexing Control Center: "Fill with Claude" for incomplete and needs-SEO pages

- What: every INCOMPLETE / NEEDS SEO row gets "Fill with Claude"; the header gets "Fill with Claude (N)" for the incomplete and needs-SEO pages in the current filtered list (first 10); the SEO editor gets it next to "Apply recommendation". Each opens `ClaudeFillDialog`, which asks first: the pages (tick/untick when several), "Only fill what's missing" or "Rewrite title, description and keywords too" (shown when an incomplete page is ticked), an optional note for Claude. One page: Claude's suggestion loads into the editor (toast lists the filled fields) and nothing is saved until Approve & Save. Several pages: a review list (title, description, filled fields, "no share image" warning, Open in editor, tick to approve) and "Approve & save selected" (same validation as the editor; saved pages leave the list, failures stay with the reason; their browser drafts are cleared). Errors read in plain words (`claudeFillErrorText`: key not set, bad key, rate limit, timeout, older server 404, no seo.manage).
- Files: src/components/modular/seo/ClaudeFillDialog.tsx (new), src/utils/seoClaudeFill.ts (new) + seoClaudeFill.test.ts (new, 5), src/services/seoMappingService.ts (`claudeFill`), src/components/tabs/SeoTab.tsx
- Why: user wants Claude to fill SEO for incomplete / needs-SEO pages, asking before it fills (backend AQUAKARTBACKEND feat/seo-claude-fill, `POST /admin/seo/claude-fill`).
- Watch: needs the backend deployed (404 → "isn't available on the server yet"). Each Fill is one paid Claude call using the key/model in Blog Automation → Settings. Static pages have no own picture, so they stay INCOMPLETE until an OG image is added. "Fill with Claude" in the editor replaces unsaved edits in the form.
- Typing fixes (same day): user couldn't type properly in the SEO editor. (1) Keywords box: it re-normalised on every keystroke (trim, drop blank lines, split commas), so spaces, Enter and commas vanished; it now keeps the raw text (`keywordsText`) and only the draft's list is normalised; the text follows the draft when it is replaced from outside. (2) The target effect depended on `schemaText`, so typing in the schema refilled a cleared canonical URL and a cleared schema refilled at once; it now runs once per picked target (`appliedTargetKeyRef`). (3) `ResizableFloatingSidebar` (all drawers) re-ran its open effect on every render because callers pass an inline `onClose`, re-adding listeners and resetting the panel height while typing; `onClose` is now read from a ref. Files: src/components/tabs/SeoTab.tsx, src/components/ui/ResizableFloatingSidebar.tsx. No DOM tests (no DOM environment).
- Drawer button (same day): the SEO editor drawer now has "Fill with Claude" in the footer (next to Approve & Save) and a bar at the top of the form ("Fill <page> with Claude"; disabled with a hint until a target is picked); the button inside the SEO target panel was removed. Escape while the Claude dialog is open closes only the dialog. The dialog offers keep / rewrite for any page that already has SEO (complete pages too, when asked from the editor) and shows COMPLETE in green.
- AI Assistant (same day): Site data gets a "Critical only (N)" filter, an Action column with "Fill with Claude" on pages with no SEO record or P0 (critical) readiness, and a toolbar "Fill with Claude (N)" for those pages in the current list (first 10). SEO → Page rankings gets "Fill critical with Claude (N)" in the toolbar and "Fill with Claude" on P0 / no-SEO rows (next to Fix). Both use `useClaudeSeoFill` (ask → review list with keywords → Approve & save selected; saved records go through `replaceSeoRecords`, which re-scores readiness). `ClaudeFillDialog.onOpenInEditor` is optional (without it one page also gets the review list). Shared `saveSeoSuggestions` (services/seoClaudeSave.ts) and `validateSeoPayload` (utils/seoValidation.ts, moved out of SeoTab) are used by SeoTab too. Critical "noindex" and bad-route issues aren't fixed by Claude (robots is never changed; routes are catalog data). Files: src/components/modular/ai/{SiteDataView,SeoView}.tsx, src/components/tabs/AIAssistantTab.tsx, src/components/modular/seo/useClaudeSeoFill.tsx (new), src/services/seoClaudeSave.ts (new), src/utils/seoValidation.ts (new).

### 2026-12-15 — Image Studio: clear progress, placeholders and plain-language errors; products and people on each card

- What: each working studio post shows what is happening now ("Claude is writing the concept…", "GPT Image is making the photo…", "Adding the Aquakart logo…") with a spinner, elapsed time and a typical duration; waiting posts show "Waiting in the queue" or a retry countdown ("Trying again in 1:05 · attempt 2 of 3"). Pulsing placeholders stand in for the concept and the two pictures until they exist, and the queue shows skeleton cards while it first loads. Errors read in plain words with the step ("Stopped at Concept: Claude's concept came back longer than allowed. Press Retry or New concept.") and the server text under "Technical details". New `studioActivity`, `studioErrorText`, `STUDIO_STAGE_LABELS`. Each concept also shows "Must show:" badges for the products the picture must contain (hover for how each looks) and the people in it (`concept.subjects`, `concept.people`; empty on older concepts).
- Files: src/components/tabs/ImageStudioTab.tsx, src/utils/imageStudio.ts + test (+4)
- Why: user saw "Failed to parse structured output: scene: Too big…" on every blog image request and found the studio hard to follow with no loader. The failure itself is fixed in the backend (AQUAKARTBACKEND fix/studio-concept-scene: studio scenes up to 1200 characters).
- Watch: the elapsed time counts from the job start, not the current step. Placeholders show only while the post is active.

### 2026-12-15 — New UI: Customers → WhatsApp inbox rebuilt in the prototype design

- What: `/app/customers/whatsapp` now renders `WhatsAppScreen`:
  - Header "WhatsApp inbox".
  - Conversation list: search ("/" focuses it; filters the loaded list, Enter reloads from the server as before), Status pill (default Open), Unread only toggle, Refresh, count with the unread total. Each row: name (or phone), time ("yesterday" / date; exact time on hover), unread badge, last message ("You: " when it was ours), lead score or status.
  - Thread: name, phone and locality, current status chip with Open / Close / Archive (same calls), linked lead line (status, score, product interest), message bubbles (ours on the right with the delivery status chip, quote number), the same template form, CRM preview text, Clear draft and Send template. The newest message scrolls into view.
  - Below 1024px the list and the thread take turns; a back arrow returns to the list.
- How: `components/tabs/useWhatsAppScreen.ts` holds the types, helpers, state, loaders, template draft and every send/update, moved unchanged from `WhatsAppTab`. The classic tab keeps its layout on top of it.
- Files:
  - New: src/newui/customers/{WhatsAppScreen.tsx,whatsappScreen.css}, src/components/tabs/useWhatsAppScreen.ts.
  - Changed: src/components/tabs/WhatsAppTab.tsx, src/newui/WorkspacePanel.tsx.
- Why: user asked to continue with the unfinished screens.
- Watch:
  - The template form (`WhatsAppTemplateForm`) keeps its Liquid look.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); writes (mark read, close) went to a mock, no template was sent. No DOM tests.

### 2026-12-15 — New UI: Customers → Service reminders rebuilt in the prototype design

- What: `/app/customers/service-reminders` now renders `ServiceRemindersScreen`:
  - Header "Service reminders"; the message after a confirmation update or Resend shows as a dismissible line (green for the two success texts, red otherwise; classic shows one blue panel).
  - 4 summary cards: Total (server total), Sent, Confirmed (green), Failed (red); the last three count the loaded page, as classic, and say "On this page".
  - Search pill ("/" focuses it, Enter searches on the server as before), Type, Delivery and Confirmation pills, Refresh.
  - Table with Customer (name, phone), Invoice / Product (invoice link opens in a new tab), Reminder (type, due), Delivery (status chip, attempts, error code) and Confirmation (the same select: asks for optional notes, then saves; "By staff · time" or "Awaiting customer").
  - Resend under each row (disabled while that row is working). Server pages with Previous/Next.
- How: `components/tabs/useServiceRemindersScreen.ts` holds the types, options, loader, search, confirmation update and resend, moved unchanged from `ServiceRemindersTab`. The classic tab keeps its layout on top of it.
- Files:
  - New: src/newui/customers/ServiceRemindersScreen.tsx, src/components/tabs/useServiceRemindersScreen.ts.
  - Changed: src/components/tabs/ServiceRemindersTab.tsx, src/newui/customers/customersScreen.css, src/newui/WorkspacePanel.tsx.
- Why: user asked to continue with the unfinished screens.
- Watch:
  - The notes prompt is still the browser prompt (shared logic). The existing `replaceAll` type error in the classic tab stays; the typecheck baseline stays 30.
  - The prototype's Columns picker and "…" row menu aren't built.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); writes went to a mock. No DOM tests.

### 2026-12-15 — New UI: Sales → Orders rebuilt in the prototype design (Sales workspace done)

- What: `/app/sales/orders` now renders `OrdersScreen`:
  - Header "CRM orders"; the status message after a quick status change shows as a dismissible line (was SidebarRequestBanner).
  - One row: Today / Tomorrow / All / Date wise switch (a date pill appears for Date wise), search pill ("/" focuses it, Enter searches on the server as before), Status and Payment pills, Refresh.
  - 4 summary cards: Orders, Value, Invoiced, Delivered (same sums as classic).
  - Order cards as in the prototype: order number (select to copy), customer, products, order/delivery dates, total, status / payment / "Invoice created" chips, quantity, the order-status select (same quick update), View details, WhatsApp status (disabled without a phone, "Sending…" while in flight), Create invoice / Open invoice.
- How: `components/tabs/useOrdersScreen.ts` holds the views, options, helpers, loaders and handlers, moved unchanged from `OrdersTab`. `OrderDialogs` (exported from OrdersTab.tsx) holds the details drawer. The classic tab keeps its cards. Two unused names in OrdersTab (`LiquidIconButton`, `tomorrowIso` now exported) were cleaned, so the typecheck baseline is 30.
- Files:
  - New: src/newui/sales/OrdersScreen.tsx, src/components/tabs/useOrdersScreen.ts.
  - Changed: src/components/tabs/OrdersTab.tsx, src/newui/sales/salesScreens.css, src/newui/WorkspacePanel.tsx.
- Why: user asked to continue with the unfinished screens.
- Watch:
  - The details drawer keeps its classic look.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); writes went to a mock. No DOM tests.

### 2026-12-15 — New UI: Sales → Activities rebuilt in the prototype design

- What: `/app/sales/activities` now renders `ActivitiesScreen`:
  - Header "Sales activities" with Add activity (N).
  - 3 summary cards: Pending, Overdue (red when above zero), Completed (green). Same counts as classic.
  - Search pill ("/" focuses it; new: narrows the loaded list by title, notes, type or related record, the server call is unchanged), Status and Type pills, Refresh.
  - Table with Activity (title, crossed out when completed; first line of the notes), Type (icon and name), Related to ("Lead · name"), Due (red when overdue, same rule as classic) and Status (Completed / Overdue / Pending).
  - Under each row: Complete or Reopen (the classic round icon), Edit, Delete. A row click opens the edit drawer.
- How: `components/tabs/useActivitiesScreen.ts` holds the types, options, helpers, loaders and saves, moved unchanged from `ActivitiesTab`. `ActivityDialogs` (exported from ActivitiesTab.tsx) holds the form drawer. The classic tab keeps its list.
- Files:
  - New: src/newui/sales/ActivitiesScreen.tsx, src/components/tabs/useActivitiesScreen.ts.
  - Changed: src/components/tabs/ActivitiesTab.tsx, src/newui/sales/salesScreens.css, src/newui/WorkspacePanel.tsx.
- Why: user asked to continue with the unfinished screens.
- Watch:
  - Two existing type errors in the activity save moved with the code; the typecheck baseline stays 32.
  - The prototype's Columns picker isn't built; the drawer keeps its classic look; Delete uses the browser confirm.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); writes went to a mock. No DOM tests.

### 2026-12-15 — New UI: Sales → Deals rebuilt in the prototype design

- What: `/app/sales/deals` now renders `DealsScreen`:
  - Header with Add deal (N).
  - 3 summary cards: Open pipeline (with the open deal count), Weighted value ("Amount × probability"), Won (green). Same sums as classic.
  - Search pill ("/" focuses it; filters the loaded list as classic), Stage pill, Refresh.
  - Table with Deal (title, first line of the notes), Amount, Probability, Stage, Expected close, Lead and Links (quote number; "Lost: <reason> · <competitor>" in red).
  - Under each row: Edit, Delete. A row click opens the edit drawer (classic has no view drawer).
- How: `components/tabs/useDealsScreen.ts` holds the types, options, helpers, loaders and saves, moved unchanged from `DealsTab`. `DealDialogs` (exported from DealsTab.tsx) holds the form drawer. The classic tab keeps its cards. Sales screens share `newui/sales/salesScreens.css` (was leadsScreen.css).
- Files:
  - New: src/newui/sales/DealsScreen.tsx, src/components/tabs/useDealsScreen.ts.
  - Changed: src/components/tabs/DealsTab.tsx, src/newui/sales/{LeadsScreen.tsx,salesScreens.css}, src/newui/billing/invoicesScreen.css (`.ni-stats.is-3`), src/newui/WorkspacePanel.tsx.
- Why: user asked to continue with the unfinished screens.
- Watch:
  - The two existing type errors in the deals save (`response.error` on a union) moved with the code into useDealsScreen.ts; the typecheck baseline stays 32.
  - The prototype's Columns picker isn't built; the drawer keeps its classic look; Delete uses the browser confirm.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); no saves were made. No DOM tests.

### 2026-12-15 — New UI: Sales → Leads rebuilt in the prototype design

- What: `/app/sales/leads` now renders `LeadsScreen`:
  - Header "Sales pipeline" with Add lead (N).
  - 5 summary cards: Active, Hot leads, Overdue follow-ups (amber when above zero), Won (green), Lost.
  - Search pill ("/" focuses it; filters the loaded list as classic) and pills for Payment (Pending / Cash on delivery / Paid / All; still the `filter` URL param, which replaces the old view switch), Stage, Score, Follow-up and Sort, plus Refresh.
  - Table with Lead (name, phone, company · source), Score, Stage, Next follow-up ("Overdue · …" in red with the same rule as classic, "in 3 days", exact time on hover), Locality, Water (source and hardness) and Payment.
  - Under each row: View, Edit, Delete. A row click opens the lead.
- How: `components/tabs/useLeadsScreen.ts` holds the types, options, helpers, loaders, filters and every save, moved unchanged from `LeadsTab`. `LeadDialogs` (exported from LeadsTab.tsx) holds the detail and form drawers. The classic tab keeps its card layout on top of them. `WorkspacePanel`'s unused `ViewSwitch` was removed.
- Files:
  - New: src/newui/sales/{LeadsScreen.tsx,leadsScreen.css}, src/components/tabs/useLeadsScreen.ts.
  - Changed: src/components/tabs/LeadsTab.tsx, src/newui/billing/invoicesScreen.css (`.ni-stats.is-5`, `.ni-stat-value.is-bad`, `.ni-chip.is-info`), src/newui/WorkspacePanel.tsx.
- Why: user asked to continue with the unfinished screens.
- Watch:
  - The prototype's "Create deal" / "Add activity" in the lead drawer and its Columns picker aren't built; the drawers keep their classic look.
  - Delete still uses the browser confirm (shared logic).
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); no saves were made. No DOM tests.

### 2026-12-15 — New UI: Customers → Customers rebuilt in the prototype design

- What: `/app/customers/customers` now renders `CustomersScreen`:
  - Header with Add online user / Add offline customer (N).
  - Source switch (Online ecommerce / Offline invoices; still the `source` URL param), search pill ("/" focuses it; same debounced search as classic) and Refresh in one row.
  - Table with Customer (name, source and role), Phone (select to copy), Email, Address, Invoice login, Activity (Orders / Invoices / Reviews open those drawer tabs, as classic) and Total spent (new column; the figure classic already loaded and showed in the drawer).
  - Under each row: View, WhatsApp (when there is a phone), Edit, Delete. A row click opens the profile.
  - Phones get the table's cards with the same actions; client paging 10/25/50 as classic.
- How: `components/tabs/useCustomersScreen.ts` holds the types, helpers, state, loaders and every save/delete, moved unchanged from `CustomersTab`. `CustomerDialogs` (exported from CustomersTab.tsx) holds the create/edit and detail drawers. The classic tab keeps its layout on top of them. The new screen replaces the old ViewSwitch + CustomersTab pair in `WorkspacePanel`.
- Files:
  - New: src/newui/customers/{CustomersScreen.tsx,customersScreen.css}, src/components/tabs/useCustomersScreen.ts.
  - Changed: src/components/tabs/CustomersTab.tsx, src/newui/WorkspacePanel.tsx.
- Why: user asked for Customers next.
- Watch:
  - The prototype's Columns picker and "…" row menu aren't built (actions sit under each row, as on the Billing screens).
  - The drawers keep their classic look, including the low-contrast tab labels and counts in the detail drawer header (same in classic).
  - Delete still uses the browser confirm (shared logic). Copy says "Copied" even when the browser refuses clipboard access (pre-existing).
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); no saves were made. No DOM tests.

### 2026-12-15 — New UI: Billing → Pre-invoices rebuilt in the prototype design

- What: `/app/billing/pre-invoices` now renders `PreInvoicesScreen`:
  - Header with New pre-invoice (N; only with preinvoices.manage). The shell's Easy invoice pill hides here.
  - Search pill ("/" focuses it, Enter searches on the server as before), Status pill, Refresh.
  - Table with Pre-invoice (and "From <quotation>"), Date, Customer (name and phone), Items, Total, Status (plus "Payment: …" when it differs) and Link columns.
  - Under each row: Open, plus Send link or Create & send link (same rules as classic; shows "Sending…" while in flight). A row click opens it.
  - Server pages with Previous/Next.
  - The same detail and form drawers, and the same no-access message.
- How: `components/tabs/usePreInvoicesScreen.ts` holds the state, loading, link look-ups, send-link and search logic, moved unchanged from `PreInvoicesTab`. `PreInvoiceDialogs` (exported from PreInvoicesTab.tsx) wires the two drawers. The classic tab keeps its layout on top of them. The status chips use the new UI's tones (classic tones follow the OS dark setting).
- Files:
  - New: src/newui/billing/PreInvoicesScreen.tsx, src/components/tabs/usePreInvoicesScreen.ts.
  - Changed: src/components/tabs/PreInvoicesTab.tsx, src/newui/billing/invoicesScreen.css, src/newui/{WorkspacePanel.tsx,NewApp.tsx}.
- Why: user asked for the next screens.
- Watch:
  - The prototype's Calendar view and Columns picker aren't built.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); payment links were mocked as "none", and the detail drawer wasn't checked with data. No DOM tests.

### 2026-12-15 — New UI: Billing → Quotations rebuilt in the prototype design

- What: `/app/billing/quotations` now renders `QuotationsScreen`:
  - Header with New quotation (N); the shell's Easy invoice pill hides here, as in the prototype.
  - 4 summary cards: Total quotations, Quotation value, Drafts, Accepted (green).
  - Search pill ("/" focuses it, Enter searches on the server as before), Status pill, Refresh.
  - Table with Quotation, Date, Customer, Items (names with quantities), Total and Status columns. Status is a coloured chip you can change, as the classic dropdown did.
  - Under each row: Send, Follow-up now, View, Open link, Move to pre-invoice, Open pre-invoice, Move to invoice, Move to PO invoice, Edit, Delete. Visibility rules are the same as classic.
  - A row click opens the view drawer.
  - Phones get the table's cards with the same actions.
- How: the classic tab is split in three. `components/tabs/useQuotationsScreen.ts` holds the types, helpers, state, loaders and handlers, moved unchanged. `components/tabs/QuotationDialogs.tsx` holds the create/edit drawer, view drawer and move-to-invoice dialog, moved unchanged. `QuotationsTab` keeps only its classic layout. The new screen uses the same hook and dialogs. `AquaGenericTable`: with `rowFooter`, `actions` now feed only the phone cards (no desktop Actions column). `invoicesScreen.css` is shared by both Billing screens.
- Files:
  - New: src/newui/billing/QuotationsScreen.tsx, src/components/tabs/{useQuotationsScreen.ts,QuotationDialogs.tsx}.
  - Changed: src/components/tabs/QuotationsTab.tsx, src/components/modular/invoices/invoiceTable.tsx, src/newui/billing/invoicesScreen.css, src/newui/{WorkspacePanel.tsx,NewApp.tsx}.
- Why: user asked for Quotations next.
- Watch:
  - The prototype's Calendar view and Columns picker aren't built; classic Quotations has no calendar.
  - Delete still uses the browser confirm (shared logic).
  - The drawers keep their classic look.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); no DOM tests.

### 2026-12-15 — New UI: Billing → Invoices rebuilt in the prototype design

- What: `/app/billing/invoices` now renders `InvoicesScreen` instead of the classic tab:
  - Header: title with Easy invoice (Alt Q) and Create invoice (N); the shell pill hides on this screen.
  - 7 summary cards: Total value, Invoices, Average sale, Profit, Outstanding (amber), Customer opened, Enriched.
  - One row of filter pills: search ("/" focuses it), Type, Paid, Delivery, Source, Customer opened, Enriched, Period. Paid, Delivery and Enriched options show count and amount, as the classic chips did. Clear filters returns to the current month.
  - List/Calendar switch, Select, Export, Refresh.
  - Table with Invoice, Date, Customer, Items, Amount, Status and Opened columns, with View, Admin view, Customer view, PDF, WhatsApp, Email, Edit, Clone and Delete under each row.
  - Classic cards below 1024px, the bulk bar, the same create/edit and view dialogs, and the delete confirm.
- How: the classic `InvoicesTab` logic (state, loaders, filters, stats, handlers, exports, import) moved unchanged into `components/tabs/useInvoicesScreen.ts`, and its row pieces (badges, phone card, export menu, status rows) into `modular/invoices/InvoiceListParts.tsx`. Both the classic tab and the new screen use them, so both behave the same. `AquaGenericTable` gets an optional `rowFooter` line under each desktop row.
- Fixes:
  - Ticking a row's checkbox in selection mode did nothing in both UIs: the click also reached the row and toggled it back. The checkbox cell now stops the click.
  - New UI only: unticked checkboxes get a visible edge.
- Files:
  - New: src/newui/billing/{InvoicesScreen.tsx,invoicesScreen.css}, src/components/tabs/useInvoicesScreen.ts, src/components/modular/invoices/InvoiceListParts.tsx.
  - Changed: src/components/tabs/InvoicesTab.tsx, src/components/modular/invoices/invoiceTable.tsx, src/newui/{WorkspacePanel.tsx,NewApp.tsx,newui.css}.
- Why: user asked for Billing → Invoices next.
- Watch:
  - Filters are native selects styled as pills, not LiquidDropdown, to match the prototype; the period list is not searchable.
  - The prototype's Columns picker isn't built.
  - The Profit card treats lines without a dealer price as full profit (same maths as classic).
  - The view dialog (classic) doesn't close on Esc.
  - "Historical invoice delivery" keeps its classic look in dark mode.
  - Checked in a browser with fixture data only (desktop, phone, dark, classic); no DOM tests.

### 2026-12-15 — New UI: Home → Overview rebuilt in the prototype design

- What: `/app/home/overview` now renders `HomeOverview` instead of the classic `DashboardOverview`: period switch (Month / Last mo / Qtr / FY / All), Refresh (R key, not while typing or in a dialog), Easy invoice (Alt Q) in one toolbar; "General statistics"; 5 KPI cards with icons (Revenue and Paid/Outstanding in lakh/crore, exact value on hover; Outstanding amber when above zero; ▲/▼ change vs the same days of the previous period, "no earlier data" otherwise); a records strip (Leads, Customers, Deals, Products, Categories, Stock items; each opens its screen); Revenue by month (12 bars, months in the period in blue, axis in exact lakhs) and Invoice health (Payment and Delivery donuts with labelled legends, Customer link "N of M"), each with a Chart | Table switch; Top products / Top customers bars; all-time revenue in words. Same figures as the classic dashboard: the loader moved to `services/dashboardData.ts` (classic `DashboardOverview` imports it, unchanged behaviour), the maths stays in `utils/dashboardStats`, chart geometry in `newui/home/overviewModel.ts`. The shell's Easy invoice pill hides on this one screen (the toolbar has it).
- Files: src/newui/home/{HomeOverview.tsx,homeOverview.css,overviewModel.ts} (new) + overviewModel.test.ts (new, 5), src/services/dashboardData.ts (new, moved from DashboardOverview), src/components/tabs/DashboardOverview.tsx, src/newui/WorkspacePanel.tsx, src/newui/NewApp.tsx
- Why: user chose Home overview as the first screen to move to the new design.
- Watch: the prototype's "select a bar to open that month's invoices" isn't built (Invoices has no month link yet), so bars only show a tooltip. Delivery "Not delivered" is neutral grey rather than the prototype's purple. Checked in a browser with fixture data only (desktop, phone, dark); no DOM tests.

### 2026-12-15 — New UI (prototype 1) at /app: workspaces, sub-tabs, dock, Ctrl K; classic stays the default

- What: the "Aquakart CRM prototype 1" design as a second shell at `/app/<workspace>/<subtab>` (`src/newui/`). Floating glass header (logo, breadcrumb, Ctrl K search, theme, profile menu: Admin, Classic UI, Lock Ctrl L, Sign out), a pill row of sub-tabs with a sliding highlight, a floating dock of workspaces (Home, Sales, Billing, Customers, Social, Content, SEO, Catalog; phones: 4 + More) with Easy invoice beside it (Alt Q; Alt B opens Blog automation), and a command palette (every screen the login can open + Easy invoice, theme, open in classic, lock, sign out). Every sub-tab renders the existing classic tab (same services, drawers, permissions), mapped as in the prototype; new: Admin → Overview cards, Leads view and Customer source switches as URL params (`filter`, `source`), Quotations/Pre-invoices open a record from `?record=`. Tokens are the prototype's "Aqua crystal" (light) and "Aqua midnight" (dark), scoped to `.nui`. Switching: Quick nav "Try the new UI" (Alt U) or `/app` saves `aquacrm:ui=new`; then `/dashboard?tab=…` links (bookmarks, classic `navigate()` calls, login) redirect to the same screen in the new UI (`legacyToNewPath`); "Classic UI" saves `classic` and opens the same screen in the classic shell (`newToLegacyPath`). `ReportsTab` takes an optional `view` ("sales" | "gst") so Sales report and GST filing are separate sub-tabs.
- Files: src/newui/{workspaces,legacyRoutes,uiPreference,useWorkspaceGates}.ts, src/newui/{NewApp,WorkspacePanel,CommandPalette,AdminIndex}.tsx, src/newui/newui.css, src/newui/legacyRoutes.test.ts (new, 5), src/App.tsx (routes, `ClassicOrNewDashboard`, Quick nav hidden on /app), src/config/quickActions.ts, src/components/tabs/ReportsTab.tsx
- Why: user wants to move to the new UI/UX from the prototype zip gradually, keeping all utils and API behaviour from the current app.
- Watch: screens inside are still the classic tabs, so some show their own title, inner tab switch or Easy invoice button next to the new chrome; replace them screen by screen in `WorkspacePanel`. Social → Settings shows the Blog Automation settings (where the Social media settings live). Classic dark mode keeps Tailwind `dark:` variants on the OS setting (tailwind.config has no `darkMode: "class"`), so some classic panels stay light in app dark mode in both shells; the new UI only fixes the tab titles. Prototype extras not built yet: theme picker, table density, dock magnify, notifications badge, demo-only tools.

### 2026-12-14 — Social V3 M1: audio modes, honest publish states, Reel failures and uncertain outcomes

- What: (1) Reel editor: "Audio" select — Automatic (default: the server picks a licensed track, else makes a silent Reel; `audioNote` says why), Choose a track, No audio; sent as `config.audioMode`. "Pick audio for me" is folded into Automatic. The save toast follows the returned render status (rendering / ready / waiting for audio / failed). Failed renders list the FFprobe problems; queued renders show the next retry time and profile; the video line shows bitrate, profile and "video only" for MP4s without an audio stream. (2) Publish: `publishState` drives the Publish panel badge, card badges and polling; the panel shows the server's step (sending, Instagram processing, publishing, verifying); Publish now toasts "Queued to post"; the picture publish toast says "Posted" only when verified. (3) Failure panel covers Reels (`publishSchedule.lastError`) as well as pictures, says "video" for Reels, shows Meta details (step, HTTP, code/subcode, container status, trace id) and the fresh-try number; an uncertain outcome gets an amber "Instagram may have posted this" panel and card badge with no repost button. (4) Settings → Social media: new silent-Reel label (on by default), "Silent Reels carry" (silent AAC / no audio stream) and "Video encoding" profile selects (only when the server sends them). New error texts (CONTAINER_FAILED, META_TIMEOUT, PUBLISH_INTERRUPTED, SILENT_REELS_OFF, RENDER_INTERRUPTED, …).
- Files: src/utils/{socialReels,socialPosts,socialV2}.ts + socialReels.test.ts (+3, 1 extended), socialPosts.test.ts (+4, 1 updated), src/services/socialPostsService.ts (`saveReel` audioMode), src/components/tabs/SocialPostsTab.tsx, src/components/modular/social/{ReelEditor,PublishPanel}.tsx, src/components/modular/content/SocialSettingsPanel.tsx, docs.md
- Why: V3 audit (backend AQUAKARTBACKEND feat/reels-m1-reliability): no Reel ever reached Meta because audio was mandatory; the CRM also said "Posted" before Instagram confirmed and hid Reel failures.
- Watch: needs the backend M1 branch deployed (older servers: `audioMode`/`publishState` are null and the UI falls back to the old behaviour). Story status display is unchanged (already from the server).

### 2026-12-14 — Social Posts: clear message and working retry when Instagram publishing fails

- What: a failed publish used to show only Instagram's own text ("An unknown error has occurred.") in a banner, with a small red line under the picture, and kept the old revision, so pressing Publish again said "Someone changed this post meanwhile". Now every failed action in the review drawer reloads the post; a failed publish shows a "Not posted to Instagram" panel at the top (what happened in plain words per code: META_UNAVAILABLE, META_RATE_LIMITED, META_REQUEST_REJECTED, META_NOT_FOUND, INSTAGRAM_TOKEN_INVALID, TIMEOUT, NETWORK_ERROR; what Instagram said; time of the last try; "the post is still approved; nothing went live"; Try again → the same publish confirm) plus an error toast, and cards show "Posting failed · open to retry". New `socialErrorText`, `publishFailure`; `lastError.at` is read.
- Files: src/components/tabs/SocialPostsTab.tsx, src/utils/socialPosts.ts + test (+3), docs.md
- Why: user found a failed publish (post 6b1f8731, META_UNAVAILABLE) confusing: no clear failure message and retries failing.
- Watch: no backend change. Reels retry from "Publish now" in the Publish panel. PublishPanel/ReelEditor pick up the new Meta texts through SOCIAL_ERRORS.

### 2026-12-11 — Social Posts: reject asks for a reason; delete rejected posts

- What: Reject in the review drawer now opens a "Why are you rejecting this post? (required)" box; "Reject post" stays disabled until a reason is typed (the server already required one). The old optional note is now "Approval note (optional)" and shows only when approving is possible. Rejected posts get "Delete post" (danger, confirm dialog naming the rejection reason; `DELETE /social-posts/:id?expectedRevision=`); the drawer then closes. `socialActions().remove`, `socialPostsService.remove`, `SOCIAL_POST_NOT_DELETABLE` message.
- Files: src/components/tabs/SocialPostsTab.tsx, src/services/socialPostsService.ts, src/utils/socialPosts.ts + test (+2, 1 updated), docs.md
- Why: user wants a reason on every rejection and to be able to delete rejected posts (backend AQUAKARTBACKEND feat/picture-without-audio, `deleteSocialPost`).
- Watch: needs the backend deployed (older servers 404 on DELETE). Only rejected posts can be deleted; nothing on Instagram changes.

### 2026-12-11 — Social Posts: post as a picture when there is no audio (no video)

- What: the Reel editor's "Back to picture post" is now "Post as a picture (no video)" ("No audio? Post as a picture" while waiting for audio) and calls `POST /social-posts/:id/picture`: the Reel settings and video are dropped and 9:16 Reel artwork gets a 4:5 version made on the server (whole artwork, logo kept), with the original kept for a later Reel. Picture posts stuck with 9:16 artwork (`needsFeedPicture`) show "Post as a picture (no video)" next to "Make a Reel" with an explanation; errors show in that panel. New `usePicture` service call, `needsFeedPicture` / `reelArtwork` on posts.
- Files: src/components/modular/social/ReelEditor.tsx, src/services/socialPostsService.ts (`usePicture`), src/utils/socialPosts.ts + test (+2), docs.md
- Why: user wants ready posts without audio to be publishable without generating a video (backend AQUAKARTBACKEND feat/picture-without-audio; automatic posts now become picture posts when no audio is available).
- Watch: needs the backend deployed (older servers 404 on /picture). Any change needs approval again.

### 2026-12-10 — Blog Automation: topic mix (70 % softeners/sand/iron filters, 30 % RO); Story tick for every post

- What: (1) Settings → "Topic mix" (`TopicMixPanel`, `settings.topicMix`): steer blog topics by product on/off, per focus the label, share (with %), what the blogs cover (told to Claude) and keywords; add/remove focus areas (1–6); a preview lists each slot's focus (3 slots at 70/30: morning softeners/filters, afternoon RO, evening softeners/filters). Checks mirror the server's field paths. (2) Slot board: a "Topic mix" line with the shares, and each slot/spare card shows "Focus" (picked) or "Planned focus". (3) Social Posts → Publish panel: "Also post it to the Story when it is published" tick for picture posts and Reels before publishing (`PUT /social-posts/:id/story-option`); untouched follows Settings → Social media (on by default). Publish/schedule confirms say whether a Story follows. The Social media setting's label now says it covers all posts.
- Files: src/components/modular/content/TopicMixPanel.tsx (new), src/utils/topicMix.ts (new) + topicMix.test.ts (new, 7), src/utils/{contentBoard,contentAutomation,socialPosts}.ts, src/services/socialPostsService.ts (`setStoryOption`), src/components/tabs/{ContentAutomationTab,ContentSlotBoard,SocialPostsTab}.tsx, src/components/modular/social/PublishPanel.tsx, src/components/modular/content/SocialSettingsPanel.tsx, docs.md
- Why: user wants 3 daily blogs, 2 on softeners/sand/iron filters and 1 on RO, and a tick so a published post also goes to the Story (backend AQUAKARTBACKEND feat/blog-topic-mix).
- Watch: needs the backend branch deployed (older servers: no `topicMix`, so the section and badges hide; the Story tick call 404s). The tick shows "on" when it follows the setting, even if the setting was switched off; the confirm text still follows the tick only.

### 2026-12-10 — Social V2: native audio player, Aureon library, Story/SEO/cleanup, Image Studio campaigns

- What: (1) Audio playback fix: root cause was the player waiting on WaveSurfer `isReady` (no waveform → no playback). New `AudioPlayer` uses a native `<audio>` (no crossOrigin) with play/pause, seek, volume, mute, time, loading, error text + Retry, "Play segment", "Use N s from here"; one track at a time (`utils/mediaPlayback.ts`). `AudioWaveform` is now a picture only (own muted element; failure shows a note). (2) Audio Library: V2 categories (legacy ones still shown), tags, import from a trusted https link, storage badges and use count, recommended tracks for the post, `AudioStoragePanel` (provider health, Copy to Aureon / Release Cloudinary copies: dry run first, real run confirmed). (3) Reels: defaults 10 s, still, no video fade; default segment skips a 10% intro (repeats short tracks); "Pick audio for me" (`autoAudio`); `waiting_audio` state; peak level shown. (4) `PublishPanel`: suggested slot times, Story state + "Retry the Story only" (uncertain warns about duplicates), cleanup status, link to the Reel. (5) `SeoPanel`: Research hashtags, labelled source/notes, pick hashtags into the caption, suggested caption, reference posts (Instagram links only). (6) Image Studio: "Campaigns in progress" (`CampaignBoard`) lists active posts from every source with per-part chips (artwork, SEO, audio, render, approval, Reel, Story, cleanup) and opens the same review drawer; studio cards' Review opens it in place. Finished campaigns drop out. (7) Blog Automation → Settings → "Social media" (`SocialSettingsPanel`, `settings.social`). Portrait art shows uncropped.
- Files: src/components/modular/social/{AudioPlayer,AudioStoragePanel,SeoPanel,CampaignBoard}.tsx (new), src/components/modular/social/{AudioWaveform,AudioLibraryDrawer,ReelEditor,PublishPanel}.tsx, src/components/modular/content/SocialSettingsPanel.tsx (new), src/utils/{mediaPlayback,socialV2}.ts (new) + socialV2.test.ts (new, 12), src/utils/socialReels.ts (+ test), src/utils/socialPosts.ts, src/utils/contentAutomation.ts, src/services/socialPostsService.ts, src/components/tabs/{SocialPostsTab,ImageStudioTab,ContentAutomationTab}.tsx, docs.md, docs/ELEMENTS.md
- Why: user's "Social Media Automation V2" + "Audio Source Management" spec (backend AQUAKARTBACKEND feat/social-v2).
- Watch: needs the backend branch deployed (older servers: V2 fields are null and panels hide; 404s say "isn't available"). Stream links expire after 2 h (player says reload). Suggested times use the server defaults (09:30/13:30/18:30), not the saved settings. Player/drawer behaviour has no DOM tests.

### 2026-12-10 — Social Posts: Instagram Reels (audio, rendered MP4 preview, Publish now / Schedule)

- What: the Review drawer gets "Make a Reel" (`ReelEditor`): audio from the new Audio Library (`AudioLibraryDrawer`: upload MP3/WAV/AAC/M4A straight to Cloudinary with a server-signed ticket, licence tick required, category filter, search, WaveSurfer preview, edit, remove; AUDIO_IN_USE lists the posts), a WaveSurfer v7 Regions trim (`AudioWaveform`: drag/resize the selection, Play selection, loops when Repeat is on), start/end, volume 0–200 %, repeat, fade in/out, length 5–90 s, motion (slow zoom in/out, still), background (blurred picture, dark, light), video fade. "Generate video" saves (`PUT /:id/reel`); changed settings drop the old video, the approval and any schedule (confirm first). Render status badge, Render again after a failure, Undo changes, Back to picture post. When ready, `ReelVideoPlayer` plays the rendered MP4 (play/pause, replay, mute, volume, seek, time, fullscreen, download, 9:16) with its FFprobe details. Approve is disabled until the video is ready; the footer "Publish to Instagram" is hidden for Reels. `PublishPanel`: Publish now (Reels), Schedule / Reschedule (datetime in India time → UTC), Cancel schedule, state, attempts, last error, and the server's blockers. Cards show "Reel · status" and the schedule. The open post refreshes every 4 s (list every 10 s) while a video renders or a post publishes; the caption box keeps unsaved edits across those refreshes. New `LiquidRange`.
- Files: src/components/modular/social/{AudioWaveform,AudioLibraryDrawer,ReelEditor,PublishPanel,ReelVideoPlayer}.tsx (new), src/utils/socialReels.ts (new) + socialReels.test.ts (new, 9), src/utils/socialPosts.ts (+ test transport), src/services/socialPostsService.ts (Reel, schedule, audio calls, `uploadToStorage`), src/components/tabs/SocialPostsTab.tsx, src/components/ui/liquid.tsx (`LiquidRange`), src/styles/liquidControls.css, package.json (wavesurfer.js, @wavesurfer/react), docs.md, docs/ELEMENTS.md
- Why: user wants Reels made from a post's picture plus licensed audio, previewed as the real MP4 in the drawer, approved, then published now or at a chosen time (backend AQUAKARTBACKEND feat/social-reels).
- Watch: needs the backend branch deployed with FFmpeg in the image (404 → "isn't available on the server yet"). A scheduled post is published by the server only because a person scheduled it here; any edit cancels it. Audio upload goes browser → Cloudinary directly (CSP must allow api.cloudinary.com if one is added). Player/waveform behaviour has no DOM tests.

### 2026-12-09 — Image studio: "From a blog" now lists the blog titles

- What: the blog picker was always empty because GET /all-blogs answers `{ success, data: [...] }` and the tab only read a bare list or `blogs`. New `normalizeStudioBlogs` reads all three shapes (same as Products → Blogs via `extractArrayPayload`); type to search, pick a blog, Generate.
- Files: src/utils/imageStudio.ts (`normalizeStudioBlogs`, `StudioBlogOption`) + test (+1), src/components/tabs/ImageStudioTab.tsx
- Why: user reported that choosing "From a blog" showed no blog titles.

### 2026-12-09 — Blog Automation: Image studio (Generate → Claude concept → GPT Image → logo → draft), queue and requeue

- What: new third view "Image studio" (Slot board | Image studio | Settings, also in the sidebar). Status line (GPT Image ready or the server's problems, model, cost per picture, budget left, pictures used today). With settings.manage: "New post" with A topic / From a blog (searchable blog list) and an optional note for Claude; Generate opens a confirm with the estimate and budget, then `POST /content-automation/studio` with one requestId per press (kept after a network failure so a resend can't queue twice). Queue (newest first, refreshes every 8 s while something runs, else 30 s): status, 6-step bar (Queued → Concept → GPT photo → Logo → Checked → Draft), error, Claude's concept (eyebrow, headline, subline, the scene sent to GPT Image, caption), GPT photo and the final post with logo, model and cost, Review in Social Posts, Details (job drawer), Retry / Run now / Cancel (existing job actions), and Requeue: "New photo, same concept" or "New concept" (each confirmed with the cost).
- Files: src/components/tabs/ImageStudioTab.tsx (new), src/utils/imageStudio.ts (new) + imageStudio.test.ts (new, 3), src/services/contentAutomationService.ts (`getStudio`, `generateStudio`, `requeueStudio`), src/components/modular/content/ContentViewSwitch.tsx, src/components/tabs/ContentAutomationTab.tsx (view id), src/pages/Dashboard.tsx
- Why: user wants to press Generate, have Claude make the concept and GPT Image make the picture from the same concept with the Aquakart logo, plus a queue and requeue (backend AQUAKARTBACKEND feat/image-studio).
- Watch: needs the backend deployed (404 → "isn't available on the server yet"). Generate is disabled while GPT Image isn't ready or today's limit is used. Each Generate/Requeue is one paid picture; Retry reuses a picture already paid for. Posts are never published from here.

### 2026-12-09 — Blog Automation: OpenAI image generation (GPT Image 2.6) settings, budget and requests

- What: new "Image generation" section in Blog Automation → Settings (`ImageGenerationPanel`): status (Ready / Pending configuration + the server's list of problems), provider (OpenAI GPT Image 2.6 / Gemini legacy), OpenAI images on/off, model (Flare; Sunburst premium only when allowed and asked for), quality with a per-picture cost estimate, complexity, output format, max KB, use for (blog banners / Instagram / festivals), Gemini images on/off; budget bar and fields (credit set aside, cap, warn below, requests per day) labelled as Aquakart's estimate, not the OpenAI balance; Reconcile (enter what OpenAI's usage page shows); latest picture requests with thumbnail, status, cost (from usage or estimate) and "Mark resolved" for unknown (maybe billed) requests. Providers & keys gets an "OpenAI (images)" row (write-only key + Test that makes no image). Instagram "Picture" option becomes "Photo (made by the image provider)"; the Gemini model field shows only when Gemini is the provider. Social Posts shows "Image by OpenAI GPT Image 2.6".
- Files: src/utils/imageGeneration.ts (new) + test (new, 3), src/components/modular/content/ImageGenerationPanel.tsx (new), src/utils/contentAutomation.ts (`imageGeneration`, `openai` provider, `photo` source, checks), src/services/contentAutomationService.ts (`getImages`, `estimateImage`, `resolveImage`, `reconcileImages`), src/components/tabs/ContentAutomationTab.tsx, src/utils/socialPosts.ts
- Why: user moves paid image generation from Gemini to OpenAI GPT Image 2.6 Flare with a $50 prepaid credit ($48 cap), approval before any post (backend AQUAKARTBACKEND feat/openai-images).
- Watch: the section only shows when the server sends `imageGeneration` (older servers: hidden). OpenAI images stay off until switched on here; turn them on only after the key's Test and `npm run images:smoke -- --confirm` on the server.

### 2026-12-08 — Blog Automation: Gemini photo Instagram posts and festival greetings

- What: Settings → Instagram gets "Picture" (Photo by Gemini (Nano Banana) / Reuse the blog illustration) and "Gemini photo model" (default gemini-2.5-flash-image). New "Festival greetings" section: on/off, days before, post time, and the festival list (name, date, optional hint for Claude, On, remove, Add festival) with checks mirroring the backend (real date, one greeting per festival and date, 1–7 days, HH:MM). The Instagram switch now keeps the other Instagram fields. Slot board: festival jobs show as "Festival greeting · Diwali (date)"; the section text explains photos and greetings. Social Posts: festival posts get the badge "Festival greeting · Diwali", Gemini images read "Gemini (Nano Banana)". Gemini's provider row mentions Instagram photos.
- Files: src/utils/contentAutomation.ts (`Festival`, `FestivalSettings`, `InstagramImageSource`, `festivalKey`, `MAX_FESTIVALS`, checks) + test (+2), src/components/tabs/ContentAutomationTab.tsx, src/utils/contentBoard.ts (`festival`), src/components/tabs/ContentSlotBoard.tsx, src/utils/socialPosts.ts (`origin.festival`) + test, src/components/tabs/SocialPostsTab.tsx
- Why: user wants photo-realistic Instagram pictures like ChatGPT / Gemini Nano Banana with Claude choosing the scene, a greeting post per festival, and no duplicates (backend AQUAKARTBACKEND feat/instagram-photos-festivals).
- Watch: the new controls only show when the server sends `instagram.imageSource` / `festivals` (older servers: hidden). Lunar festival dates must be checked each year.

### 2026-12-07 — Social Posts: each card shows where the post and its image came from

- What: cards show a source badge (Blog Automation / Uploaded via ChatGPT or another connector client / Google Drive folder / Made in the CRM) and who made the image ("Image by Claude (drawn as SVG)", "Cloudflare Flux", "Gemini", or "Poster uploaded as is"). The Review drawer lists source, image, image model, caption model and the blog slot. Older servers send no origin and nothing is shown.
- Files: src/utils/socialPosts.ts (`SocialOrigin`, `originSummary`, normaliser) + test (+2), src/components/tabs/SocialPostsTab.tsx (`OriginLine`, `OriginDetails`)
- Why: user wants to see on the cards waiting for approval which AI made the post.
- Watch: needs backend AQUAKARTBACKEND feat/social-post-origin (`origin` on post views; older automated posts are filled from the content job outputs).

### 2026-12-07 — Social Posts: Instagram connection (Connect / Reconnect / Test via Meta OAuth)

- What: an "Instagram connection" panel at the top of Social Posts: status badge (Connected / Check failed / Not checked yet / Not connected / Setup needed), account @username and id, token type, token expiry ("Never" when Meta reports none), data access expiry, granted permissions (missing publish scopes flagged), last successful API connection, last check with the token fingerprint, last error / last connect attempt. With settings.manage: Connect / Reconnect Instagram (gets Meta's URL from GET /v1/social/meta/authorize?format=json and navigates there) and Test connection (POST /v1/social/meta/test). Coming back from Meta, ?meta=connected|error&reason= shows a toast and is removed from the URL. Restart note when the saved token isn't used by publishing yet. Hidden without settings.read (403).
- Files: src/components/modular/social/InstagramConnectionPanel.tsx (new), src/services/metaConnectionService.ts (new) + test (new, 4), src/utils/metaConnection.ts (new), src/components/tabs/SocialPostsTab.tsx
- Why: user asked for Meta OAuth (backend AQUAKARTBACKEND feat/meta-oauth) with connect/reconnect/test/status in the CRM. No token ever reaches the browser.
- Watch: uses ecomApi (base /v1/) because the routes are /v1/social/meta, not /v1/crm. The panel shows only to logins that can read settings.

### 2026-12-07 — Settings → Environment: import key/value pairs from JSON

- What: the "Import .env" drawer (now "Import .env / JSON") also takes a JSON object of key/value pairs, pasted or as a .json file. Text starting with `{` is read as JSON (`parseEnvJson`): text values kept, numbers/booleans become text, null is empty (skipped), nested objects/lists are stored as JSON text, key names are not changed (invalid ones show as skipped). Then the same review table, Secret guess, Replace option, one-by-one save, Stop and Retry as a .env. A Firebase service-account JSON is refused with a pointer to the Firebase button. Invalid JSON or an array shows a message.
- Files: src/utils/envImport.ts (`parseEnvJson`, `looksLikeJson`, `EnvJsonError`) + test (+3), src/components/modular/settings/EnvImportDialog.tsx, src/components/tabs/SettingsTab.tsx (button label), docs/ELEMENTS.md
- Why: user wants to import keys from a JSON file as well as .env and the Firebase file.
- Watch: JSON can't report repeated keys (JSON.parse keeps the last). Nothing is sent before Import, like the .env path.

### 2026-12-07 — Instagram square posts: Social Posts screen, slot board section, Settings switch

- What: new **Social Posts** tab (after Blog Automation, icon Camera): lists social post drafts from GET /crm/social-posts with status filters and a Review drawer to edit the caption/alt text, approve or reject (optional note) and, for approved posts, publish to Instagram after a confirm dialog. Every write sends the revision shown; a conflict reloads the post. The Slot board gets an "Instagram posts" section (the day's square Instagram jobs, "Ready for approval" when done, Open in Social Posts) and Settings an "Instagram" section with "Instagram post for each blog" (instagram.squareDrafts). Also fixed the docs.md content-automation row, which pipes in the text had split into extra table columns.
- Files: src/components/tabs/SocialPostsTab.tsx (new), src/services/socialPostsService.ts (new), src/utils/socialPosts.ts (new) + socialPosts.test.ts (new, 3), src/components/tabs/ContentSlotBoard.tsx, src/components/tabs/ContentAutomationTab.tsx, src/utils/contentAutomation.ts, src/utils/contentBoard.ts + test (+1), src/pages/Dashboard.tsx, docs.md
- Why: user wants the blog banner as a daily 1000×1000 Instagram post at the blog times, approved in the CRM before posting (backend AQUAKARTBACKEND feat/content-instagram-square). The CRM had no screen for the existing social-posts API.
- Watch: publishing needs INSTAGRAM_ACCESS_TOKEN / INSTAGRAM_USER_ID working on the server (503 INSTAGRAM_NOT_CONFIGURED otherwise). Permission gating uses the login's role; when unknown the tab shows and the API decides (403 message).

### 2026-12-07 — Blog Automation: Claude images for published blogs too

- What: the banner drawer is now "Add images to blogs" with a Drafts | Published switch (GET /content-automation/banners/candidates?status=draft|published). The Published list shows an amber note that these blogs are live and an "I understand these blogs are live" tick; Make banners stays disabled until it is ticked and then sends allowPublished: true. Switching lists resets the ticks and the confirmation; only the newest list load is shown. Board section renamed "Images for existing blogs" / "Add images to blogs"; a finished banner card says "Banner added as the title image".
- Files: src/components/modular/content/BannerRequestDrawer.tsx, src/components/tabs/ContentSlotBoard.tsx, src/utils/contentBoard.ts (BannerListStatus, candidate status, is_published reason), src/services/contentAutomationService.ts (getBannerCandidates status, requestBanners allowPublished) + test
- Why: user wants the published blogs that have no image to get Claude banners from the CRM as well.
- Watch: needs backend AQUAKARTBACKEND feat/content-banners-published (older server: the Published list shows drafts and published ones are skipped). Only the title image and alt text change; the article and status do not.

### 2026-12-06 — Blog Automation: Claude images for existing image-less drafts

- What: new "Images for existing drafts" section on the Slot board with "Add images to drafts" (settings.manage). It opens `BannerRequestDrawer`: drafts without a title image from `GET /content-automation/banners/candidates` (paged by 50, newest first; drafts already queued show their status and can't be ticked), tick up to 50 (selection kept across pages, Select all on this page), "Make N banners" → `POST /content-automation/banners`; a toast says how many were queued and why others were skipped. Banner jobs show as cards in that section ("Banner", status "Banner added" when done) with the same Details / Retry / Run now; Skip isn't offered for them.
- Files: src/components/modular/content/BannerRequestDrawer.tsx (new), src/components/tabs/ContentSlotBoard.tsx, src/components/modular/content/ContentJobDrawer.tsx, src/utils/contentBoard.ts (kind "banner", `banners.jobs`, `jobStatusLabel`, `normalizeBannerCandidates`, `normalizeBannerRequest`, `SKIP_REASONS`) + test (+2), src/services/contentAutomationService.ts (`getBannerCandidates`, `requestBanners`) + test (+1), docs.md
- Why: user wants the automation to add Claude images to the drafts saved without one (older Gemini job).
- Watch: needs backend AQUAKARTBACKEND feat/content-banners (404 → "isn't available on the server yet"). Only drafts get banners; the article is never changed.

### 2026-12-06 — Blog Automation: phase 6 actions, watchdog panel, easier to reach

- What: (1) Access: the menu item is now "Blog Automation", right after Products; a "Blog automation" button in Products → Blogs and a Quick nav action (Alt+B) open it; a Slot board | Settings switch sits at the top of both views (the sidebar sub-items were easy to miss); the "Automation is off" notice has an Open Settings button. (2) Health and watchdog panel replaces the one-line strip: blog job and watchdog each with last/next run, the findings, Cloudinary/disk reading, and Check now / Run blog job now (settings.manage). (3) Each card: Details drawer (topic, article preview through sanitizeHtml, illustration + banner, checks, draft, full history), and with settings.manage Retry (Resume for skipped), Run now (any unfinished job not being worked on) and Skip (confirm dialog). Actions send the status the card showed; a 409 JOB_CHANGED and other refusals show a toast and refresh. (4) Step bar: the blue "in progress" segment shows only once the slot's prepare time has come (not-started slots looked half done). New status "Skipped".
- Files: src/components/tabs/ContentSlotBoard.tsx, src/components/modular/content/{ContentHealthPanel,ContentJobDrawer,ContentViewSwitch}.tsx (new), src/components/tabs/ContentAutomationTab.tsx (onViewChange, titles), src/utils/contentBoard.ts (isDue, jobActions, ACTION_ERRORS, JobDetail, normalizeJobDetail, watchdogJob/storage) + test (+2), src/services/contentAutomationService.ts (getJob, jobAction, runNow) + test (+2), src/pages/Dashboard.tsx, src/config/quickActions.ts, src/components/modular/products/tabInnerContent/ProductInnerBlog.tsx, docs.md
- Why: user found the tab hard to reach, asked for phase 6 and couldn't see the watchdog.
- Watch: needs backend AQUAKARTBACKEND feat/content-phase6 (until then Details says it isn't available and actions fail with 404). The Quick nav action shows for all staff; without settings.read the board shows a permission error.

### 2026-12-06 — Content Automation: "Automation on" note no longer says the scheduler is coming

- What: the note under the switch said the scheduler was "added in the next phase" and the switch "only stores your choice". The backend scheduler is live (AQUAKARTBACKEND #83/#85), so it now says the slots run on the server, end as unpublished drafts in Products → Blogs, and progress is on the Slot board.
- Files: src/components/tabs/ContentAutomationTab.tsx
- Why: user saw the outdated text after the backend deploy.

### 2026-12-05 — Slot board: health strip (blog job status + watchdog findings)

- What: when automation is on, the Slot board shows a Health panel above the cards: the blog job's last run/status and next run, when the watchdog last checked, and its findings (critical red, warning amber, info grey) or "No problems found". Data from `health` in `GET /content-automation/jobs` (backend phase 5, AQUAKARTBACKEND feat/content-watchdog).
- Files: src/components/tabs/ContentSlotBoard.tsx (`HealthStrip`), src/utils/contentBoard.ts (`normalizeHealth`, types) + test (+1)
- Why: user asked for the watchdog; its findings need a place in the CRM.
- Watch: older backends send no `health`; the panel then shows "not created yet" / "no check yet".

### 2026-12-05 — Easy invoice: created/discarded drafts no longer come back

- What: (1) After "Create & send", the draft is now always closed: the page waits for a save still in flight, then closes the draft even if this tab's lock lapsed (`closeDraftAfterInvoice`: LOCK_EXPIRED → claim → complete; DRAFT_CLOSED counts as closed); if it really stays open (someone else is editing) a notice says to discard it. (2) Discarding the draft that is open on the page (`discardCurrent`) now detaches it and clears the page and the device backup, so it isn't re-created or restored on reload. Root cause of both: `forget()` reset the "last saved" marker while the text was still on screen, so autosave created a NEW draft ~1.2 s later. `forget()` now marks the on-screen content as saved; a draft closed on another device (heartbeat/DRAFT_CLOSED) calls `onClosed` and the page clears itself. A backup pointing at a closed draft is cleared when it fails to open; `usePersistentFormDraft.clearDraft` waits for a save already writing.
- Files: src/hooks/useSharedEasyDraft.ts, src/hooks/usePersistentFormDraft.ts, src/pages/EasyInvoicePage.tsx (`clearPage`), src/services/easyInvoiceDrafts.ts (`closeDraftAfterInvoice`) + test (+4)
- Why: user reported that creating an invoice also left (or re-created) a draft, and that discarded drafts reloaded.
- Watch: backend fix (AQUAKARTBACKEND fix/easy-draft-complete) lets complete work without a live lock; the CRM also handles older servers. Hook behaviour itself has no DOM tests.

### 2026-12-05 — Content Automation: read-only Slot board

- What: new first view "Slot board" under Content Automation (default view). Shows one day (date picker, default today) of blog slots from `GET /content-automation/jobs`: status badge, 6-step bar (Planned → Written → Image → Banner → Checked → Draft), what it is doing now (next start, retry N of 3 with time and reason, failure reason, spare post used), title/topic, word count, image provider, warnings, banner thumbnail (opens full size), Open draft (when the backend gives an admin URL) and a History toggle. Spare posts listed below with ready/target. Refreshes every 30 s while the page is visible; nothing on it changes a job. Warns when automation is off.
- Files: src/components/tabs/ContentSlotBoard.tsx (new), src/utils/contentBoard.ts (new) + contentBoard.test.ts (new, 3), src/services/contentAutomationService.ts (`getBoard`) + test (+1), src/components/tabs/ContentAutomationTab.tsx (view id type), src/pages/Dashboard.tsx, docs.md
- Why: user asked where to see automation progress in the CRM.
- Watch: needs the backend branch (404 → "isn't available on the server yet"). Retry/skip actions and full job detail are Phase 6.

### 2026-12-05 — Content Automation workspace: settings and provider keys (phase 1)

- What: new "Content Automation" nav item (`content-automation`, gated by `settings.read`) with a Settings view: automation switch, slots (name, prepare-from, draft-by; 1–6), image mode + illustration provider order (tick + up/down), Cloudflare/Gemini model ids, logo URLs with previews on light and dark swatches, logo width/clear-space (brand rules), dedupe thresholds, buffer size, CRM draft link for alerts. Providers & keys: masked status (`••••last4`), write-only inputs (cleared after save), Remove, and Test per provider (Claude, Cloudflare, Gemini, Discord). Gemini uses the shared GEMINI_KEY (read-only here). Client checks mirror the backend and use its field paths; server `details` map to the same fields.
- Files: src/components/tabs/ContentAutomationTab.tsx (new), src/services/contentAutomationService.ts (new) + test (5), src/utils/contentAutomation.ts (new) + test (7), src/pages/Dashboard.tsx, docs.md
- Why: user wants an automated daily blog-draft pipeline configured from the CRM, with every key in the database. Backend AQUAKARTBACKEND feat/content-automation.
- Watch: needs the backend branch deployed (404 → "isn't available on the server yet"). The automation switch does nothing until the backend scheduler phase. The Discord Test posts a real message. Provider tests can take up to ~90 s (Claude limit).

### 2026-12-02 — Easy invoice: type or search products on every item line

- What: each item line on `/invoice/easy` has one product box you can type in (new `LiquidCombobox`). Typing filters the catalog word by word (any order/case; names starting with the text first, up to 60) with AI suggestions on top ("Suggested"), each with price and stock; Enter/click links the product (confidence "high"), and the typed text is replaced by the product name. Anything typed without picking stays as a custom item ("Use "…" as a custom item"). Typing into a linked line unlinks it. The price is never touched. The page loads `/all-stock` with the catalog so hand-picked products get the same stock checks; if stock fails, a note says so (those products then read "no stock record" and block, like the backend would).
- Type/paste anything (same day): the item box reads "name qty price" as typed or pasted (`splitItemText`: "pump 2 8500", "kent 25l ₹65,000", "softener x2 @ 14950", "filter 3 nos 450", "salt 2pcs 1.5k"; one number = price, except a bare number under 100 = qty; units like "25l" stay in the name). The search uses only the name; qty/price move into their fields on pick, on leaving the box, or on paste. A multi-line paste (bullets/numbering stripped, ";" also splits) fills this line and adds one item per extra line below it. Pasted lines link to a product only when exactly one matches (badge "Best guess · check"); otherwise they stay custom. `LiquidCombobox` gained `onPaste` / `onBlur`.
- Typing in the big box (same day): typed text now formats by itself 2 s after the last keystroke (`AUTO_FORMAT_MS`), like a paste, once it holds a product line, a 10-digit mobile or a GSTIN (`readyToFormat` in utils/easyInvoice.ts; a mobile still being typed like "98765 432" waits). A status line under the box says "Formatting when you stop typing…". It never auto-formats over hand edits made in the invoice (then: "Press Format…"); paste, Format, Ctrl+Enter and incoming shared-draft content cancel a pending one. Files: src/pages/EasyInvoicePage.tsx (`onType`), src/utils/easyInvoice.ts, src/utils/easyInvoice.test.ts (+1), src/styles/easyInvoice.css (`.easy-auto-status`).
- Bug fix (same day): the big text box couldn't be typed in. `usePersistentFormDraft` re-ran its restore whenever `onRestore` changed; EasyInvoicePage passes an inline function, so every keystroke re-rendered, reloaded the device backup and put the old text back (paste only worked because it switched views). The hook now keeps `onRestore` in a ref and restores once per `key`. Also fixes the same revert in QuickInvoiceTab and StockStatusSendDialog (inline `onRestore` too). File: src/hooks/usePersistentFormDraft.ts.
- Files: src/components/ui/liquid.tsx (`LiquidCombobox`), src/styles/liquidControls.css (`.liquid-combobox-hint`), src/utils/quickInvoice.ts (`stockQuantities`, `catalogOptions`, `searchProducts`, `pickProduct`), src/utils/quickInvoicePick.test.ts (new, 5 tests), src/pages/EasyInvoicePage.tsx, docs/ELEMENTS.md, AGENTS.md
- Why: user wants to pick products from a searchable select and also type them directly.
- Watch: the AI's "You wrote" text is dropped once staff retype and pick. No typo tolerance in the typed search (AI matching on paste still has it). Combobox behaviour isn't covered by tests (no DOM test environment).

### 2026-11-27 — Quick navigation: touch bubble on phones/tablets, right-edge dock on desktop

- What: `QuickNav` on every signed-in CRM screen (mounted in `App.tsx` `AppContent`). Touch screens (no hover / coarse pointer): a floating gradient bubble, draggable to either edge (snaps, position saved in localStorage `aquacrm:quicknav-position`), fades slightly when idle; tap to expand the actions as pills with icon, label and hint (touch has no hover, so labels are visible), "You're here" on the current page. Desktop (hover + fine pointer): a slim tab on the right edge; hover or click expands a column of icon buttons, each with a tooltip (label, hint, shortcut). Alt+Q opens Quick invoice from anywhere; Escape, outside clicks and navigation close it. For now one action: Quick invoice → `/invoice/easy`.
- Files: src/components/QuickNav.tsx (new) + QuickNav.test.tsx (new, 4), src/config/quickActions.ts (new), src/styles/quickNav.css (new), src/App.tsx, docs.md
- Why: user wants an immediate way to reach Quick invoice anywhere in the CRM: an expandable touch control with icon tooltips, and a different layout on desktop.
- Watch: z-index 9000, under drawers/dialogs (9999) and toasts. Uses its own buttons (outside tabs/modular, so not covered by ui:audit). Drag/hover/shortcut behaviour isn't covered by tests (no DOM test environment). Add actions in `config/quickActions.ts`.

### 2026-11-27 — Easy invoice: drafts in a docked drawer (no overlay)

- What: "Drafts left off" lives in a non-modal drawer (`EasyDraftsDrawer`, `ResizableFloatingSidebar` with the new `modal={false}` and `onWidthChange`): no backdrop, no scroll lock, outside clicks don't close it, Escape only while focus is inside. On screens ≥1024 px the page shifts left by the drawer's width (`.easy-docked`, `--easy-dock`), including the pinned footer, so the editor stays visible and usable beside the drafts; below that the drawer covers the page and closes after Continue/New. Drawer: live counts, search (title, phone, staff, device), All / Editing now / Free filter, draft cards with devices and "editing now" badge, inline "Discard? Yes / No", footer "New invoice". Page strip: count, "N editing now", latest draft, "Open drafts" / "Hide drafts". An immersive (blurred backdrop) version was tried and removed at the user's request.
- Files: src/components/modular/invoices/EasyDraftsDrawer.tsx (new), src/components/modular/invoices/EasyDraftsList.tsx (discard confirm, `emptyText`), src/components/ui/ResizableFloatingSidebar.tsx (`modal`, `onWidthChange`), src/styles/easyInvoice.css, src/pages/EasyInvoicePage.tsx, docs/ELEMENTS.md
- Why: user wants the drafts in a drawer while the rest of the page stays usable, without an overlay.
- Watch: other drawers are unchanged (`modal` defaults to true). The drawer surface is always dark, so its card colours are fixed light-on-dark.

### 2026-11-27 — Easy invoice: photo / PDF card, read then discarded; paste screenshot, drag and drop

- What: Photo / PDF now shows a card while the file is used (thumbnail for JPG/PNG/WebP, name, size, "Reading the file…" → "Read. Formatting the invoice…" → "Done. The file was discarded; only the text was kept.", hides after 6 s). The file and its preview URL are dropped as soon as the text is read; X discards at any time (stops a read in progress); a failed read keeps the file in the tab only for "Try again". Pasting a screenshot/copied file into the box or dropping a file anywhere on the page reads it the same way. Drafts and the device backup only ever hold the text. Backend unchanged: it already reads the upload in memory, sends it inline to Gemini and clears the buffer.
- Files: src/components/modular/invoices/EasyAttachment.tsx (new), src/pages/EasyInvoicePage.tsx, src/styles/easyInvoice.css
- Why: user wants to add a photo or PDF and have it discarded once reading and formatting are done.
- Watch: Photo / PDF still needs the backend read-document endpoint deployed (uncommitted in AQUAKARTBACKEND feat/quick-invoice-document).

### 2026-11-27 — Easy invoice: shared drafts, devices used, who is editing (lock + Take over)

- What: Easy invoice drafts now live on the server (`/v1/crm/easy-invoice-drafts`, backend AQUAKARTBACKEND feat/easy-invoice-drafts) and autosave 1.2 s after each change; the URL carries `?draft=<id>`. "Drafts left off" on the page lists every open draft for all staff: title, phone, items/total, started by / last edited by with times, devices used (label · staff · last seen, "this device"), and a live "Ravi K is editing on iPhone · Safari" badge. One editor at a time: opening a draft someone else holds shows it read-only (updates every 5 s) with "Take over" (confirm); the old editor's page turns read-only with "Sita took over this draft on Windows · Chrome. Your changes up to then are saved." Toasts when someone starts editing, takes over, stops editing, or finishes/discards a draft. Heartbeat every 15 s keeps the lock; it frees itself 45 s after the tab closes (a keepalive release is also sent on pagehide). "Clear" becomes "New" for a saved draft (it stays in the list); creating the invoice closes the draft for everyone. The device id is a random per-browser id (`aqua:device-id`); the label comes from the user agent. Local IndexedDB backup stays (offline: "Not synced" note, syncs on the next change).
- Files: src/services/easyInvoiceDrafts.ts (new, `createEasyDraftsService`) + test, src/hooks/useSharedEasyDraft.ts (new: `useSharedEasyDraft`, `useEasyDraftsList`), src/components/modular/invoices/EasyDraftsList.tsx (new), src/utils/easyDrafts.ts (new) + easyDrafts.test.ts, src/utils/deviceInfo.ts (new), src/pages/EasyInvoicePage.tsx, src/styles/easyInvoice.css, docs.md
- Why: user wants to see which devices were used, pick up drafts left off on any device, and be notified when someone is editing. Chose: all staff see all drafts; lock + Take over; notifications on the page (no bell, no WhatsApp).
- Watch: needs the backend branch deployed (404 → "Shared drafts aren't available on the server yet", work stays on this device). Presence is polling, so notices lag up to ~10 s. `vi.mock` doesn't take effect in this repo's vitest setup (why `quickInvoice.test.ts` fails); inject transports instead, like `createEasyDraftsService(transport, device)`.

### 2026-11-27 — Easy invoice page (/invoice/easy): paste → editable invoice document

- What: new protected route `/invoice/easy`. One big writing surface (paste / type / Photo-PDF / Speak); every paste formats at once (Ctrl+Enter or Format after typing). Contact details and GSTIN fill instantly offline (`parseInvoiceBlock`, `findGstinInText`), then `POST /crm/ai/invoice/quick-draft` adds products (same backend as Quick mode). The text turns into an invoice document whose fields read as text and edit in place: bill-to, GST block (add/untick), items (catalog picker or custom name, qty, unit price, line value, remove, add item), total, payment status/type, AI notes, red blocking problems. "Edit text" goes back to the box. Create & send (confirm step) saves through `invoicesService.create` with the same payload as the dialog and reports WhatsApp delivery, then offers Open invoice / New invoice. Draft kept in `usePersistentFormDraft("invoice:easy")`, cleared after a confirmed save.
- Files: src/pages/EasyInvoicePage.tsx (new), src/styles/easyInvoice.css (new), src/utils/easyInvoice.ts (new) + easyInvoice.test.ts (new, 16 tests), src/utils/invoicePayload.ts (new: `initialInvoiceForm`, `buildInvoicePayload`, `invoiceTotal`, `normalizeCatalogProducts`, moved unchanged out of InvoicesTab), src/components/tabs/InvoicesTab.tsx (imports them), src/App.tsx, docs.md
- Why: user wants Quick mode as its own page: one big input, WYSIWYG-like, auto-formatted on paste and editable.
- Watch: hand-edited customer fields (`touched`) survive a late AI reply; re-formatting from "Edit text" rebuilds the document (the page warns). Invoice create still has no idempotency key. The invoice date uses the browser's local date (the dialog uses the UTC date). While AI reads the products, Items shows a "Loading products" card listing each product line being matched (`productLines`), "Still working" after 8 s, and the total and Create & send show a spinner; the catalog fetch shows its own loading/failed note. Opened from an "Easy invoice" button on the dashboard overview (next to Refresh) and in the Invoices toolbar (next to Create Invoice). Phone only ever holds a 10-digit mobile (6-9 start; `mobileOrEmpty`, `typedPhone`): AI or parser digits that aren't one are dropped, and product-looking lines ("kent 25l 65000") are kept out of the offline name/phone/address pass (`looksLikeProductLine`); an offline address containing a product the AI found is cleared.

### 2026-11-25 — Invoice PDF: unit price column, Bill To overflow + "M?S" fix, compact page 1

- What: invoice PDF product table shows QTY / UNIT PRICE / LINE TOTAL (unit = `productPrice / qty`, new `getUnitPrice()`); the invoice page shows "Qty: 3 × ₹31,500" and a Unit Price field; bulk Excel/PDF exports get Unit Price + Line Total columns. Info cards now wrap text at the font they draw with (long addresses ran past the card border) and share one height. All PDF text goes through `toPdfText()` (NFKC + curly quotes/dashes/fraction slash/₹ mapped; other non-Latin-1 chars dropped) because Helvetica printed them as "?". Page 1 spacing tightened (metadata, greeting, cards, rows, summary card sized to its rows; tax note wraps inside its card).
- Files: src/utils/invoicePdf.ts, src/utils/invoicePdf.test.ts (new, 4 tests), src/pages/InvoicePage.tsx, src/utils/invoiceBulkExports.ts
- Why: user wanted per-unit value visible in the CRM and PDF, a more compact PDF, and the broken Bill To box fixed.
- Watch: unit price is derived for display only — never store it or multiply it back. If "?" is literally saved in an invoice address, the PDF can't fix it; edit the invoice.
- Redesign (same day): framed pages, header band with facets + "Original for Recipient" tag, one bordered facts strip with Paid/Unpaid pill, bordered party cards with title strips (place of supply from the buyer GSTIN via `GST_STATES`), full-grid items table (# / Product / Qty / Unit price / Taxable value / GST 18% / Amount + totals row; table splits across pages), green Invoice Total band, declaration + Authorised Signatory. Summary taxable value = sum of line taxable values so table and totals agree to the paisa. Borders use slate-300 (`LINE`), inner rules slate-200 (`LINE_SOFT`).
- Stamps (same day): `utils/invoiceStamp.ts` `getInvoiceStamp()` picks quotation (blue, "NOT A TAX INVOICE") > paid (green, "PAYMENT RECEIVED" / "PURCHASE ORDER") > PO unpaid (purple) > due (orange, "PAYMENT PENDING"). PDF draws it as vector shapes across the signature line, tilted 12°; the invoice page shows `InvoiceStampSeal` (SVG + framer-motion "press" animation, off with reduced motion) left of the totals. Quotation-flagged invoices are now titled "QUOTATION" (no "Original for Recipient") with a quotation declaration. A PDF can't animate; only the page does.

<!-- entries -->

### 2026-11-21 — Quick invoice from photo/PDF and voice; one Period picker, calendar view, word-by-word search

- What: Quick mode gets **Photo / PDF** (backend `POST /crm/ai/invoice/read-document`, AQUAKARTBACKEND feat/quick-invoice-document: Gemini reads the file into text + GSTIN/name/address; the text then goes through the normal quick draft) and **Speak** (browser speech recognition, Stop → Format with AI). A GSTIN found in the file or text adds an editable GST block to the review card and is applied with the draft. Invoices list: Month + Year dropdowns replaced by one searchable **Period** picker (All time / year / month-of-year with counts); **List | Calendar** toggle (month grid with count and value per day, tap a day to narrow the list, remembered in localStorage `invoices:view`); search now matches every typed word in any field, ignoring case, spaces, dashes and a +91 prefix.
- Files: src/components/modular/invoices/QuickInvoiceTab.tsx, src/components/modular/invoices/InvoiceCalendar.tsx (new), src/components/tabs/InvoicesTab.tsx, src/services/invoiceAI.ts (`readInvoiceDocument`, `shrinkPhoto`), src/hooks/useSpeechInput.ts (new), src/utils/invoiceSearch.ts (new) + test, src/utils/invoicePeriod.ts (new) + test, src/utils/gstin.ts (`findGstinInText`) + test, src/styles/invoiceDialogMobile.css (`.inv-capture-actions`), docs/ELEMENTS.md. Backend: src/services/aiInvoice/readDocument.js (new), src/controllers/crm/aiInvoice.js (`readDocument`), src/routes/crm/ai.js, test/aiInvoiceReadDocument.test.js (new, 6 tests).
- Why: user wants an invoice from any photo, GST certificate or random text, quickly, plus voice input, a calendar view, one year+month select, and case-insensitive one-box search.
- Watch: Photo / PDF needs the backend deployed (404 → "isn't available on the server yet"); the API proxy may still cap bodies at 1 MiB, so big PDFs can 413 (photos are shrunk first). Voice depends on the browser (Chrome/Edge/Android/Safari; Firefox hides the button). In Quick mode GST fields are only visible in Standard mode after applying. The calendar always shows one month; picking a year or All time switches back to the list.

### 2026-11-20 — Pre-invoices list: "Send link" row action

- What: each pre-invoice row in the list gets a WhatsApp action (payment-link template, `FAST2SMS_WHATSAPP_PAYMENT_LINK_MESSAGE_ID` on the backend). Active, current link → "Send link" (`POST /pre-invoices/:id/payment-link/send`). No link / expired / revoked on a payable pre-invoice → "Create & send link" (`POST /pre-invoices/:id/payment-link`; the backend sends a new link on creation). Nothing for paid, cancelled, zero-total or outdated links (open the pre-invoice to regenerate). Toasts name the number and customer; errors use `paymentLinkErrorMessage`.
- Files: src/utils/preInvoice.ts (`preInvoiceRowLinkAction`), src/utils/preInvoice.test.ts (+3), src/components/tabs/PreInvoicesTab.tsx
- Why: staff want to send the payment link from the list without opening each pre-invoice.
- Watch: needs `payments.link.manage` (hidden otherwise). The backend blocks a second send within a minute (ALREADY_SENT).

### 2026-11-20 — Quick invoice: AI reads products, matches the catalog, Create & send

- What: Quick mode "Format with AI" now calls the backend `POST /crm/ai/invoice/quick-draft` (AQUAKARTBACKEND feat/quick-invoice-draft). Products are read as "name qty price" (no qty = 1), matched to the catalog with typo tolerance ("bathroo softener" → Bathroom Water Softener), close ties picked by Gemini from candidates only. Review card per line: product picker / custom item, qty, unit price, catalog price, stock, confidence badge. Missing price → toast + vibrate, blocks. New "Create & send" (confirm step) applies the draft and submits the form; the normal create sends WhatsApp. "Apply" is now "Apply only".
- Files: src/services/invoiceAI.ts (`requestQuickDraft`, `QuickDraft` types), src/utils/quickInvoice.ts (new), src/utils/quickInvoice.test.ts (new, 7 tests), src/components/modular/invoices/QuickInvoiceTab.tsx, docs/ELEMENTS.md. Backend: src/services/aiInvoice/quickDraft.js (new), src/controllers/crm/aiInvoice.js (`quickDraft`, `loadQuickCatalog`), src/routes/crm/ai.js, test/aiInvoiceQuickDraft.test.js (new, 10 tests).
- Why: user pastes name/phone/address plus "product price" and wants the invoice created and sent in one go; price must always be the one they send.
- Watch: needs the backend deployed (404 → "isn't available on the server yet"). Invoice create has no idempotency key — a retry after a network timeout can create and send twice. Catalog is cached 5 min per backend process. `formatInvoicePaste()` is now unused.

### 2026-11-20 — Payment links: sent on WhatsApp on create, "Send to customer" button

- What: creating/regenerating a link now reports the backend's automatic WhatsApp send (`customerNotification`): toast + note in the one-time dialog. New "Send to customer" button on active, current links → `POST /{pre-invoices|quotations}/:id/payment-link/send`; success toast, errors mapped (ALREADY_SENT, LINK_RESEND_UNAVAILABLE, LINK_OUTDATED, NO_ACTIVE_LINK, SEND_FAILED, NOTIFICATIONS_NOT_CONFIGURED).
- Files: src/services/paymentLinksService.ts (`send`, `CustomerNotification`), src/utils/paymentLink.ts, src/components/modular/preinvoices/{PaymentLinkPanel,PaymentLinkUrlDialog}.tsx, src/services/preInvoicesService.test.ts (+3), src/utils/paymentLink.test.ts (+1), src/components/modular/preinvoices/PaymentLinkPanel.test.tsx (+3), docs/ELEMENTS.md
- Why: user wants links sent to customers automatically on create and again when staff press Send (Fast2SMS `paymentLinkRequest` template, backend AQUAKARTBACKEND feat/payment-notifications).
- Watch: needs the backend branch deployed and `FAST2SMS_WHATSAPP_PAYMENT_LINK_MESSAGE_ID` set; links created before that deploy can't be re-sent (regenerate them). The URL still exists only in the one-time dialog.

### 2026-11-18 — Pre-invoices: use backend 049c7c5 gap fixes (paidAttemptId, stored pre-invoice number)

- What: Retry invoice now appears (link state carries `paidAttemptId`; the panel was already wired). Moved quotations read `convertedToPreInvoiceNo` instead of fetching the pre-invoice (fetch kept for quotations moved earlier). QUOTATION_ALREADY_MOVED, QUOTATION_MOVED_TO_PRE_INVOICE and USE_PRE_INVOICE messages include the pre-invoice number from `details.preInvoiceNo`. Reconcile fallback text now names the `payments.reconcile` permission.
- Files: src/utils/quotationPreInvoice.ts (`movedPreInvoiceNo`, `relatedPreInvoiceNo`), src/utils/paymentLink.ts, src/components/modular/preinvoices/{PaymentLinkPanel,QuotationPreInvoiceSection}.tsx, src/components/tabs/QuotationsTab.tsx (type), src/utils/paymentLink.test.ts (+3), src/services/preInvoicesService.test.ts (+1), docs/ELEMENTS.md
- Why: backend AQUAKARTBACKEND 049c7c5 closed three of the four gaps reported with the pre-invoice screens.
- Watch: still open — the pre-invoice list has no link state, so the tab makes one GET per row on the current page. `api.ts` still folds a top-level `preInvoiceId` into `details` for older backends.

### 2026-11-18 — Pre-invoices and customer payment links (CRM screens)

- What: new "Pre-invoices" tab (list with server paging/status/search and per-row link status; create/edit drawer with line editor, server-key field errors and a warning before changing amounts under an active link; detail drawer with Cancel, links to source quotation and final invoice) and a shared payment-link panel (state, expiry, customer bound, review flags, conversion incl. blocked_stock/failed/needs_review + lastError, `matchesDocument=false` → Regenerate; Create/Regenerate/Revoke with confirms; polls while open). One-time pay-URL dialog with Copy and Share on WhatsApp. Quotations: "Move to pre-invoice" (row action + view drawer), quotation payment links, moved quotations show "Moved to pre-invoice AQPI…" instead of convert/link actions, convert-to-invoice 409 `QUOTATION_MOVED_TO_PRE_INVOICE` links to the pre-invoice. Gated by `preinvoices.read/manage`, `payments.link.manage`, `payments.reconcile`.
- Files: src/components/tabs/PreInvoicesTab.tsx (new), src/components/modular/preinvoices/{LineItemsEditor,PreInvoiceFormDialog,PreInvoiceDetailDialog,PaymentLinkPanel,PaymentLinkUrlDialog,QuotationPreInvoiceSection}.tsx (new), PaymentLinkPanel.test.tsx (new, 18 tests), src/services/{preInvoicesService,paymentLinksService}.ts (new), preInvoicesService.test.ts (new, 15 tests), src/utils/{preInvoice,paymentLink,quotationPreInvoice}.ts (new), preInvoice.test.ts + paymentLink.test.ts (new, 29 tests), src/hooks/usePreInvoiceAccess.ts (new), src/services/api.ts (`details` on errors; top-level `preInvoiceId` folded in), src/components/modular/invoices/invoiceTable.tsx (`AquaTableAction.hidden`), src/components/tabs/QuotationsTab.tsx, src/pages/Dashboard.tsx (nav item, `?preInvoice=` / `?quotation=` deep links), docs.md, docs/ELEMENTS.md
- Why: backend (AQUAKARTBACKEND d79b545) added pre-invoices and admin-created offline payment links; staff create documents/links in the CRM, customers pay on the storefront.
- Watch: the pay URL exists only in the one-time dialog's state — never log/store it. The CRM never sends amounts to payment APIs. Backend gaps: link state has no `paidAttemptId` (Retry invoice stays hidden; reconcile from Commerce admin → Payments), quotations carry only the pre-invoice id (the drawer fetches the number), and convert-to-invoice sends `preInvoiceId` outside `details`. The quotation form keeps its own inline line editor; `LineItemsEditor` is pre-invoice only for now.

### 2026-11-17 — Environment: Firebase service account import; GOOGLE_APPLICATION_CREDENTIALS blocked

- What: "Firebase service account" button (settings.manage) opens a drawer: choose the service-account .json → validated (type, project_id, client_email, PEM private_key; warns if the email's project differs) → review (new vs current values, key shown only as length + key-ID suffix, "Replace" tick when stored, delete stored GOOGLE_APPLICATION_CREDENTIALS) → saves FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL (plain) and FIREBASE_PRIVATE_KEY (always secret) one by one, then the delete; stops at the first failure with Retry and a mixed-credentials warning; reports when the server's own .env still sets GOOGLE_APPLICATION_CREDENTIALS (`fallback: "server-env"`). New variable refuses and Import .env skips GOOGLE_APPLICATION_CREDENTIALS. Docs now warn that the local backend's DB_URL may be the shared/production database.
- Files: src/utils/firebaseServiceAccount.ts (new), src/utils/firebaseServiceAccount.test.ts (new, 10 tests), src/components/modular/settings/EnvFirebaseDialog.tsx (new), src/components/tabs/SettingsTab.tsx (`onImportFirebase`, `handleFirebaseSaved`), src/components/tabs/SettingsTab.test.tsx, src/utils/aquaEnv.ts (`BLOCKED_ENV_KEYS`, `blockedEnvKeyReason`), src/utils/aquaEnv.test.ts, src/utils/envImport.ts, src/utils/envImport.test.ts, docs.md, docs/ELEMENTS.md, CLAUDE.md
- Why: staff have the Firebase service-account JSON; the backend reads the three FIREBASE\_\* variables, and GOOGLE_APPLICATION_CREDENTIALS (a missing file path on production) would override them.
- Watch: no atomic save; a failure part-way can leave mixed credentials (dialog warns, Retry continues). Firebase Admin is cached per backend process: restart after replacing credentials. The CRM can't see a GOOGLE_APPLICATION_CREDENTIALS that exists only in the server's own .env until a delete reports the fallback.

### 2026-11-17 — API origin: local backend (port 5300) in dev, production in builds

- What: `src/config/api.ts` now picks the origin for the whole CRM (`resolveApiOrigin`): `npm run dev` → `http://localhost:5300`, builds → `https://api.aquakart.co.in`, `VITE_API_ORIGIN` overrides both. `services/api.ts` imports its three base URLs from it; the hardcoded production URLs in `InvoicesTab.tsx`, `NotificationsTab.tsx` and `InvoiceReportPage.tsx` now use it too.
- Files: src/config/api.ts, src/config/api.test.ts (new, 3 tests), src/services/api.ts, src/components/tabs/InvoicesTab.tsx, src/components/tabs/NotificationsTab.tsx, src/pages/InvoiceReportPage.tsx, docs.md, AGENTS.md, CLAUDE.md
- Why: user wants dev to use the local backend and production to keep the existing base. User chose 5300 (backend default) because the CRM dev server already uses 4000.
- Watch: `npm run dev` now needs the backend running locally (`npm start` in AQUAKARTBACKEND); logins/tokens are per backend. `npm run preview` still uses production.

### 2026-11-17 — Settings → Environment: Import .env (paste or upload)

- What: "Import .env" button (settings.manage) opens a drawer: paste (masked, show/hide) or pick a .env file → review table (New / Replace / Kept / Skipped with reason, per-row Import + Secret ticks, duplicates note, "Replace stored values" option) → saves selected rows one by one via `PUT /crm/env/:key` with progress, Stop, and Retry for unsaved rows; list reloads and the restart note shows. Parser = dotenv.parse rules; skip rules and Secret guess = backend `npm run env:import` (plus URLs with user:password@ count as secret).
- Files: src/utils/envImport.ts (new), src/utils/envImport.test.ts (new, 11 tests), src/components/modular/settings/EnvImportDialog.tsx (new), src/components/tabs/SettingsTab.tsx (`onImport`, `handleImported`), src/components/tabs/SettingsTab.test.tsx, docs/ELEMENTS.md, CLAUDE.md (component index)
- Why: user wants to load an existing .env into the DB from the CRM instead of only the backend CLI.
- Watch: no bulk endpoint, so a run is N requests and can stop half-way (results list what was saved). Replace overwrites live config. The pasted text/file content stays in component memory only; don't add drafts or storage. If the backend upgrades dotenv, re-check the fixture in envImport.test.ts.

### 2026-11-17 — Settings → Environment screen for the backend's aqua-env config

- What: new top-level "Settings" tab (sub-view "Environment") listing `/v1/crm/env` variables (key, masked/plain value, Secret badge, description, updated, "Not readable"/"Not in effect" chips, search by key) with banners for a missing encryption key and keys that failed to load. With `settings.manage`: create (key auto-uppercase + pattern/reserved check, value with show/hide or multi-line, secret on by default, description), edit (never prefilled; empty value = keep current; secret/description alone), delete confirm with fallback message; restartNote shown after each change; 409 offers Try again. Nav item hidden without `settings.read` (`filterGatedItems`).
- Files: src/components/tabs/SettingsTab.tsx (new), src/components/tabs/SettingsTab.test.tsx (new, 7 tests), src/services/aquaEnvService.ts (new), src/services/aquaEnvService.test.ts (new, 6 tests), src/utils/aquaEnv.ts (new), src/utils/aquaEnv.test.ts (new, 44 tests), src/hooks/useSettingsAccess.ts (new), src/utils/permissions.ts (`filterGatedItems`), src/pages/Dashboard.tsx, src/index.css (`.env-value-masked`), docs.md, docs/ELEMENTS.md
- Why: backend now stores its configuration encrypted in MongoDB "aqua-env"; staff manage it from the CRM. No backend changes.
- Watch: never log values, put them in URLs, browser storage or drafts (`usePersistentFormDraft`). Manage probe is `PUT /env/__probe` (backend returns 400 INVALID_KEY without writing). Role editor shows raw permission names from the API, so no CRM change was needed there. `-webkit-text-security` masking of multi-line secrets isn't supported in every browser; the dialog warns when it isn't.

### 2026-11-13 — Quotations: Move to invoice / Move to PO invoice (quotation kept, marked Sold)

- What: two new quotation row actions open a `MoveToInvoiceDialog` (SidebarDialog) with invoice line preview, total, payment status/type, and pre-checks (name, Indian phone, products, GST no/name). Confirm → `POST /quotations/:id/convert-to-invoice` `{ po, paidStatus, paymentType }`. Backend creates a normal invoice via `persistInvoice` (stock + WhatsApp, same as manual create), sets `sourceQuotationId/No` on the invoice, and marks the quotation `Sold` with `convertedToInvoice`. Re-running returns the existing invoice (no duplicates). New `Sold` status; Edit is blocked for moved quotations; View shows the linked invoice no.
- Files: src/utils/quotationInvoice.ts (new), src/utils/quotationInvoice.test.ts (new, 4 tests), src/services/quotationsService.ts (`convertToInvoice`), src/components/tabs/QuotationsTab.tsx, docs/ELEMENTS.md. Backend (AQUAKARTBACKEND): src/services/quotation/quotationInvoice.js (new), test/quotationInvoice.test.js (new, 8), src/controllers/crm/quotation.js (`convertQuotationToInvoice` was a 501 stub; `Sold` in allowed/terminal statuses; populate adds `po`), src/models/crm/quotation.js (`Sold`), src/models/crm/invoice.js (`sourceQuotationId`, `sourceQuotationNo`).
- Why: user wants quotations moved into the invoice collection as a regular or PO invoice while the quotation stays as it is, marked sold.
- Watch: invoice `productPrice` = quotation line value (qty×price − discount + tax); quotation-level discount/tax is spread proportionally (remainder on the largest line). The invoice's `quotation` flag stays false — true would drop it from GST reports. Needs the backend deploy; until then the button shows the 501 message.

### 2026-11-12 — GSTIN portal: a 404 without a code means the backend route isn't deployed, not "GSTIN not found" (src/services/gstinPortal.ts, gstinPortal.test.ts)

### 2026-11-11 — Drawer action bars pinned below the scroll area (all drawers)

- What: `SidebarDialog` and 12 drawers built on `ResizableFloatingSidebar` rendered their action bar as a `sticky bottom-0` div inside the scroll area, so fields scrolled through the 20px scroll padding under it. All now pass the bar as the shell's `footer` prop (fixed `<footer>` below the scroll area). Moved submit buttons got `form=` ids (`customer-form`, `seo-page-form`).
- Files: src/components/ui/SidebarDialog.tsx, src/components/modular/products/{CatalogDeleteDialog,ProductFormPanel,TaxonomyFormPanel}.tsx, src/components/modular/stock/{stockDeleteDialog,stockFormDialog}.tsx, src/components/tabs/{ActivitiesTab,CustomersTab,DealsTab,LeadsTab,OrdersTab,QuotationsTab,SeoTab}.tsx, docs/ELEMENTS.md, AGENTS.md
- Why: user saw the blog drawer's footer floating over fields with content showing beneath it, and asked for a clean pinned footer in every drawer.
- Watch: a button moved out of its `<form>` needs `form="id"` to submit. Footers are now always visible (also when content is short) — don't add new in-scroll sticky bars.

### 2026-11-11 — Clickable AI field robots + blog SEO score with Auto fix

- What: field robots (were `aria-hidden`, `pointer-events: none`) are now 44px buttons. Blog: title, category (AI picks from options), related product (pick), brand, short description, keywords, keyphrases, notes, AI topic. Product: title, brand, keywords. Category/subcategory: title, keywords, description. Quick invoice paste: runs Format with AI. Each opens `AIAssist` with a field-specific Suggest (works on empty fields) plus Improve/Shorten/translate/custom. Blog editor gets a first "SEO score" section: live 0–100 score with check list, and "Auto fix" → Gemini (`aiService.generate`, json) proposes metadata; editor ticks fields, sees projected score, applies to the form; saving is still "Update blog".
- Files: src/components/ai/AIAssist.tsx (`variant`, `suggest`, `options`), src/components/ai/AIFieldAnimation.tsx (`assist`, `action`), src/components/ai/aiFieldWorking.tsx (new; context moved out to avoid a circular import, re-exported), src/index.css (`.ai-field-bot-interactive`, `.ai-field-bot-button`), src/utils/blogSeo.ts (new), src/utils/blogSeo.test.ts (new, 8 tests), src/components/modular/products/tabInnerContent/BlogSeoPanel.tsx (new), BlogFormDialog.tsx (`applySeoFix`, `blogContext`, robots), ProductFormPanel.tsx, TaxonomyFormPanel.tsx, src/components/modular/invoices/QuickInvoiceTab.tsx, docs/ELEMENTS.md
- Why: user reported the robots did nothing and asked for AI actions on them plus an Auto fix that uses the existing Gemini endpoint and shows an SEO score in the drawer.
- Watch: score is local and heuristic (not Google's); content checks (length, intro, headings, links, image) are manual — Auto fix never edits the article HTML. Published blogs: the AI slug starts unticked. Robots without AI configured show dimmed and do nothing.

### 2026-11-11 — Invoice form: fetch GSTIN details from the GST portal (Masters India)

- What: a valid GSTIN now also calls `GET /crm/admin/gstin/:gstin` (new backend route → Masters India, a licensed GSP reading the government GST record). Shows legal/trade name, status, registration date (amber if not Active); fills EMPTY GST name (legal name) + address from the portal; phone/email still come from past invoices (portal has none); past invoices are the fallback for name/address. "Use portal name & address" replaces differing typed values; "Undo fill" restores previous values; "Try again" on provider errors. Stale answers (GSTIN changed / form closed) are ignored.
- Files: src/services/gstinPortal.ts (new, `lookupGstinOnPortal()`), src/services/gstinPortal.test.ts (new, 5 tests), src/utils/gstin.ts (`taxpayerGstDetails`, `differingGstFields`), src/utils/gstin.test.ts (+2), src/components/modular/invoices/invoiceDialog.tsx (`runPortalLookup()`, `usePortalDetails()`, `GstFills` with previous values, status block), src/components/tabs/InvoicesTab.tsx (passes `lookupGstinOnPortal`), docs/ELEMENTS.md. Backend (AQUAKARTBACKEND): src/services/gstinLookup.js, src/controllers/crm/gstinLookup.js, src/routes/crm/invoice.js, src/docs/gstinLookup.js, test/gstinLookup.test.js.
- Why: user wants GST details fetched from the government portal; the portal has no open API (captcha), so a GSP is required; user chose Masters India.
- Watch: backend returns 503 `GSTIN_LOOKUP_DISABLED` until `MASTERS_INDIA_USERNAME/PASSWORD/CLIENT_ID/CLIENT_SECRET` are set on the server; the CRM then shows "isn't set up" and falls back to past invoices. Each lookup is billed (backend caches 24 h in memory).

### 2026-11-11 — Invoice form: GSTIN validation + prefill from past invoices

- What: typing/pasting a complete GSTIN validates format, state code and mod-36 check digit (shows state + PAN, or a hint; never blocks save) and fills only EMPTY GST name/phone/email/address from the newest earlier invoices with that GSTIN, with a source note and "Undo fill". No network; registry lookup was not chosen.
- Files: src/utils/gstin.ts (new: `describeGstin`, `gstinCheckDigit`, `findGstDetails`, `fillEmptyGstFields`), src/utils/gstin.test.ts (new, 12 tests), src/components/modular/invoices/invoiceDialog.tsx (`handleGstinChange()`, `undoGstFill()`, optional prop `findGstDetails`), src/components/tabs/InvoicesTab.tsx (passes lookup over `invoices`, excluding the edited one), docs/ELEMENTS.md
- Why: user asked for GST details to be detected and prefilled when a GSTIN is typed; chose past records + fill-empty-only.
- Watch: reuses `GST_STATES`/`validGSTIN` from utils/gstReport.ts. Customer profiles (also hold gstDetails) are not searched — not loaded in InvoicesTab.

### 2026-11-11 — Category photos upload as multipart files with keepPhotos

- What: category create/update convert data-URI photos to binary Files and send multipart (`photos` files + `keepPhotos` JSON on update); existing-only edits send small JSON; a new photo placed before an existing one triggers a follow-up JSON reorder PUT. Saving with zero photos is blocked (backend can't clear the last photo; create requires one). Errors 400/413 (JSON + HTML)/502/timeout/network → toast + banner with the user's photo number. Saved category is upserted into the list instead of refetching.
- Files: src/services/categoryPhotos.ts (new, `saveCategoryWithPhotos()`), src/services/categoryPhotos.test.ts (new, 31 tests), src/services/api.ts (`request()` no JSON Content-Type for FormData; passes `code`/`stage`/`photoIndex`; `TIMEOUT`/`NETWORK_ERROR`; `postForm`/`putForm`), src/services/apiService.ts (`categoriesService.create/update`), src/components/tabs/ProductsTab.tsx (`handleCategorySubmit()`, `toCategory`), src/components/modular/products/TaxonomyFormPanel.tsx (category `maxPhotos` 10), docs/ELEMENTS.md (Catalog table + ApiService error fields)
- Why: base64 JSON hit the API proxy's 1 MiB limit (nginx HTML 413 without CORS → generic failure); backend db8c049 added multipart keepPhotos.
- Watch: backend contract in AQUAKARTBACKEND `src/controllers/category.js` `updateCategory()` — keepPhotos is ignored without files; uploads always append after kept photos. Reorder PUT is a second request (not atomic; failure = saved + info toast). PhotoUploader itself is unchanged (shared with products/subcategories/blogs).
