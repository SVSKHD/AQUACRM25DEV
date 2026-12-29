import AnalyticsScreen from "./home/AnalyticsScreen";
import SalesReportScreen from "./home/SalesReportScreen";
import GstScreen from "./billing/GstScreen";
import { useCallback, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { type PaymentFilter } from "../components/tabs/LeadDialogs";
import LeadsScreen from "./sales/LeadsScreen";
import DealsScreen from "./sales/DealsScreen";
import ActivitiesScreen from "./sales/ActivitiesScreen";
import ProductsScreen from "./catalog/ProductsScreen";
import TaxonomyScreen from "./catalog/TaxonomyScreen";
import StockScreen from "./catalog/StockScreen";
import ArModelsScreen from "./catalog/ArModelsScreen";
import OrdersScreen from "./sales/OrdersScreen";
import { type CustomerSourceTab } from "../components/tabs/CustomerDialogs";
import CustomersScreen from "./customers/CustomersScreen";
import WhatsAppScreen from "./customers/WhatsAppScreen";
import BroadcastsScreen from "./customers/BroadcastsScreen";
import ServiceRemindersScreen from "./customers/ServiceRemindersScreen";
import SocialPostsScreen from "./social/SocialPostsScreen";
import PublishingHistoryScreen from "./social/PublishingHistoryScreen";
import ImageStudioScreen from "./social/ImageStudioScreen";
import JobsScreen from "./admin/JobsScreen";
import EnvironmentScreen from "./admin/EnvironmentScreen";
import CommerceAdminScreen, {
  type AdminCommerceView,
} from "./admin/CommerceAdminScreen";
import BlogsScreen from "./content/BlogsScreen";
import SlotBoardScreen from "./content/SlotBoardScreen";
import ContentCalendarScreen from "./content/ContentCalendarScreen";
import AutomationSettingsScreen from "./content/AutomationSettingsScreen";
import SiteToolsScreen from "./seo/SiteToolsScreen";
import SeoControlScreen from "./seo/SeoControlScreen";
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
      panel = <AnalyticsScreen />;
      break;
    case "home/sales-report":
      panel = <SalesReportScreen />;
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
      panel = <GstScreen />;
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
      panel = <SocialPostsScreen />;
      break;
    case "social/history":
      panel = <PublishingHistoryScreen />;
      break;
    case "social/studio":
      panel = <ImageStudioScreen />;
      break;
    case "social/settings":
      panel = <AutomationSettingsScreen focus="social" />;
      break;
    case "content/automation-settings":
      panel = <AutomationSettingsScreen />;
      break;
    case "content/blogs":
      panel = <BlogsScreen />;
      break;
    case "content/slots":
      panel = <SlotBoardScreen />;
      break;
    case "content/calendar":
      panel = <ContentCalendarScreen />;
      break;
    case "content/assistant":
      panel = <SiteToolsScreen view="chat" />;
      break;
    case "seo/seo":
      panel = <SeoControlScreen />;
      break;
    case "seo/page-seo":
      panel = <CommerceAdminScreen key="seo" view="seo" />;
      break;
    case "seo/keywords":
      panel = <SiteToolsScreen view="seo" />;
      break;
    case "seo/autopilot":
      panel = <SiteToolsScreen view="autopilot" />;
      break;
    case "seo/interlinking":
      panel = <SiteToolsScreen view="links" />;
      break;
    case "seo/site-data":
      panel = <SiteToolsScreen view="data" />;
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
    case "catalog/ar-models":
      panel = <ArModelsScreen />;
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
        <CommerceAdminScreen
          key={subtabId}
          view={subtabId as AdminCommerceView}
        />
      );
      break;
    case "admin/jobs":
      panel = <JobsScreen />;
      break;
    case "admin/environment":
      panel = <EnvironmentScreen />;
      break;
  }

  return <div className="nui-panel">{panel}</div>;
}
