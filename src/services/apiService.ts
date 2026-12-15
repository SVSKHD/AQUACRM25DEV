import { api, ecomApi } from "./api";
import { saveCategoryWithPhotos } from "./categoryPhotos";
import {
  mockLeads,
  mockCustomers,
  mockDeals,
  mockActivities,
  mockProducts,
  mockCategories,
  mockSubcategories,
  mockInvoices,
  mockOrders,
  mockNotifications,
  mockUser,
} from "./mockData";

const USE_MOCK_DATA = false;
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${localStorage.getItem("auth_token") || ""}`,
};

export const authService = {
  async login(email: string, password: string) {
    let real_time: any = {};
    if (USE_MOCK_DATA) {
      await delay(500);
      if (email && password) {
        localStorage.setItem("auth_token", "mock-token-123");
        localStorage.setItem("user", JSON.stringify(mockUser));
        return {
          data: { user: mockUser, token: "mock-token-123" },
          error: undefined,
        };
      }
      return { error: "Invalid credentials", data: undefined };
    } else if (!USE_MOCK_DATA) {
      if (email && password) {
        real_time = await api.post("/user/login", { email, password });
        console.log("real_time", real_time);

        if (real_time.error) {
          return real_time;
        }

        if (real_time.data) {
          localStorage.setItem("auth_token", real_time.data.token);
          localStorage.setItem("user", JSON.stringify(real_time.data.user));
        }
        return real_time;
      }
    }
    // return api.post('/user/login', { email, password });
  },

  async register(email: string, password: string, name: string) {
    if (USE_MOCK_DATA) {
      await delay(500);
      const newUser = { ...mockUser, email, name };
      localStorage.setItem("auth_token", "mock-token-123");
      localStorage.setItem("user", JSON.stringify(newUser));
      return {
        data: { user: newUser, token: "mock-token-123" },
        error: undefined,
      };
    }
    return api.post("/auth/register", { email, password, name });
  },

  async logout() {
    if (USE_MOCK_DATA) {
      await delay(300);
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user");
      return { data: { success: true }, error: undefined };
    } else if (!USE_MOCK_DATA) {
      const check_data = localStorage.getItem("auth_token");
      if (check_data) {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("user");
        return { data: { success: true } };
      }
    }
  },

  getCurrentUser() {
    const token = localStorage.getItem("auth_token");
    const userStr = localStorage.getItem("user");
    if (!token || !userStr) return null;

    try {
      return JSON.parse(userStr);
    } catch {
      localStorage.removeItem("user");
      return null;
    }
  },
};

export type LeadListParams = {
  status?: string;
  source?: string;
  payment_status?: string;
  assigned_to?: string;
  score_band?: string;
  min_score?: number;
  max_score?: number;
  product_interest?: string;
  water_source?: string;
  pincode?: string;
  locality?: string;
  follow_up?: "overdue" | "upcoming" | "today" | "none";
  reminder_due?: boolean;
  search?: string;
  sort?: "score" | "follow_up";
};

export const leadsService = {
  async getAll(params: LeadListParams = {}) {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: mockLeads, error: undefined };
    }
    return api.get(`/leads${buildQuery(params)}`);
  },

  async getById(id: string) {
    return api.get(`/leads/${id}`);
  },

  async getPipelineSummary() {
    return api.get("/leads/pipeline-summary");
  },

  async create(data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const newLead = {
        ...data,
        id: Date.now().toString(),
        created_at: new Date().toISOString(),
      };
      mockLeads.unshift(newLead);
      return { data: newLead, error: undefined };
    }
    return api.post("/leads", data);
  },

  async update(id: string, data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockLeads.findIndex((l) => l.id === id);
      if (index !== -1) {
        mockLeads[index] = { ...mockLeads[index], ...data };
        return { data: mockLeads[index] };
      }
      return { error: "Lead not found" };
    }
    return api.put(`/leads/${id}`, data);
  },

  async updateStatus(
    id: string,
    status: string,
    lost_reason?: { category: string; details?: string; competitor?: string },
    stage_note?: string,
  ) {
    return api.patch(`/leads/${id}/status`, {
      status,
      ...(lost_reason ? { lost_reason } : {}),
      ...(stage_note ? { stage_note } : {}),
    });
  },

  async scheduleFollowUp(
    id: string,
    data: { scheduled_for: string; note?: string; reminder_at?: string | null },
  ) {
    return api.post(`/leads/${id}/follow-ups`, data);
  },

  async updateFollowUp(
    id: string,
    followUpId: string,
    data: {
      scheduled_for?: string;
      note?: string;
      status?: "scheduled" | "completed" | "cancelled" | "missed";
      reminder_at?: string | null;
      reminder_status?: "pending" | "sent" | "skipped";
    },
  ) {
    return api.patch(`/leads/${id}/follow-ups/${followUpId}`, data);
  },

  async recalculateScore(id: string) {
    return api.post(`/leads/${id}/recalculate-score`);
  },

  async delete(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockLeads.findIndex((l) => l.id === id);
      if (index !== -1) {
        mockLeads.splice(index, 1);
        return { data: { success: true } };
      }
      return { error: "Lead not found" };
    }
    return api.delete(`/leads/${id}`);
  },
};

type CustomerListParams = {
  search?: string;
  email?: string;
  phone?: string;
  role?: string;
  isEmailVerfied?: boolean;
  page?: number;
  limit?: number;
};

const buildQuery = (params: Record<string, any>): string => {
  const entries = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== null && v !== "",
  );
  if (!entries.length) return "";
  return (
    "?" +
    entries
      .map(
        ([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`,
      )
      .join("&")
  );
};

