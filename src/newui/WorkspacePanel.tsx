import { useCallback, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import DashboardOverview from "../components/tabs/DashboardOverview";
import AnalyticsTab from "../components/tabs/AnalyticsTab";
import ReportsTab from "../components/tabs/ReportsTab";
import LeadsTab, { type PaymentFilter } from "../components/tabs/LeadsTab";
import DealsTab from "../components/tabs/DealsTab";
import ActivitiesTab from "../components/tabs/ActivitiesTab";
import OrdersTab from "../components/tabs/OrdersTab";
import InvoicesTab from "../components/tabs/InvoicesTab";
import QuotationsTab from "../components/tabs/QuotationsTab";
import PreInvoicesTab from "../components/tabs/PreInvoicesTab";
import CustomersTab, {
  type CustomerSourceTab,
} from "../components/tabs/CustomersTab";
import WhatsAppTab from "../components/tabs/WhatsAppTab";
import NotificationsTab from "../components/tabs/NotificationsTab";
import ServiceRemindersTab from "../components/tabs/ServiceRemindersTab";
import SocialPostsTab from "../components/tabs/SocialPostsTab";
import ImageStudioTab from "../components/tabs/ImageStudioTab";
import ContentSlotBoard from "../components/tabs/ContentSlotBoard";
import ContentAutomationTab from "../components/tabs/ContentAutomationTab";
import AIAssistantTab from "../components/tabs/AIAssistantTab";
import SeoTab from "../components/tabs/SeoTab";
import CommerceAdminTab from "../components/tabs/CommerceAdminTab";
import ProductsTab from "../components/tabs/ProductsTab";
import StockTab from "../components/tabs/StockTab";
import JobsTab from "../components/tabs/JobsTab";
import SettingsTab from "../components/tabs/SettingsTab";
import AdminIndex from "./AdminIndex";
import { appPath } from "./workspaces";

/*
 * Renders the classic tab behind a new-UI sub-tab. The classic tabs keep all
 * their services, drawers and behaviour; only the surrounding chrome changes.
 */

const LEAD_FILTERS: { id: PaymentFilter; label: string }[] = [
  { id: "pending", label: "Pending" },
  { id: "cod", label: "Cash on delivery" },
  { id: "paid", label: "Paid" },
  { id: "all", label: "All leads" },
];

const CUSTOMER_SOURCES: { id: CustomerSourceTab; label: string }[] = [
  { id: "online", label: "Online ecommerce" },
  { id: "offline", label: "Offline invoices" },
];

function ViewSwitch<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="nui-segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={option.id === value}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default function WorkspacePanel({
  workspaceId,
  subtabId,
}: {
  workspaceId: string;
  subtabId: string;
}) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const record = params.get("record");

  const setParam = useCallback(
    (name: string, value: string | null) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value === null) next.delete(name);
          else next.set(name, value);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  const clearRecord = useCallback(() => {
    if (params.has("record")) setParam("record", null);
  }, [params, setParam]);

  const openIn = (workspace: string, subtab: string, id?: string) =>
    navigate(
      `${appPath(workspace, subtab)}${id ? `?record=${encodeURIComponent(id)}` : ""}`,
    );

  const key = `${workspaceId}/${subtabId}`;
  let panel: ReactNode = null;

  switch (key) {
    case "home/overview":
      panel = <DashboardOverview />;
      break;
    case "home/analytics":
      panel = <AnalyticsTab />;
      break;
    case "home/sales-report":
      panel = <ReportsTab view="sales" />;
      break;
    case "sales/leads": {
      const filter = (LEAD_FILTERS.find((f) => f.id === params.get("filter"))
        ?.id ?? "pending") as PaymentFilter;
      panel = (
        <>
          <ViewSwitch
            label="Lead views"
            options={LEAD_FILTERS}
            value={filter}
            onChange={(value) => setParam("filter", value)}
          />
          <LeadsTab paymentFilter={filter} />
        </>
      );
      break;
    }
    case "sales/deals":
      panel = <DealsTab />;
      break;
    case "sales/activities":
      panel = <ActivitiesTab />;
      break;
    case "sales/orders":
      panel = <OrdersTab />;
      break;
    case "billing/invoices":
      panel = <InvoicesTab />;
      break;
    case "billing/quotations":
      panel = (
        <QuotationsTab
          openId={record}
          onOpenHandled={clearRecord}
          onOpenPreInvoice={(id) => openIn("billing", "pre-invoices", id)}
        />
      );
      break;
    case "billing/pre-invoices":
      panel = (
        <PreInvoicesTab
          openId={record}
          onOpenHandled={clearRecord}
          onOpenQuotation={(id) => openIn("billing", "quotations", id)}
        />
      );
      break;
    case "billing/gst":
      panel = <ReportsTab view="gst" />;
      break;
    case "customers/customers": {
      const source = (CUSTOMER_SOURCES.find(
        (s) => s.id === params.get("source"),
      )?.id ?? "online") as CustomerSourceTab;
      panel = (
        <>
          <ViewSwitch
            label="Customer sources"
            options={CUSTOMER_SOURCES}
            value={source}
            onChange={(value) => setParam("source", value)}
          />
          <CustomersTab activeSource={source} />
        </>
      );
      break;
    }
    case "customers/whatsapp":
      panel = <WhatsAppTab />;
      break;
    case "customers/broadcasts":
      panel = <NotificationsTab />;
      break;
    case "customers/service-reminders":
      panel = <ServiceRemindersTab />;
      break;
    case "social/posts":
      panel = <SocialPostsTab />;
      break;
    case "social/studio":
      panel = <ImageStudioTab />;
      break;
    case "social/settings":
    case "content/automation-settings":
      panel = <ContentAutomationTab view="settings" />;
      break;
    case "content/blogs":
      panel = <ProductsTab viewMode="blogs" />;
      break;
    case "content/slots":
      panel = <ContentSlotBoard />;
      break;
    case "content/assistant":
      panel = <AIAssistantTab view="chat" />;
      break;
    case "seo/seo":
      panel = <SeoTab />;
      break;
    case "seo/page-seo":
      panel = <CommerceAdminTab view="seo" />;
      break;
    case "seo/keywords":
      panel = <AIAssistantTab view="seo" />;
      break;
    case "seo/autopilot":
      panel = <AIAssistantTab view="autopilot" />;
      break;
    case "seo/interlinking":
      panel = <AIAssistantTab view="links" />;
      break;
    case "seo/site-data":
      panel = <AIAssistantTab view="data" />;
      break;
    case "catalog/products":
      panel = <ProductsTab viewMode="products" />;
      break;
    case "catalog/categories":
      panel = <ProductsTab viewMode="categories" />;
      break;
    case "catalog/subcategories":
      panel = <ProductsTab viewMode="subcategories" />;
      break;
    case "catalog/stock":
      panel = <StockTab />;
      break;
    case "admin/overview":
      panel = <AdminIndex />;
      break;
    case "admin/coupons":
    case "admin/payments":
    case "admin/referrals":
    case "admin/staff":
    case "admin/roles":
    case "admin/audit":
      panel = (
        <CommerceAdminTab
          view={
            subtabId as
              | "coupons"
              | "payments"
              | "referrals"
              | "staff"
              | "roles"
              | "audit"
          }
        />
      );
      break;
    case "admin/jobs":
      panel = <JobsTab />;
      break;
    case "admin/environment":
      panel = <SettingsTab view="environment" />;
      break;
  }

  return <div className="nui-panel">{panel}</div>;
}
