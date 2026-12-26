interface Invoice {
  id: string;
  invoice_no: string;
  date: string;
  customer_name: string;
  /** India: ten digits. Other countries: "+<code><number>". */
  customer_phone: number | string;
  customer_phone_country?: string;
  customer_email: string;
  customer_address: string;
  gst: boolean;
  po: boolean;
  quotation: boolean;
  gst_name: string | null;
  gst_no: string | null;
  gst_phone: string | null;
  gst_email: string | null;
  gst_address: string | null;
  products: Product[];
  delivered_by: string | null;
  delivery_date: string | null;
  paid_status: string;
  payment_type: string;
  aquakart_online_user: boolean;
  aquakart_invoice: boolean;
  total_amount: number;
  created_at: string;
  invoice_login_linked: boolean;
  invoice_open_count: number;
  invoice_last_opened_at: string | null;
  migrated: boolean;
  migration_reviewed: boolean;
  migration_reviewed_at: string | null;
}

type InvoiceTypeFilter = "all" | "gst" | "no-gst" | "po";

interface Product {
  productName: string;
  productQuantity: number;
  productPrice: number;
  productSerialNo?: string;
  productId?: string;
  productSlug?: string;
  productLink?: string;
}

interface DbProduct {
  id: string;
  name: string;
  price: number;
  dpPrice?: number;
  sku: string | null;
  slug?: string | null;
  link?: string | null;
}

export { type Invoice, type InvoiceTypeFilter, type Product, type DbProduct };