export const customersService = {
  async getAll(params: CustomerListParams = {}) {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: mockCustomers, error: undefined };
    }
    return api.get(`/customers${buildQuery(params)}`);
  },

  async getById(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const c = mockCustomers.find((x) => x.id === id);
      return c
        ? { data: c, error: undefined }
        : { error: "Customer not found", data: undefined };
    }
    return api.get(`/customers/${id}`);
  },

  async create(data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const newCustomer = {
        ...data,
        id: Date.now().toString(),
        created_at: new Date().toISOString(),
      };
      mockCustomers.unshift(newCustomer);
      return { data: newCustomer };
    }
    return api.post("/customers", data);
  },

  async update(id: string, data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockCustomers.findIndex((c) => c.id === id);
      if (index !== -1) {
        mockCustomers[index] = { ...mockCustomers[index], ...data };
        return { data: mockCustomers[index] };
      }
      return { error: "Customer not found" };
    }
    return api.put(`/customers/${id}`, data);
  },

  async delete(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockCustomers.findIndex((c) => c.id === id);
      if (index !== -1) {
        mockCustomers.splice(index, 1);
        return { data: { success: true } };
      }
      return { error: "Customer not found" };
    }
    return api.delete(`/customers/${id}`);
  },

  async getOrders(
    id: string,
    params: {
      orderStatus?: string;
      paymentStatus?: string;
      page?: number;
      limit?: number;
    } = {},
  ) {
    return api.get(`/customers/${id}/orders${buildQuery(params)}`);
  },

  async getOrder(id: string, orderId: string) {
    return api.get(`/customers/${id}/orders/${orderId}`);
  },

  async updateOrder(id: string, orderId: string, data: any) {
    return api.put(`/customers/${id}/orders/${orderId}`, data);
  },

  async deleteOrder(id: string, orderId: string) {
    return api.delete(`/customers/${id}/orders/${orderId}`);
  },

  async getReviews(id: string) {
    return api.get(`/customers/${id}/reviews`);
  },

  async updateReview(
    id: string,
    productId: string,
    reviewId: string,
    data: { rating?: number; comment?: string },
  ) {
    return api.put(`/customers/${id}/reviews/${productId}/${reviewId}`, data);
  },

  async deleteReview(id: string, productId: string, reviewId: string) {
    return api.delete(`/customers/${id}/reviews/${productId}/${reviewId}`);
  },

  // Deprecated — kept temporarily for callers still using the offline list.
  async getOfflineCustomers() {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: [] };
    }
    return api.get("/customers/offline");
  },
};

