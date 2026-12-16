import SeoTab from "../../components/tabs/SeoTab";
import "../billing/invoicesScreen.css";

/**
 * SEO → SEO control in the new UI: the classic SEO & Indexing Control
 * Center (same coverage, editor, Claude fill and saves) under the new-UI
 * header.
 */
export default function SeoControlScreen() {
  return <SeoTab layout="newui" />;
}
