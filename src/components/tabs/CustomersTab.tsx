import type { FormEvent, ReactNode } from "react";
import { AnimatePresence } from "framer-motion";
import {
  Building2,
  CheckCircle2,
  Copy,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  Mail,
  Link2,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  User,
  XCircle,
} from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import { PAID_LABELS, paidStatusOf } from "../../utils/invoiceStatus";
import ResizableFloatingSidebar from "../ui/ResizableFloatingSidebar";
import {
  LiquidButton,
  LiquidCheckbox,
  LiquidIconButton,
  LiquidInput,
  LiquidSelect,
  LiquidTextarea,
} from "../ui/liquid";
import {
  type CustomerSourceTab,
  type SourceTab,
  type DialogTab,
  type UserCrudForm,
  ROLE_LABELS,
  initialsOf,
  text,
  money,
  safeDate,
  formatINR,
  getArray,
  addressText,
  getOrderId,
  getInvoiceId,
  getReviewId,
  getProductName,
  getQuantity,
  getPrice,
  emptyAddressForm,
  emptyReviewForm,
  useCustomersScreen,
  type CustomersScreen,
} from "./useCustomersScreen";

export type { CustomerSourceTab } from "./useCustomersScreen";

type CustomersTabProps = {
  activeSource: CustomerSourceTab;
};