export type DealListParams = {
  stage?: string;
  lead_id?: string;
  customer_id?: string;
  assigned_to?: string;
  search?: string;
};

export const dealsService = {
  async getAll(params: DealListParams = {}) {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: mockDeals, error: undefined };
    }
    return api.get(`/deals${buildQuery(params)}`);
  },

  async getById(id: string) {
    return api.get(`/deals/${id}`);
  },

  async create(data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const newDeal = {
        ...data,
        id: Date.now().toString(),
        created_at: new Date().toISOString(),
      };
      mockDeals.unshift(newDeal);
      return { data: newDeal };
    }
    return api.post("/deals", data);
  },

  async update(id: string, data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockDeals.findIndex((d) => d.id === id);
      if (index !== -1) {
        mockDeals[index] = { ...mockDeals[index], ...data };
        return { data: mockDeals[index] };
      }
      return { error: "Deal not found" };
    }
    return api.put(`/deals/${id}`, data);
  },

  async delete(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockDeals.findIndex((d) => d.id === id);
      if (index !== -1) {
        mockDeals.splice(index, 1);
        return { data: { success: true } };
      }
      return { error: "Deal not found" };
    }
    return api.delete(`/deals/${id}`);
  },
};

export type ActivityListParams = {
  status?: string;
  type?: string;
  related_to?: string;
  related_id?: string;
  assigned_to?: string;
};

export const activitiesService = {
  async getAll(params: ActivityListParams = {}) {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: mockActivities, error: undefined };
    }
    return api.get(`/activities${buildQuery(params)}`);
  },

  async getById(id: string) {
    return api.get(`/activities/${id}`);
  },

  async create(data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const newActivity = {
        ...data,
        id: Date.now().toString(),
        created_at: new Date().toISOString(),
      };
      mockActivities.unshift(newActivity);
      return { data: newActivity };
    }
    return api.post("/activities", data);
  },

  async update(id: string, data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockActivities.findIndex((a) => a.id === id);
      if (index !== -1) {
        mockActivities[index] = { ...mockActivities[index], ...data };
        return { data: mockActivities[index] };
      }
      return { error: "Activity not found" };
    }
    return api.put(`/activities/${id}`, data);
  },

  async delete(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockActivities.findIndex((a) => a.id === id);
      if (index !== -1) {
        mockActivities.splice(index, 1);
        return { data: { success: true } };
      }
      return { error: "Activity not found" };
    }
    return api.delete(`/activities/${id}`);
  },
};

export type WhatsAppConversationListParams = {
  page?: number;
  limit?: number;
  status?: "open" | "closed" | "archived";
  unread?: boolean;
  assigned_to?: string;
  lead_id?: string;
  search?: string;
};

export const whatsappCrmService = {
  async getConversations(params: WhatsAppConversationListParams = {}) {
    return api.get(`/whatsapp/conversations${buildQuery(params)}`);
  },
  async getConversation(id: string) {
    return api.get(`/whatsapp/conversations/${id}`);
  },
  async getMessages(
    id: string,
    params: { page?: number; limit?: number } = {},
  ) {
    return api.get(
      `/whatsapp/conversations/${id}/messages${buildQuery(params)}`,
    );
  },
  async updateConversation(
    id: string,
    data: {
      status?: "open" | "closed" | "archived";
      assigned_to?: string | null;
      tags?: string[];
      mark_read?: boolean;
    },
  ) {
    return api.patch(`/whatsapp/conversations/${id}`, data);
  },
  async sendTemplate(
    id: string,
    data: {
      messageId: string;
      variables?: string[];
      mediaUrl?: string;
      documentFilename?: string;
      previewText?: string;
      udf?: string[];
    },
  ) {
    return api.post(`/whatsapp/conversations/${id}/send-template`, data);
  },
};

