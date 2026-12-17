# Change log (newest first, max 25 entries — older ones move to changes-archive.md)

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