export default function CustomersTab({ activeSource }: CustomersTabProps) {
  const s = useCustomersScreen(activeSource);
  const {
    copy,
    currentPage,
    deleteProfile,
    filteredCustomers,
    firstResult,
    lastResult,
    loadCustomers,
    loading,
    openCreate,
    openDetails,
    openEdit,
    pageSize,
    paginatedCustomers,
    searchQuery,
    sendWhatsApp,
    setCurrentPage,
    setPageSize,
    setSearchQuery,
    totalPages,
  } = s;
  return (
    <TabInnerContent
      title="Customers"
      description="Online ecommerce users and offline invoice customers"
    >
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[240px] flex-1 lg:max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <LiquidInput
              type="search"
              aria-label="Search customers"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search name, phone, email, address..."
              className="pl-10"
            />
          </div>
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => loadCustomers(activeSource)}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Refresh
          </LiquidButton>
        </div>
        <LiquidButton type="button" variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Add{" "}
          {activeSource === "online" ? "Online User" : "Offline Customer"}
        </LiquidButton>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white/70 p-4 shadow-xl dark:border-white/10 dark:bg-white/[0.03]">
        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-4 dark:border-white/10">
          <div>
            <h2 className="text-lg font-semibold text-neutral-950 dark:text-white">
              {activeSource === "online"
                ? "Online Customers"
                : "Offline Customers"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-white/50">
              Customer records and invoice activity
            </p>
          </div>
          <span className="rounded-full bg-sky-500/10 px-3 py-1.5 text-xs font-bold text-sky-700 dark:text-sky-300">
            {filteredCustomers.length.toLocaleString("en-IN")} records
          </span>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Loading
            customers...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-white/40">
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Address</th>
                  <th className="px-4 py-3">Invoice Login</th>
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedCustomers.map((customer) => (
                  <tr
                    key={`${customer.source}-${customer.key || customer.id}`}
                    className="border-b border-slate-100 transition hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/[0.04]"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-400 p-2.5 text-white">
                          <User className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-bold text-neutral-950 dark:text-white">
                            {customer.name || "Customer"}
                          </p>
                          <p className="text-xs font-semibold uppercase text-slate-400">
                            {customer.source} ·{" "}
                            {customer.source === "online"
                              ? ROLE_LABELS[customer.role] ||
                                `role ${customer.role}`
                              : "invoice"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700 dark:text-white/70">
                      {customer.phone ? (
                        <button
                          className="inline-flex items-center gap-1"
                          onClick={() => copy(customer.phone)}
                        >
                          {customer.phone} <Copy className="h-3 w-3" />
                        </button>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700 dark:text-white/70">
                      {customer.email || "-"}
                    </td>
                    <td
                      className="max-w-[260px] truncate px-4 py-4 text-sm text-slate-700 dark:text-white/70"
                      title={customer.address}
                    >
                      {customer.address || "-"}
                    </td>
                    <td className="px-4 py-4">
                      <InvoiceLoginBadge
                        linked={customer.invoiceLoginLinked}
                        enrichedAt={customer.invoiceProfileEnrichedAt}
                      />
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2 text-xs font-bold">
                        <button
                          onClick={() => openDetails(customer, "orders")}
                          className="rounded-full bg-emerald-500/10 px-3 py-1 text-emerald-600 dark:text-emerald-300"
                        >
                          {customer.ordersCount} Orders
                        </button>
                        <button
                          onClick={() => openDetails(customer, "invoices")}
                          className="rounded-full bg-blue-500/10 px-3 py-1 text-blue-600 dark:text-blue-300"
                        >
                          {customer.invoicesCount} Invoices
                        </button>
                        <button
                          onClick={() => openDetails(customer, "reviews")}
                          className="rounded-full bg-amber-500/10 px-3 py-1 text-amber-600 dark:text-amber-300"
                        >
                          {customer.reviewsCount} Reviews
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <LiquidIconButton
                          type="button"
                          onClick={() => openDetails(customer)}
                          title="View details"
                          aria-label={`View ${customer.name || "customer"}`}
                          className="text-sky-500"
                        >
                          <Eye className="h-4 w-4" />
                        </LiquidIconButton>
                        {customer.phone && (
                          <LiquidIconButton
                            type="button"
                            onClick={() => sendWhatsApp(customer.phone)}
                            title="WhatsApp"
                            aria-label={`WhatsApp ${customer.name || "customer"}`}
                            className="text-emerald-500"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </LiquidIconButton>
                        )}
                        <LiquidIconButton
                          type="button"
                          onClick={() => openEdit(customer)}
                          title="Edit"
                          aria-label={`Edit ${customer.name || "customer"}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </LiquidIconButton>
                        <LiquidIconButton
                          type="button"
                          onClick={() => deleteProfile(customer)}
                          title="Delete"
                          aria-label={`Delete ${customer.name || "customer"}`}
                          className="text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </LiquidIconButton>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredCustomers.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-12 text-center text-sm text-slate-500"
                    >
                      No customers found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        {!loading && filteredCustomers.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-white/50">
              Showing {firstResult}–{lastResult} of{" "}
              {filteredCustomers.length.toLocaleString("en-IN")}
            </p>
            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <span className="text-xs font-semibold text-slate-500 dark:text-white/50">
                Rows
              </span>
              <LiquidSelect
                aria-label="Rows per page"
                value={String(pageSize)}
                onChange={(event) => setPageSize(Number(event.target.value))}
                wrapperClassName="w-20"
              >
                {[10, 25, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </LiquidSelect>
              <LiquidIconButton
                type="button"
                aria-label="Previous page"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                className="disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </LiquidIconButton>
              <span className="min-w-20 text-center text-xs font-bold text-neutral-950 dark:text-white">
                {currentPage} / {totalPages}
              </span>
              <LiquidIconButton
                type="button"
                aria-label="Next page"
                disabled={currentPage === totalPages}
                onClick={() =>
                  setCurrentPage((page) => Math.min(totalPages, page + 1))
                }
                className="disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </LiquidIconButton>
            </div>
          </div>
        )}
      </div>

      <CustomerDialogs s={s} />
    </TabInnerContent>
  );
}

/** The create/edit drawer and the customer detail drawer, shared by the
 * classic tab and the new UI. */
export function CustomerDialogs({ s }: { s: CustomersScreen }) {
  const {
    showUserForm,
    editingCustomer,
    activeSource,
    userForm,
    setUserForm,
    setShowUserForm,
    clearUserDraft,
    saveUser,
    selectedCustomer,
    dialogTab,
    setDialogTab,
    detailLoading,
    setSelectedCustomer,
    copy,
    sendWhatsApp,
    openEdit,
    deleteProfile,
    addressForm,
    setAddressForm,
    editingAddressId,
    setEditingAddressId,
    saveAddress,
    clearAddressDraft,
    editAddress,
    deleteAddress,
    reviewForm,
    setReviewForm,
    editingReviewId,
    setEditingReviewId,
    saveReview,
    clearReviewDraft,
    editReview,
    deleteReview,
  } = s;
  return (
    <>
      <AnimatePresence>
        {showUserForm && (
          <UserFormModal
            source={editingCustomer?.source || activeSource}
            editing={!!editingCustomer}
            form={userForm}
            setForm={setUserForm}
            onClose={() => setShowUserForm(false)}
            onClear={() => void clearUserDraft()}
            onSubmit={saveUser}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedCustomer && (
          <CustomerDetailModal
            customer={selectedCustomer}
            activeTab={dialogTab}
            setActiveTab={setDialogTab}
            loading={detailLoading}
            onClose={() => setSelectedCustomer(null)}
            onCopy={copy}
            onWhatsApp={sendWhatsApp}
            onEditProfile={() => openEdit(selectedCustomer)}
            onDeleteProfile={() => deleteProfile(selectedCustomer)}
            addressForm={addressForm}
            setAddressForm={setAddressForm}
            editingAddressId={editingAddressId}
            setEditingAddressId={setEditingAddressId}
            onSaveAddress={saveAddress}
            onClearAddress={() => void clearAddressDraft()}
            onEditAddress={editAddress}
            onDeleteAddress={deleteAddress}
            reviewForm={reviewForm}
            setReviewForm={setReviewForm}
            editingReviewId={editingReviewId}
            setEditingReviewId={setEditingReviewId}
            onSaveReview={saveReview}
            onClearReview={() => void clearReviewDraft()}
            onEditReview={editReview}
            onDeleteReview={deleteReview}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function UserFormModal({
  source,
  editing,
  form,
  setForm,
  onClose,
  onClear,
  onSubmit,
}: {
  source: SourceTab;
  editing: boolean;
  form: UserCrudForm;
  setForm: (form: UserCrudForm) => void;
  onClose: () => void;
  onClear: () => void;
  onSubmit: (event?: FormEvent) => void;
}) {
  const online = source === "online";
  const set = (patch: Partial<UserCrudForm>) => setForm({ ...form, ...patch });
  return (
    <ResizableFloatingSidebar
      open
      onClose={onClose}
      title={
        editing
          ? "Edit customer"
          : online
            ? "New online user"
            : "New offline customer"
      }
      subtitle={
        online
          ? "Ecommerce account details"
          : "Customer details used on invoices"
      }
      widthStorageKey="aquacrm:customer-editor-width"
      initialWidth={620}
      minWidth={460}
      maxWidth={960}
      footer={
        <div className="flex justify-end gap-2">
          <LiquidButton type="button" onClick={onClose} variant="soft">
            Close
          </LiquidButton>
          <LiquidButton type="button" onClick={onClear} variant="danger">
            Clear draft
          </LiquidButton>
          <LiquidButton type="submit" form="customer-form" variant="primary">
            {editing ? "Save changes" : "Create customer"}
          </LiquidButton>
        </div>
      }
    >
      <form id="customer-form" onSubmit={onSubmit} className="space-y-5">
        <div className="rounded-2xl border border-emerald-400/15 bg-emerald-400/5 px-4 py-3 text-xs font-semibold text-emerald-100">
          Draft auto-saves locally. Closing keeps your work.
        </div>
        {online ? (
          <>
            <FormSection title="Basic details">
              <LiquidInput
                label="First name"
                required
                autoComplete="given-name"
                value={form.firstName}
                onChange={(e) => set({ firstName: e.target.value })}
              />
              <LiquidInput
                label="Last name"
                autoComplete="family-name"
                value={form.lastName}
                onChange={(e) => set({ lastName: e.target.value })}
              />
              <LiquidInput
                label="Phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => set({ phone: e.target.value })}
              />
              <LiquidInput
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => set({ email: e.target.value })}
              />
              <LiquidInput
                label="Alternative email"
                type="email"
                inputMode="email"
                autoComplete="off"
                value={form.alternativeEmail}
                onChange={(e) => set({ alternativeEmail: e.target.value })}
              />
              <LiquidInput
                label="Date of birth"
                type="date"
                autoComplete="bday"
                value={form.dob}
                onChange={(e) => set({ dob: e.target.value })}
              />
            </FormSection>
            <FormSection title="Account">
              <LiquidSelect
                label="Role"
                value={form.role}
                onChange={(e) => set({ role: e.target.value })}
              >
                {Object.entries(ROLE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </LiquidSelect>
              <div className="grid grid-cols-1 gap-2 self-end sm:grid-cols-2">
                <LiquidCheckbox
                  label="Email verified"
                  checked={form.isEmailVerfied}
                  onChange={(e) => set({ isEmailVerfied: e.target.checked })}
                />
                <LiquidCheckbox
                  label="Mobile verified"
                  checked={form.ismobileLoginConfirmation}
                  onChange={(e) =>
                    set({ ismobileLoginConfirmation: e.target.checked })
                  }
                />
              </div>
            </FormSection>
            <FormSection title="Selected address">
              <LiquidInput
                label="Street"
                autoComplete="street-address"
                wrapperClassName="sm:col-span-2"
                value={form.street}
                onChange={(e) => set({ street: e.target.value })}
              />
              <LiquidInput
                label="City"
                autoComplete="address-level2"
                value={form.city}
                onChange={(e) => set({ city: e.target.value })}
              />
              <LiquidInput
                label="State"
                autoComplete="address-level1"
                value={form.state}
                onChange={(e) => set({ state: e.target.value })}
              />
              <LiquidInput
                label="PIN code"
                inputMode="numeric"
                autoComplete="postal-code"
                value={form.postalCode}
                onChange={(e) => set({ postalCode: e.target.value })}
              />
            </FormSection>
            <FormSection title="GST details" hint="Optional">
              <LiquidInput
                label="GSTIN"
                autoComplete="off"
                value={form.gstNo}
                onChange={(e) => set({ gstNo: e.target.value.toUpperCase() })}
              />
              <LiquidInput
                label="GST phone"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                value={form.gstPhone}
                onChange={(e) => set({ gstPhone: e.target.value })}
              />
              <LiquidInput
                label="GST email"
                type="email"
                inputMode="email"
                autoComplete="off"
                value={form.gstEmail}
                onChange={(e) => set({ gstEmail: e.target.value })}
              />
              <LiquidInput
                label="GST address"
                autoComplete="off"
                value={form.gstAddres}
                onChange={(e) => set({ gstAddres: e.target.value })}
              />
            </FormSection>
          </>
        ) : (
          <FormSection title="Customer details">
            <LiquidInput
              label="Name"
              required
              autoComplete="name"
              value={form.name}
              onChange={(e) => set({ name: e.target.value })}
            />
            <LiquidInput
              label="Phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={(e) => set({ phone: e.target.value })}
            />
            <LiquidInput
              label="Email"
              type="email"
              inputMode="email"
              autoComplete="email"
              wrapperClassName="sm:col-span-2"
              value={form.email}
              onChange={(e) => set({ email: e.target.value })}
            />
            <LiquidTextarea
              label="Address used on invoices"
              autoComplete="street-address"
              rows={3}
              wrapperClassName="sm:col-span-2"
              value={form.address}
              onChange={(e) => set({ address: e.target.value })}
            />
          </FormSection>
        )}
      </form>
    </ResizableFloatingSidebar>
  );
}

function FormSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-3 flex items-baseline gap-2 text-xs font-black uppercase tracking-wide text-slate-500 dark:text-white/50">
        {title}
        {hint && (
          <span className="font-semibold normal-case tracking-normal text-slate-400 dark:text-white/40">
            {hint}
          </span>
        )}
      </legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function CustomerDetailModal(props: any) {
  const {
    customer,
    activeTab,
    setActiveTab,
    loading,
    onClose,
    onWhatsApp,
    onEditProfile,
  } = props;
  const online = customer.source === "online";
  const tabs: [DialogTab, string, number | null, typeof User][] = [
    ["profile", "Profile", null, User],
    ["addresses", "Addresses", customer.addresses.length, MapPin],
    ["orders", "Orders", customer.orders.length, ShoppingBag],
    ["invoices", "Invoices", customer.invoices.length, Package],
    ["reviews", "Reviews", customer.reviews.length, Star],
  ];
  const stats = [
    [customer.orders.length || customer.ordersCount, "orders"],
    [customer.invoices.length || customer.invoicesCount, "invoices"],
    [customer.reviews.length || customer.reviewsCount, "reviews"],
  ] as const;

  return (
    <ResizableFloatingSidebar
      open
      onClose={onClose}
      title={customer.name || "Customer profile"}
      subtitle={`${online ? "Online user" : "Offline customer"} · ${customer.email || customer.phone || "No contact details"}`}
      widthStorageKey="aquacrm:customer-details-width"
      initialWidth={680}
      minWidth={480}
      maxWidth={1100}
      footer={
        <div className="flex gap-3">
          {customer.phone && (
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => onWhatsApp(customer.phone)}
              className="flex-1"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
            </LiquidButton>
          )}
          <LiquidButton
            type="button"
            variant="primary"
            onClick={onEditProfile}
            className="flex-1"
          >
            <Edit2 className="h-4 w-4" aria-hidden="true" /> Edit profile
          </LiquidButton>
        </div>
      }
    >
      <div className="mb-4 flex items-center gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-400 text-sm font-black text-white"
          aria-hidden="true"
        >
          {initialsOf(customer.name || customer.email || "")}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip tone={online ? "sky" : "slate"}>
              {online ? "Online" : "Offline"}
            </Chip>
            {online && (
              <Chip tone="slate">
                {ROLE_LABELS[customer.role] || `Role ${customer.role}`}
              </Chip>
            )}
            {online && (
              <Chip tone={customer.isEmailVerfied ? "emerald" : "slate"}>
                {customer.isEmailVerfied ? (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <XCircle className="h-3 w-3" aria-hidden="true" />
                )}
                Email {customer.isEmailVerfied ? "verified" : "unverified"}
              </Chip>
            )}
            {customer.createdAt && (
              <span className="text-[11px] text-slate-500 dark:text-white/50">
                Since {safeDate(customer.createdAt)}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-white/60">
            {stats.map(([count, label], index) => (
              <span key={label}>
                {index > 0 && " · "}
                <strong className="text-neutral-950 dark:text-white">
                  {count}
                </strong>{" "}
                {label}
              </span>
            ))}
            {customer.totalSpent > 0 && (
              <>
                {" · "}
                <strong className="text-emerald-600 dark:text-emerald-300">
                  {formatINR(customer.totalSpent)}
                </strong>{" "}
                spent
              </>
            )}
          </p>
        </div>
      </div>

      <div
        className="sticky -top-5 z-10 -mx-5 mb-4 flex gap-1 overflow-x-auto border-b border-white/10 bg-slate-950/95 px-5 py-2 backdrop-blur-2xl"
        role="tablist"
        aria-label="Customer sections"
      >
        {tabs.map(([id, label, count, Icon]) => {
          const active = activeTab === id;
          return (
            <LiquidButton
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              variant={active ? "primary" : "ghost"}
              onClick={() => setActiveTab(id)}
              className="min-h-9 shrink-0 gap-1.5 px-3 text-sm"
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
              {count !== null && (
                <span
                  className={`rounded-full px-1.5 text-[11px] tabular-nums ${active ? "bg-white/25" : "bg-slate-200/70 dark:bg-white/10"}`}
                >
                  {count}
                </span>
              )}
            </LiquidButton>
          );
        })}
      </div>

      {loading && (
        <p
          className="mb-3 flex items-center gap-2 rounded-xl border border-sky-400/20 bg-sky-400/10 px-3 py-2 text-sm font-semibold text-sky-200"
          role="status"
        >
          <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />{" "}
          Loading the full profile…
        </p>
      )}
      <div role="tabpanel">
        {activeTab === "profile" && <ProfileTab {...props} />}
        {activeTab === "addresses" && <AddressesTab {...props} />}
        {activeTab === "orders" && (
          <RecordCards
            records={customer.orders}
            empty="No ecommerce orders yet."
            type="order"
            onCopy={props.onCopy}
          />
        )}
        {activeTab === "invoices" && (
          <RecordCards
            records={customer.invoices}
            empty="No invoices yet."
            type="invoice"
            onCopy={props.onCopy}
          />
        )}
        {activeTab === "reviews" && <ReviewsTab {...props} />}
      </div>
    </ResizableFloatingSidebar>
  );
}

function Chip({
  tone,
  children,
}: {
  tone: "sky" | "slate" | "emerald";
  children: ReactNode;
}) {
  const tones = {
    sky: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200",
    slate: "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-white/70",
    emerald:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

function DetailSection({
  title,
  icon: Icon,
  children,
  className = "",
}: {
  title: string;
  icon: typeof User;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.03] ${className}`}
    >
      <h4 className="mb-2 flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-slate-500 dark:text-white/50">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {title}
      </h4>
      <dl className="divide-y divide-slate-100 dark:divide-white/5">
        {children}
      </dl>
    </section>
  );
}

function DetailRow({
  label,
  value,
  actions,
}: {
  label: string;
  value?: ReactNode;
  actions?: ReactNode;
}) {
  const empty = value === undefined || value === null || value === "";
  return (
    <div className="flex min-h-10 items-center gap-3 py-1.5">
      <dt className="w-20 shrink-0 text-xs font-semibold text-slate-500 dark:text-white/50 sm:w-28">
        {label}
      </dt>
      <dd
        className={`min-w-0 flex-1 break-words text-sm ${empty ? "text-slate-400 dark:text-white/30" : "font-semibold text-neutral-950 dark:text-white"}`}
      >
        {empty ? "Not set" : value}
      </dd>
      {!empty && actions && (
        <div className="flex shrink-0 items-center gap-0.5">{actions}</div>
      )}
    </div>
  );
}

const rowActionClass =
  "!h-8 !w-8 !rounded-lg text-slate-500 hover:text-sky-600 dark:text-white/50 dark:hover:text-sky-300";

function RowAction({
  label,
  onClick,
  href,
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  children: ReactNode;
}) {
  return href ? (
    <a
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel="noreferrer"
      aria-label={label}
      title={label}
      className={`liquid-icon-button ${rowActionClass}`}
    >
      {children}
    </a>
  ) : (
    <LiquidIconButton
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={rowActionClass}
    >
      {children}
    </LiquidIconButton>
  );
}

function YesNo({ value }: { value: boolean }) {
  return value ? (
    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
      <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Yes
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-slate-500 dark:text-white/50">
      <XCircle className="h-4 w-4" aria-hidden="true" /> No
    </span>
  );
}

function ProfileTab({ customer, onCopy, onWhatsApp, onDeleteProfile }: any) {
  const online = customer.source === "online";
  const gst = customer.gstDetails || {};
  const phoneDigits = String(customer.phone || "").replace(/[^\d+]/g, "");
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <DetailSection title="Contact" icon={Phone}>
          <DetailRow
            label="Phone"
            value={customer.phone}
            actions={
              <>
                <RowAction label="Call" href={`tel:${phoneDigits}`}>
                  <Phone className="h-4 w-4" />
                </RowAction>
                <RowAction
                  label="WhatsApp"
                  onClick={() => onWhatsApp(customer.phone)}
                >
                  <MessageCircle className="h-4 w-4" />
                </RowAction>
                <RowAction
                  label="Copy phone"
                  onClick={() => onCopy(customer.phone)}
                >
                  <Copy className="h-4 w-4" />
                </RowAction>
              </>
            }
          />
          <DetailRow
            label="Email"
            value={customer.email}
            actions={
              <>
                <RowAction label="Send email" href={`mailto:${customer.email}`}>
                  <Mail className="h-4 w-4" />
                </RowAction>
                <RowAction
                  label="Copy email"
                  onClick={() => onCopy(customer.email)}
                >
                  <Copy className="h-4 w-4" />
                </RowAction>
              </>
            }
          />
          {online && (
            <DetailRow
              label="Alt. email"
              value={customer.alternativeEmail}
              actions={
                <RowAction
                  label="Copy alternative email"
                  onClick={() => onCopy(customer.alternativeEmail)}
                >
                  <Copy className="h-4 w-4" />
                </RowAction>
              }
            />
          )}
        </DetailSection>

        {online ? (
          <DetailSection title="Account" icon={ShieldCheck}>
            <DetailRow
              label="Name"
              value={[customer.firstName, customer.lastName]
                .filter(Boolean)
                .join(" ")}
            />
            <DetailRow
              label="Role"
              value={ROLE_LABELS[customer.role] || customer.role}
            />
            <DetailRow
              label="Email verified"
              value={<YesNo value={customer.isEmailVerfied} />}
            />
            <DetailRow
              label="Mobile verified"
              value={<YesNo value={customer.ismobileLoginConfirmation} />}
            />
            <DetailRow
              label="Date of birth"
              value={customer.dob ? safeDate(customer.dob) : ""}
            />
            <DetailRow
              label="Invoice login"
              value={
                <InvoiceLoginBadge
                  linked={customer.invoiceLoginLinked}
                  enrichedAt={customer.invoiceProfileEnrichedAt}
                />
              }
            />
            <DetailRow
              label="Profile enriched"
              value={
                customer.invoiceProfileEnrichedAt
                  ? safeDate(customer.invoiceProfileEnrichedAt)
                  : ""
              }
            />
          </DetailSection>
        ) : (
          <DetailSection title="Invoice customer" icon={Package}>
            <DetailRow label="Matched by" value={customer.key} />
            <DetailRow
              label="Invoices"
              value={String(customer.invoices.length || customer.invoicesCount)}
            />
            <DetailRow
              label="Total spent"
              value={
                customer.totalSpent > 0 ? formatINR(customer.totalSpent) : ""
              }
            />
            <DetailRow
              label="Invoice login"
              value={
                <InvoiceLoginBadge
                  linked={customer.invoiceLoginLinked}
                  enrichedAt={customer.invoiceProfileEnrichedAt}
                />
              }
            />
            <DetailRow
              label="Profile enriched"
              value={
                customer.invoiceProfileEnrichedAt
                  ? safeDate(customer.invoiceProfileEnrichedAt)
                  : ""
              }
            />
          </DetailSection>
        )}

        <DetailSection
          title={online ? "Selected address" : "Invoice address"}
          icon={MapPin}
        >
          <DetailRow
            label="Address"
            value={customer.address}
            actions={
              <RowAction
                label="Copy address"
                onClick={() => onCopy(customer.address)}
              >
                <Copy className="h-4 w-4" />
              </RowAction>
            }
          />
        </DetailSection>

        <DetailSection title="GST details" icon={Building2}>
          <DetailRow
            label="GSTIN"
            value={
              gst.gstNo ? <span className="font-mono">{gst.gstNo}</span> : ""
            }
            actions={
              <RowAction label="Copy GSTIN" onClick={() => onCopy(gst.gstNo)}>
                <Copy className="h-4 w-4" />
              </RowAction>
            }
          />
          <DetailRow label="GST phone" value={gst.gstPhone} />
          <DetailRow label="GST email" value={gst.gstEmail} />
          <DetailRow
            label="GST address"
            value={gst.gstAddres || gst.gstAddress}
          />
        </DetailSection>
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/60 p-4 dark:border-rose-400/20 dark:bg-rose-500/5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="text-sm font-bold text-rose-800 dark:text-rose-200">
            Delete customer
          </h4>
          <p className="text-xs text-rose-700/80 dark:text-rose-200/70">
            {online
              ? "Removes this ecommerce user account. This can't be undone."
              : "Removes this offline customer and their matching invoices. This can't be undone."}
          </p>
        </div>
        <LiquidButton
          type="button"
          variant="danger"
          onClick={onDeleteProfile}
          className="shrink-0"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
        </LiquidButton>
      </section>
    </div>
  );
}

function InvoiceLoginBadge({
  linked,
  enrichedAt,
}: {
  linked: boolean;
  enrichedAt?: string;
}) {
  return (
    <span
      title={
        enrichedAt ? `Profile enriched ${safeDate(enrichedAt)}` : undefined
      }
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
        linked
          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "bg-slate-500/10 text-slate-600 dark:text-white/50"
      }`}
    >
      <Link2 className="h-3.5 w-3.5" />
      {linked ? "Linked & enriched" : "Not linked"}
    </span>
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-white/40">
      {children}
    </div>
  );
}

function AddressesTab({
  customer,
  addressForm,
  setAddressForm,
  editingAddressId,
  setEditingAddressId,
  onSaveAddress,
  onClearAddress,
  onEditAddress,
  onDeleteAddress,
}: any) {
  const online = customer.source === "online";
  const selectedText = addressText(customer.selectedAddress);
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_360px]">
      <div className="space-y-2">
        {!online && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
            An offline customer's address comes from their invoice profile. Use{" "}
            <strong>Edit profile</strong> to change it.
          </p>
        )}
        {customer.addresses.length === 0 ? (
          <EmptyState>No saved addresses.</EmptyState>
        ) : (
          customer.addresses.map((address: any, index: number) => {
            const value = addressText(address);
            const isSelected = Boolean(selectedText) && value === selectedText;
            const id = text(address.id, address._id, index);
            return (
              <div
                key={id}
                className={`flex items-start gap-3 rounded-2xl border bg-white/70 p-3 dark:bg-white/[0.03] ${
                  editingAddressId &&
                  editingAddressId === text(address.id, address._id)
                    ? "border-sky-400 ring-2 ring-sky-400/30"
                    : "border-slate-200 dark:border-white/10"
                }`}
              >
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-neutral-950 dark:text-white">
                    Address {index + 1}
                    {isSelected && <Chip tone="emerald">Selected</Chip>}
                  </p>
                  <p className="mt-0.5 break-words text-sm text-slate-600 dark:text-white/65">
                    {value || "—"}
                  </p>
                </div>
                {online && (
                  <div className="flex shrink-0 gap-0.5">
                    <RowAction
                      label={`Edit address ${index + 1}`}
                      onClick={() => onEditAddress(address)}
                    >
                      <Edit2 className="h-4 w-4" />
                    </RowAction>
                    <RowAction
                      label={`Delete address ${index + 1}`}
                      onClick={() => onDeleteAddress(address)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </RowAction>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      {online && (
        <form
          onSubmit={onSaveAddress}
          className="rounded-2xl border border-slate-200 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.03]"
        >
          <fieldset className="space-y-3">
            <legend className="mb-1 text-sm font-black text-neutral-950 dark:text-white">
              {editingAddressId ? "Edit address" : "Add address"}
            </legend>
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
              Draft auto-saves locally.
            </p>
            <LiquidInput
              label="Street"
              required
              autoComplete="street-address"
              value={addressForm.street}
              onChange={(e) =>
                setAddressForm({ ...addressForm, street: e.target.value })
              }
            />
            <div className="grid grid-cols-2 gap-3">
              <LiquidInput
                label="City"
                autoComplete="address-level2"
                value={addressForm.city}
                onChange={(e) =>
                  setAddressForm({ ...addressForm, city: e.target.value })
                }
              />
              <LiquidInput
                label="PIN code"
                inputMode="numeric"
                autoComplete="postal-code"
                value={addressForm.postalCode}
                onChange={(e) =>
                  setAddressForm({ ...addressForm, postalCode: e.target.value })
                }
              />
            </div>
            <LiquidInput
              label="State"
              autoComplete="address-level1"
              value={addressForm.state}
              onChange={(e) =>
                setAddressForm({ ...addressForm, state: e.target.value })
              }
            />
            <LiquidCheckbox
              label="Use as selected address"
              checked={addressForm.makeSelected}
              onChange={(e) =>
                setAddressForm({
                  ...addressForm,
                  makeSelected: e.target.checked,
                })
              }
            />
            <div className="flex flex-wrap gap-2">
              <LiquidButton type="submit" variant="primary" className="flex-1">
                {editingAddressId ? "Update address" : "Save address"}
              </LiquidButton>
              {editingAddressId && (
                <LiquidButton
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setEditingAddressId(null);
                    setAddressForm(emptyAddressForm);
                  }}
                >
                  Cancel edit
                </LiquidButton>
              )}
              <LiquidButton
                type="button"
                variant="soft"
                onClick={onClearAddress}
              >
                Clear draft
              </LiquidButton>
            </div>
          </fieldset>
        </form>
      )}
    </div>
  );
}

function RecordCards({ records, empty, type, onCopy }: any) {
  if (!records.length) return <EmptyState>{empty}</EmptyState>;
  return (
    <div className="space-y-2">
      {records.map((record: any, index: number) => {
        const id = type === "order" ? getOrderId(record) : getInvoiceId(record);
        const total = money(
          record.total_amount,
          record.totalAmount,
          record.grandTotal,
        );
        const products = getArray(record, "products", "items", "orderItems");
        const rawStatus = text(
          record.paidStatus,
          record.paid_status,
          record.payment_status,
          record.status,
          record.orderStatus,
        );
        const paid =
          type === "invoice" ? paidStatusOf({ paid_status: rawStatus }) : null;
        return (
          <article
            key={text(record.id, record._id, id, index)}
            className="rounded-2xl border border-slate-200 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.03]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="truncate font-mono text-sm font-bold text-neutral-950 dark:text-white"
                    title={id}
                  >
                    {id || "—"}
                  </span>
                  {id && (
                    <RowAction
                      label={`Copy ${type} ID`}
                      onClick={() => onCopy(id)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </RowAction>
                  )}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-white/50">
                  {safeDate(
                    text(record.date, record.createdAt, record.created_at),
                  )}
                  {paid ? (
                    <Chip tone={paid === "paid" ? "emerald" : "slate"}>
                      {PAID_LABELS[paid]}
                    </Chip>
                  ) : (
                    rawStatus && (
                      <Chip tone="slate">{rawStatus.replace(/_/g, " ")}</Chip>
                    )
                  )}
                </p>
              </div>
              <p className="shrink-0 text-base font-black tabular-nums text-emerald-600 dark:text-emerald-300">
                {formatINR(total)}
              </p>
            </div>
            {products.length > 0 && (
              <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-xs dark:border-white/5">
                {products.map((product: any, productIndex: number) => (
                  <li key={productIndex} className="flex justify-between gap-3">
                    <span className="min-w-0 text-neutral-950 dark:text-white">
                      {getQuantity(product) > 1 && (
                        <span className="font-bold text-sky-600 dark:text-sky-300">
                          {getQuantity(product)}×{" "}
                        </span>
                      )}
                      {getProductName(product)}
                    </span>
                    {/* productPrice is already the line value — never multiply by quantity. */}
                    <span className="shrink-0 tabular-nums text-slate-500 dark:text-white/50">
                      {formatINR(getPrice(product))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        );
      })}
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  const value = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span
      className="shrink-0 text-amber-500"
      role="img"
      aria-label={`${value} out of 5 stars`}
    >
      {"★".repeat(value)}
      <span className="text-slate-300 dark:text-white/20">
        {"★".repeat(5 - value)}
      </span>
    </span>
  );
}

function ReviewsTab({
  customer,
  reviewForm,
  setReviewForm,
  editingReviewId,
  setEditingReviewId,
  onSaveReview,
  onClearReview,
  onEditReview,
  onDeleteReview,
}: any) {
  const offline = customer.source === "offline";
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_360px]">
      <div className="space-y-2">
        {customer.reviews.length === 0 ? (
          <EmptyState>No reviews yet.</EmptyState>
        ) : (
          customer.reviews.map((review: any, index: number) => (
            <article
              key={text(getReviewId(review), index)}
              className="rounded-2xl border border-slate-200 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-neutral-950 dark:text-white">
                    {text(
                      review.productName,
                      review.productTitle,
                      review.product?.title,
                      review.productId,
                      "Product",
                    )}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-white/50">
                    {safeDate(
                      text(review.created_at, review.createdAt, review.date),
                    )}
                  </p>
                </div>
                <Stars rating={Number(review.rating || 0)} />
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-white/65">
                {text(
                  review.comment,
                  review.text,
                  review.review,
                  "No review text.",
                )}
              </p>
              <div className="mt-2 flex justify-end gap-0.5">
                <RowAction
                  label="Edit review"
                  onClick={() => onEditReview(review)}
                >
                  <Edit2 className="h-4 w-4" />
                </RowAction>
                <RowAction
                  label="Delete review"
                  onClick={() => onDeleteReview(review)}
                >
                  <Trash2 className="h-4 w-4" />
                </RowAction>
              </div>
            </article>
          ))
        )}
      </div>
      <form
        onSubmit={onSaveReview}
        className="rounded-2xl border border-slate-200 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.03]"
      >
        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm font-black text-neutral-950 dark:text-white">
            {editingReviewId ? "Edit review" : "Add review"}
          </legend>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
            Draft auto-saves locally.
          </p>
          <LiquidInput
            label={offline ? "Invoice ID" : "Product ID"}
            required={!offline}
            autoComplete="off"
            value={offline ? reviewForm.invoiceId : reviewForm.productId}
            onChange={(e) =>
              setReviewForm(
                offline
                  ? { ...reviewForm, invoiceId: e.target.value }
                  : { ...reviewForm, productId: e.target.value },
              )
            }
          />
          <LiquidInput
            label="Reviewer name"
            autoComplete="off"
            value={reviewForm.name}
            onChange={(e) =>
              setReviewForm({ ...reviewForm, name: e.target.value })
            }
          />
          <LiquidSelect
            label="Rating"
            value={String(reviewForm.rating)}
            onChange={(e) =>
              setReviewForm({ ...reviewForm, rating: Number(e.target.value) })
            }
          >
            {[5, 4, 3, 2, 1].map((rating) => (
              <option key={rating} value={rating}>
                {"★".repeat(rating)} {rating} star{rating === 1 ? "" : "s"}
              </option>
            ))}
          </LiquidSelect>
          <LiquidTextarea
            label="Review"
            required
            rows={4}
            value={reviewForm.comment}
            onChange={(e) =>
              setReviewForm({ ...reviewForm, comment: e.target.value })
            }
          />
          <div className="flex flex-wrap gap-2">
            <LiquidButton type="submit" variant="primary" className="flex-1">
              {editingReviewId ? "Update review" : "Save review"}
            </LiquidButton>
            {editingReviewId && (
              <LiquidButton
                type="button"
                variant="ghost"
                onClick={() => {
                  setEditingReviewId(null);
                  setReviewForm(emptyReviewForm);
                }}
              >
                Cancel edit
              </LiquidButton>
            )}
            <LiquidButton type="button" variant="soft" onClick={onClearReview}>
              Clear draft
            </LiquidButton>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