export const productsService = {
  async getAll() {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: mockProducts, error: undefined };
    }
    return ecomApi.get<any>("all-products?query=crm");
  },

  /** onProgress: share of the request (photos included) sent, 0-1. */
  async create(data: any, onProgress?: (fraction: number) => void) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const newProduct = {
        ...data,
        id: Date.now().toString(),
        created_at: new Date().toISOString(),
      };
      mockProducts.unshift(newProduct);
      return { data: newProduct };
    }
    return ecomApi.sendWithProgress("POST", "product-add", data, onProgress);
  },

  async update(id: string, data: any, onProgress?: (fraction: number) => void) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockProducts.findIndex((p) => p.id === id);
      if (index !== -1) {
        mockProducts[index] = { ...mockProducts[index], ...data };
        return { data: mockProducts[index] };
      }
      return { error: "Product not found" };
    }
    return ecomApi.sendWithProgress(
      "PUT",
      `product-update/${id}`,
      data,
      onProgress,
    );
  },

  async delete(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockProducts.findIndex((p) => p.id === id);
      if (index !== -1) {
        mockProducts.splice(index, 1);
        return { data: { success: true } };
      }
      return { error: "Product not found" };
    }
    return ecomApi.delete(`product/${id}`);
  },
};

export const categoriesService = {
  async getAll() {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: mockCategories, error: undefined };
    }
    return ecomApi.get<any>("allcategories");
  },

  async create(data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const newCategory = { ...data, id: Date.now().toString() };
      mockCategories.unshift(newCategory);
      return { data: newCategory };
    }
    // Photos go as multipart files, not base64 JSON (see categoryPhotos.ts).
    return saveCategoryWithPhotos(undefined, data);
  },

  async update(id: string, data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockCategories.findIndex((c) => c.id === id);
      if (index !== -1) {
        mockCategories[index] = { ...mockCategories[index], ...data };
        return { data: mockCategories[index] };
      }
      return { error: "Category not found" };
    }
    return saveCategoryWithPhotos(id, data);
  },

  async delete(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockCategories.findIndex((c) => c.id === id);
      if (index !== -1) {
        mockCategories.splice(index, 1);
        return { data: { success: true } };
      }
      return { error: "Category not found" };
    }
    return ecomApi.delete(`category-delete/${id}`);
  },
};

export const subcategoriesService = {
  async getAll() {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: mockSubcategories, error: undefined };
    }
    return ecomApi.get<any>("all-subcategories");
  },

  async create(data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const newSubcategory = { ...data, id: Date.now().toString() };
      mockSubcategories.unshift(newSubcategory);
      return { data: newSubcategory };
    }
    return ecomApi.post("subcategory-add", data);
  },

  async update(id: string, data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockSubcategories.findIndex((s) => s.id === id);
      if (index !== -1) {
        mockSubcategories[index] = { ...mockSubcategories[index], ...data };
        return { data: mockSubcategories[index] };
      }
      return { error: "Subcategory not found" };
    }
    return ecomApi.put(`subcategory-update/${id}`, data);
  },

  async delete(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockSubcategories.findIndex((s) => s.id === id);
      if (index !== -1) {
        mockSubcategories.splice(index, 1);
        return { data: { success: true } };
      }
      return { error: "Subcategory not found" };
    }
    return ecomApi.delete(`subcategory-delete/${id}`);
  },
};

