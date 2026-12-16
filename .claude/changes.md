# Change log (newest first, max 25 entries — older ones move to changes-archive.md)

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
