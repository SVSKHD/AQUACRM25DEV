import { LiquidBadge } from "../../../ui/liquid";
import { blogStatus, type CrmBlog } from "../../../../utils/blogList";

export type BlogCardLayout = "grid" | "list";

export function BlogStatusBadge({ blog }: { blog: CrmBlog }) {
  const draft = blogStatus(blog) === "draft";
  return (
    <LiquidBadge
      className={
        draft
          ? "border-amber-400/40 bg-amber-400/15 text-amber-700 dark:text-amber-200"
          : "border-emerald-400/40 bg-emerald-400/15 text-emerald-700 dark:text-emerald-200"
      }
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${draft ? "bg-amber-400" : "bg-emerald-400"}`}
      />
      {draft ? "Draft" : "Published"}
    </LiquidBadge>
  );
}