export const invoicesService = {
  async getAll(
    params: {
      migrated?: boolean;
      migrationReviewed?: boolean;
      gst?: boolean;
      po?: boolean;
      search?: string;
    } = {},
  ) {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: mockInvoices, error: undefined };
    }
    return await api.get(`/admin/all-invoices${buildQuery(params)}`);
  },

  async create(data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const newInvoice = {
        ...data,
        id: Date.now().toString(),
        invoice_number: `INV-2025-${String(mockInvoices.length + 1).padStart(3, "0")}`,
        created_at: new Date().toISOString(),
      };

      mockInvoices.unshift(newInvoice);
      return { data: newInvoice, error: undefined };
    }
    return api.post("/create/invoice", data);
  },

  async update(id: string, data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockInvoices.findIndex((i) => i.id === id);
      if (index !== -1) {
        mockInvoices[index] = { ...mockInvoices[index], ...data };
        return { data: mockInvoices[index], error: undefined };
      }
      return { error: "Invoice not found", data: undefined };
    }
    return api.put(`/update/invoice/${id}`, data);
  },

  async fetchById(id: string) {
    const invoice = await api.get(`/invoice/id/${encodeURIComponent(id)}`);
    return invoice;
  },

  async verifyServicePin(pin: string) {
    return api.post<{
      success: boolean;
      token: string;
      expiresInSeconds: number;
    }>("/service/verify", { pin });
  },

  async findServiceInvoice(searchTerm: string, serviceToken: string) {
    const response = await api.get<{
      success: boolean;
      invoice: any;
    }>(`/service/invoice?q=${encodeURIComponent(searchTerm)}`, {
      headers: { Authorization: `Bearer ${serviceToken}` },
    });

    return {
      data: response.data?.invoice,
      error: response.error,
    };
  },

  async fetchServiceInvoice(id: string, serviceToken: string) {
    const response = await api.get<{
      success: boolean;
      invoice: any;
    }>(`/service/invoice/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${serviceToken}` },
    });

    return {
      data: response.data?.invoice,
      error: response.error,
    };
  },
  async fetchAdminView(id: string) {
    return api.get(`/admin/invoices/${encodeURIComponent(id)}/view`);
  },
  async fetchCustomerView(id: string) {
    return api.get<{
      success: boolean;
      invoiceId: string;
      invoiceNo: string;
      url: string;
      adminUrl: string;
    }>(`/admin/invoices/${encodeURIComponent(id)}/customer-view`);
  },
  async sendWhatsApp(id: string, pdfUrl?: string) {
    return api.post<{
      success: boolean;
      message: string;
      delivery?: { success: boolean; provider: "fast2sms" };
    }>(`/notify/invoice/${encodeURIComponent(id)}`, pdfUrl ? { pdfUrl } : {});
  },
  async sendEmail(id: string) {
    return api.post<{
      success: boolean;
      message: string;
      maskedRecipientEmail?: string;
    }>(`/notify/invoice/${encodeURIComponent(id)}/email`);
  },
  async previewHistoricalBackfill() {
    return api.get<{
      success: boolean;
      dryRun: true;
      eligibleCount: number;
      processedCount: number;
      maxBatchSize: number;
      sample: Array<{
        invoiceId: string;
        invoiceNo: string;
        date: string;
        customerName: string;
        phone: string;
        hasEmail: boolean;
      }>;
    }>("/admin/invoices/backfill/preview");
  },
  async runHistoricalBackfill(batchSize: number) {
    return api.post<{
      success: boolean;
      batchSize: number;
      remainingCount: number;
      hasMore: boolean;
      summary: {
        sent: number;
        skipped: number;
        failed: number;
        enriched: number;
        customersLinked: number;
      };
      results: Array<{
        invoiceId: string;
        invoiceNo: string;
        status: "sent" | "skipped" | "failed";
        reason?: string;
        stage?: string;
        errorCode?: string;
        enriched?: boolean;
        customerLinked?: boolean;
      }>;
    }>("/admin/invoices/backfill/run", {
      confirmation: "SEND_HISTORICAL_INVOICES",
      batchSize,
    });
  },
  async fetchByPhone(number: number) {
    const invoice = await api.get(`/admin/invoice?phone=${number}`);
    return invoice;
  },

  async delete(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockInvoices.findIndex((i) => i.id === id);
      if (index !== -1) {
        mockInvoices.splice(index, 1);
        return { data: { success: true }, error: undefined };
      }
      return { error: "Invoice not found", data: undefined };
    }
    return api.delete(`/delete/invoice/${id}`);
  },

  async upsert(data: any) {
    return api.post("/create/invoice", data);
  },
};

