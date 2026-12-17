import { useEffect, useState } from "react";
import {
  leadsService,
  customersService,
  dealsService,
  activitiesService,
} from "../../services/apiService";
import { stageOptions } from "./useDealsScreen";
import { extractArrayPayload } from "../../utils/apiPayload";

export interface Stats {
  totalLeads: number;
  totalCustomers: number;
  totalDeals: number;
  totalRevenue: number;
  wonDeals: number;
  lostDeals: number;
  pendingActivities: number;
  completedActivities: number;
}

export interface StageCount {
  value: string;
  label: string;
  count: number;
  amount: number;
}

/**
 * Sales report figures: leads, customers, deals and activities, loaded
 * with the same four calls and sums as before. Moved unchanged from
 * ReportsTab's SalesAnalytics; `stages` and `openPipeline` (deal count and
 * amount per stage, open deal amounts) are new and come from the same deals.
 */
export function useSalesStats() {
  const [stats, setStats] = useState<Stats>({
    totalLeads: 0,
    totalCustomers: 0,
    totalDeals: 0,
    totalRevenue: 0,
    wonDeals: 0,
    lostDeals: 0,
    pendingActivities: 0,
    completedActivities: 0,
  });
  const [stages, setStages] = useState<StageCount[]>([]);
  const [openPipeline, setOpenPipeline] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    const [leadsRes, customersRes, dealsRes, activitiesRes] = await Promise.all(
      [
        leadsService.getAll(),
        customersService.getAll(),
        dealsService.getAll(),
        activitiesService.getAll(),
      ],
    );

    // The API wraps lists ({ success, data: [...] }); read them the way the
    // Leads, Deals and Activities screens do.
    const leads = extractArrayPayload<any>(leadsRes?.data);
    const customers = extractArrayPayload<any>(customersRes?.data);
    const deals = extractArrayPayload<any>(dealsRes?.data);
    const activities = extractArrayPayload<any>(activitiesRes?.data);

    const totalRevenue =
      deals.reduce((sum, deal) => {
        if (deal.stage === "closed_won") {
          return sum + parseFloat(deal.amount || 0);
        }
        return sum;
      }, 0) || 0;

    const wonDeals = deals.filter((d) => d.stage === "closed_won").length || 0;
    const lostDeals =
      deals.filter((d) => d.stage === "closed_lost").length || 0;
    const pendingActivities =
      activities.filter((a) => a.status === "pending").length || 0;
    const completedActivities =
      activities.filter((a) => a.status === "completed").length || 0;

    setStats({
      totalLeads: leads.length || 0,
      totalCustomers: customers.length || 0,
      totalDeals: deals.length || 0,
      totalRevenue,
      wonDeals,
      lostDeals,
      pendingActivities,
      completedActivities,
    });

    const amountOf = (deal: { amount?: unknown }) =>
      parseFloat(String(deal.amount || 0)) || 0;
    setStages(
      stageOptions.map((stage) => {
        const inStage = deals.filter((d) => d.stage === stage.value);
        return {
          ...stage,
          count: inStage.length,
          amount: inStage.reduce((sum, d) => sum + amountOf(d), 0),
        };
      }),
    );
    setOpenPipeline(
      deals
        .filter((d) => !["closed_won", "closed_lost"].includes(d.stage))
        .reduce((sum, d) => sum + amountOf(d), 0),
    );

    setLoading(false);
  };

  const conversionRate =
    stats.totalDeals > 0
      ? ((stats.wonDeals / stats.totalDeals) * 100).toFixed(1)
      : 0;

  const avgDealValue =
    stats.wonDeals > 0 ? (stats.totalRevenue / stats.wonDeals).toFixed(0) : 0;

  const taskCompletion =
    stats.pendingActivities + stats.completedActivities > 0
      ? (
          (stats.completedActivities /
            (stats.pendingActivities + stats.completedActivities)) *
          100
        ).toFixed(0)
      : 0;

  return {
    stats,
    stages,
    openPipeline,
    loading,
    fetchStats,
    conversionRate,
    avgDealValue,
    taskCompletion,
  };
}
