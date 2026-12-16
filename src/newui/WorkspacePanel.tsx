import { useCallback, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AnalyticsTab from "../components/tabs/AnalyticsTab";
import ReportsTab from "../components/tabs/ReportsTab";
import { type PaymentFilter } from "../components/tabs/LeadsTab";
import LeadsScreen from "./sales/LeadsScreen";
import DealsScreen from "./sales/DealsScreen";
import ActivitiesScreen from "./sales/ActivitiesScreen";
import ProductsScreen from "./catalog/ProductsScreen";
import TaxonomyScreen from "./catalog/TaxonomyScreen";
import StockScreen from "./catalog/StockScreen";
import OrdersScreen from "./sales/OrdersScreen";
import { type CustomerSourceTab } from "../components/tabs/CustomersTab";
import CustomersScreen from "./customers/CustomersScreen";
import WhatsAppScreen from "./customers/WhatsAppScreen";
import BroadcastsScreen from "./customers/BroadcastsScreen";
import ServiceRemindersScreen from "./customers/ServiceRemindersScreen";
import SocialPostsTab from "../components/tabs/SocialPostsTab";
import ImageStudioTab from "../components/tabs/ImageStudioTab";
import ContentSlotBoard from "../components/tabs/ContentSlotBoard";
import ContentAutomationTab from "../components/tabs/ContentAutomationTab";
import AIAssistantTab from "../components/tabs/AIAssistantTab";
import SeoTab from "../components/tabs/SeoTab";
import CommerceAdminTab from "../components/tabs/CommerceAdminTab";
import ProductsTab from "../components/tabs/ProductsTab";
import JobsTab from "../components/tabs/JobsTab";
import SettingsTab from "../components/tabs/SettingsTab";
import AdminIndex from "./AdminIndex";
import HomeOverview from "./home/HomeOverview";
import InvoicesScreen from "./billing/InvoicesScreen";
import QuotationsScreen from "./billing/QuotationsScreen";
import PreInvoicesScreen from "./billing/PreInvoicesScreen";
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
      panel = <HomeOverview />;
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
        <LeadsScreen
          paymentFilter={filter}
          onPaymentFilterChange={(value) => setParam("filter", value)}
        />
      );
      break;
    }
    case "sales/deals":
      panel = <DealsScreen />;
      break;
    case "sales/activities":
      panel = <ActivitiesScreen />;
      break;
    case "sales/orders":
      panel = <OrdersScreen />;
      break;
    case "billing/invoices":
      panel = <InvoicesScreen />;
      break;
    case "billing/quotations":
      panel = (
        <QuotationsScreen
          openId={record}
          onOpenHandled={clearRecord}
          onOpenPreInvoice={(id) => openIn("billing", "pre-invoices", id)}
        />
      );
      break;
    case "billing/pre-invoices":
      panel = (
        <PreInvoicesScreen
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
        <CustomersScreen
          source={source}
          onSourceChange={(value) => setParam("source", value)}
        />
      );
      break;
    }
    case "customers/whatsapp":
      panel = <WhatsAppScreen />;
      break;
    case "customers/broadcasts":
      panel = <BroadcastsScreen />;
      break;
    case "customers/service-reminders":
      panel = <ServiceRemindersScreen />;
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
      panel = <ProductsScreen />;
      break;
    case "catalog/categories":
      panel = <TaxonomyScreen kind="categories" />;
      break;
    case "catalog/subcategories":
      panel = <TaxonomyScreen kind="subcategories" />;
      break;
    case "catalog/stock":
      panel = <StockScreen />;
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