export const ordersService = {
  async getAll() {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: mockOrders, error: undefined };
    }
    return ecomApi.get<any>("admin/orders", { headers });
  },

  async create(data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const newOrder = {
        ...data,
        id: Date.now().toString(),
        order_number: `ORD-2025-${String(mockOrders.length + 1).padStart(3, "0")}`,
        created_at: new Date().toISOString(),
      };
      mockOrders.unshift(newOrder);
      return { data: newOrder };
    }

    return ecomApi.post("admin/orders", data);
  },

  async update(id: string, data: unknown) {
    return ecomApi.put(`admin/order/${id}`, data);
  },

  async delete(id: string) {
    return ecomApi.delete(`admin/order/${id}`);
  },

  async getByUser(userId: string) {
    return ecomApi.get<any>(`admin/orders?userId=${userId}`);
  },

  async getByPhone(phone: string) {
    return ecomApi.get<any>(`admin/orders?phone=${phone}`);
  },
};

export const notificationsService = {
  async getAll() {
    if (USE_MOCK_DATA) {
      await delay(300);
      return { data: mockNotifications, error: undefined };
    }
    return api.get("/notifications");
  },

  async markAsRead(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockNotifications.findIndex((n) => n.id === id);
      if (index !== -1) {
        mockNotifications[index].is_read = true;
        return { data: mockNotifications[index] };
      }
      return { error: "Notification not found" };
    }
    return api.put(`/notifications/${id}/read`, {});
  },

  async markAllAsRead() {
    if (USE_MOCK_DATA) {
      await delay(300);
      mockNotifications.forEach((n) => (n.is_read = true));
      return { data: { success: true } };
    }
    return api.put("/notifications/read-all", {});
  },

  async create(data: any) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const newNotification = {
        ...data,
        id: Date.now().toString(),
        created_at: new Date().toISOString(),
      };
      mockNotifications.unshift(newNotification);
      return { data: newNotification, error: undefined };
    }
    return api.post("/notifications", data);
  },

  async delete(id: string) {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockNotifications.findIndex((n) => n.id === id);
      if (index !== -1) {
        mockNotifications.splice(index, 1);
        return { data: { success: true }, error: undefined };
      }
      return { error: "Notification not found", data: undefined };
    }
    return api.delete(`/notifications/${id}`);
  },
};

export const stockService = {
  async getAllStock() {
    return api.get("/all-stock");
  },
  async updateStock(id: string, data: any) {
    return api.put(`/update-stock/${id}`, data);
  },
  async deleteStock(id: string) {
    return api.delete(`/delete-stock/${id}`);
  },
  async addStock(data: any) {
    return api.post("/add-stock", data);
  },
  async sendStockStatus(phone: string, message: string) {
    return ecomApi.post("notify/send-whatsapp", { no: phone, message });
  },
};

export const blogService = {
  // Without a status the backend returns published blogs only. "all" and "draft"
  // are staff-only (checkAdmin) and include drafts, e.g. the daily AI drafts.
  async getAllBlogs(status?: "all" | "draft") {
    return ecomApi.get(status ? `all-blogs?status=${status}` : "all-blogs");
  },
  async updateBlog(id: string, data: any) {
    return ecomApi.put(`/update-blog/${id}`, data);
  },
  async deleteBlog(id: string) {
    return ecomApi.delete(`/delete-blog/${id}`);
  },
  async addBlog(data: any) {
    return ecomApi.post("/add-blog", data);
  },
};

export const customers = {};

export const quotationsService = {
  async getAll() {
    if (USE_MOCK_DATA) {
      return { data: [], error: undefined };
    }
    return api.get("/admin/all-quotations");
  },

  async create(data: any) {
    return api.post("/create/quotation", data);
  },

  async update(id: string, data: any) {
    return api.put(`/update/quotation/${id}`, data);
  },

  async delete(id: string) {
    return api.delete(`/delete/quotation/${id}`);
  },
};

export const serviceRemindersService = {
  async getAll(params: Record<string, string | number | undefined> = {}) {
    return ecomApi.get(`service-reminders/admin${buildQuery(params)}`);
  },

  async updateConfirmation(id: string, status: string, notes = "") {
    return ecomApi.patch(`service-reminders/admin/${id}/confirmation`, {
      status,
      notes,
    });
  },

  async resend(id: string) {
    return ecomApi.post(`service-reminders/admin/${id}/resend`);
  },
};
