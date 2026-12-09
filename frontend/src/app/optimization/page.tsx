"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AggregateLoadChart from "@/components/features/AggregateLoadChart";

type Project = {
  project_id: number;
  project_name: string;
};

type ScheduleRun = {
  schedule_run_id: number;
  project_id: number;
  run_name: string | null;
  status: string;
  started_at?: string | null;
  completed_at?: string | null;
  created_at?: string | null;
  estimated_cost_usd?: number | string | null;
  total_optimized_power_kw?: number | string | null;
  error_message?: string | null;
};

type ForecastData = {
  model_name: string;
  forecast_horizon: number;
  forecasted_demand_kw: number[];
  timestamps?: string[];
  baseline_forecast_kw?: number[];
  mae?: number | string | null;
  rmse?: number | string | null;
  notes?: string | null;
  generated_at?: string | null;
};

type Allocation = {
  allocation_id: number;
  schedule_run_id: number;
  session_id: number;
  slot_index: number;
  allocation_type: "optimized" | "fcfs" | "equal_share";
  slot_start: string | null;
  slot_end: string | null;
  power_kw: number | string;
  allocated_energy_kwh: number | string | null;
};

type AllocationResponse = {
  schedule_run_id: number;
  total_allocations: number;
  optimized_allocations: Allocation[];
  fcfs_allocations: Allocation[];
  equal_share_allocations: Allocation[];
};

type Evaluation = {
  schedule_run_id: number;
  baseline_peak_load_kw: number | string;
  optimized_peak_load_kw: number | string;
  average_waiting_time_hrs: number | string;
  deadline_success_rate_pct: number | string;
  unmet_energy_kwh: number | string;
  metric_sources?: Record<string, string>;
  evaluated_at?: string;
};

type ComparisonResponse = {
  schedule_run_id: number;
  comparison?: Record<string, Record<string, unknown>>;
  optimization_summary?: Record<string, unknown>;
  evaluation_sources?: Record<string, unknown>;
};

type RunStatus = {
  schedule_run_id: number;
  project_id: number;
  status: string;
  started_at?: string | null;
  completed_at?: string | null;
  error_message?: string | null;
};

type RunInputSnapshot = {
  site_configuration_id?: number | null;
  site_power_limit_kw?: number | string | null;
  slot_hours?: number | string | null;
  peak_rate?: number | string | null;
  off_peak_rate?: number | string | null;
  session_count?: number | null;
};

type ScheduleRunDetails = ScheduleRun & {
  input_snapshot?: RunInputSnapshot | null;
  result_summary?: Record<string, unknown> | null;
};

type AllocationTab = "optimized" | "fcfs" | "equal_share";

type SiteConfigurationSummary = {
  site_configuration_id: number;
  site_name: string;
  max_site_power_kw: number | string;
  is_active: boolean;
};

type EVSessionSummary = {
  session_id: number;
  arrival_time?: string;
  departure_time?: string;
};

type ElectricityTariffSummary = {
  tariff_id: number;
  tariff_name: string;
  currency: string;
  is_active: boolean;
  start_time?: string;
  end_time?: string;
};

type AnalysisTab = "forecast" | "comparison" | "allocation";

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#080D0B] px-4 py-3 text-sm text-white outline-none transition focus:border-emerald-500";

const buttonPrimary =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-[#06130D] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50";

const buttonSecondary =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-50";

async function apiRequest<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);

  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
    credentials: "same-origin",
  });

  const data: unknown =
    response.status === 204
      ? null
      : await response.json().catch(() => null);

  if (!response.ok) {
    const record =
      data && typeof data === "object"
        ? (data as Record<string, unknown>)
        : {};
    const detail = record.detail;
    const message =
      typeof detail === "string"
        ? detail
        : detail && typeof detail === "object"
          ? String((detail as Record<string, unknown>).message ?? "The request failed.")
          : `Request failed (${response.status}).`;
    throw new Error(message);
  }

  return data as T;
}

function numberValue(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatNumber(value: unknown, digits = 2): string {
  const parsed = numberValue(value);
  return parsed === null
    ? "—"
    : parsed.toLocaleString(undefined, {
        minimumFractionDigits: 0,
        maximumFractionDigits: digits,
      });
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  // Allocation timestamps are stored as UTC-naive values by the backend.
  // Treat timestamps without an explicit offset as UTC to avoid local-time drift.
  const hasTimezone = value.includes("T") && /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const date = new Date(hasTimezone ? value : `${value}Z`);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

function statusClass(status?: string): string {
  switch ((status ?? "").toLowerCase()) {
    case "completed":
      return "border-emerald-500/25 bg-emerald-500/10 text-emerald-300";
    case "failed":
      return "border-red-500/25 bg-red-500/10 text-red-300";
    case "running":
      return "border-sky-500/25 bg-sky-500/10 text-sky-300";
    default:
      return "border-amber-500/25 bg-amber-500/10 text-amber-300";
  }
}

function ForecastChart({ forecast }: { forecast: ForecastData | null }) {
  const values = forecast?.forecasted_demand_kw ?? [];
  const baselineValues = forecast?.baseline_forecast_kw ?? [];
  const chartValues = [...values, ...baselineValues];

  if (!values.length) {
    return (
      <div className="flex min-h-[250px] items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#0B110E] px-6 text-center text-sm text-slate-500">
        Generate a forecast to view the hourly demand curve.
      </div>
    );
  }

  const width = 760;
  const height = 250;
  const left = 42;
  const right = 18;
  const top = 18;
  const bottom = 34;
  const min = Math.min(0, ...chartValues);
  const max = Math.max(1, ...chartValues);
  const range = max - min || 1;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const makePoints = (series: number[]) => series
    .map((value, index) => {
      const x = left + (series.length === 1 ? chartWidth / 2 : (index / (series.length - 1)) * chartWidth);
      const y = top + ((max - value) / range) * chartHeight;
      return `${x},${y}`;
    })
    .join(" ");
  const points = makePoints(values);
  const baselinePoints = baselineValues.length ? makePoints(baselineValues) : "";

  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0B110E] p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-white">Forecasted charging demand</p>
          <p className="mt-1 text-xs text-slate-500">
            {forecast?.model_name ?? "Forecast"} · {values.length} hourly intervals
          </p>
        </div>
        <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
          kW
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Hourly electricity demand forecast line chart"
        className="h-auto w-full"
      >
        {[0, 1, 2, 3].map((line) => {
          const y = top + (line / 3) * chartHeight;
          const label = max - (line / 3) * range;
          return (
            <g key={line}>
              <line
                x1={left}
                x2={width - right}
                y1={y}
                y2={y}
                stroke="#26332C"
                strokeDasharray="4 5"
              />
              <text x={left - 8} y={y + 4} textAnchor="end" fill="#84918A" fontSize="10">
                {label.toFixed(1)}
              </text>
            </g>
          );
        })}
        {baselinePoints ? (
          <polyline
            points={baselinePoints}
            fill="none"
            stroke="#60A5FA"
            strokeWidth="2.5"
            strokeDasharray="7 5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        <polyline
          points={points}
          fill="none"
          stroke="#34D399"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {values.map((value, index) => {
          const x = left + (values.length === 1 ? chartWidth / 2 : (index / (values.length - 1)) * chartWidth);
          const y = top + ((max - value) / range) * chartHeight;
          return (
            <circle
              key={`${index}-${value}`}
              cx={x}
              cy={y}
              r="2.8"
              fill="#A7F3D0"
            />
          );
        })}
        <text x={left} y={height - 8} fill="#84918A" fontSize="10">Hour 1</text>
        <text x={width / 2} y={height - 8} textAnchor="middle" fill="#84918A" fontSize="10">
          Hour {Math.ceil(values.length / 2)}
        </text>
        <text x={width - right} y={height - 8} textAnchor="end" fill="#84918A" fontSize="10">
          Hour {values.length}
        </text>
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 bg-emerald-400" /> Selected forecast</span>
        {baselineValues.length ? (
          <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 border-t-2 border-dashed border-blue-400" /> Historical baseline</span>
        ) : null}
        <span>Minimum: {formatNumber(Math.min(...values))} kW</span>
        <span>Maximum: {formatNumber(Math.max(...values))} kW</span>
        <span>Average: {formatNumber(values.reduce((sum, value) => sum + value, 0) / values.length)} kW</span>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  unit,
  helper,
}: {
  label: string;
  value: unknown;
  unit: string;
  helper?: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#101714] p-4">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className="mt-3 text-2xl font-bold tracking-tight text-white">
        {formatNumber(value)}
        <span className="ml-1.5 text-xs font-medium text-slate-500">{unit}</span>
      </p>
      {helper ? <p className="mt-2 text-[10px] text-slate-500">{helper}</p> : null}
    </div>
  );
}


function StrategyPeakChart({
  rows,
}: {
  rows: Array<{ key: string; label: string; metrics: Record<string, unknown> }>;
}) {
  const values = rows
    .map((row) => ({ ...row, peak: numberValue(row.metrics.Peak_Load_kW) }))
    .filter((row) => row.peak !== null);
  const maximum = Math.max(1, ...values.map((row) => row.peak ?? 0));
  const barColors: Record<string, string> = {
    Baseline: "bg-slate-500",
    FCFS: "bg-amber-500",
    Equal_Share: "bg-sky-400",
    Optimized: "bg-emerald-500",
  };

  if (!values.length) {
    return (
      <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#0B110E] px-6 text-center text-sm text-slate-500">
        Strategy peak-load comparison is not available for this run.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0B110E] p-4 sm:p-5">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">Peak Load by Strategy</p>
          <p className="mt-1 text-xs text-slate-500">Lower peak demand indicates a flatter aggregate load profile.</p>
        </div>
        <span className="rounded-lg border border-white/10 px-2.5 py-1 text-[10px] font-semibold text-slate-400">kW</span>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-5">
        {values.map((row) => {
          const width = Math.max(5, ((row.peak ?? 0) / maximum) * 100);
          return (
            <div key={row.key} className="min-w-0">
              <div className="flex h-40 items-end justify-center rounded-lg border border-white/[0.04] bg-white/[0.015] px-3 pb-3">
                <div className="flex h-full w-full items-end justify-center">
                  <div
                    className={`w-full max-w-[76px] rounded-t-lg ${barColors[row.key] ?? "bg-emerald-500"} opacity-90 transition-all`}
                    style={{ height: `${width}%` }}
                    title={`${row.label}: ${formatNumber(row.peak)} kW`}
                  />
                </div>
              </div>
              <p className="mt-3 truncate text-center text-xs font-semibold text-slate-300">{row.label}</p>
              <p className="mt-1 text-center font-mono text-sm font-bold text-white">{formatNumber(row.peak)} <span className="text-[10px] font-medium text-slate-500">kW</span></p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function OptimizationPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState("");

  const [runs, setRuns] = useState<ScheduleRun[]>([]);
  const [runsLoading, setRunsLoading] = useState(false);
  const [runRefreshKey, setRunRefreshKey] = useState(0);
  const [selectedRunId, setSelectedRunId] = useState("");

  const [forecast, setForecast] = useState<ForecastData | null>(null);
  const [allocations, setAllocations] = useState<AllocationResponse | null>(null);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null);
  const [runStatus, setRunStatus] = useState<RunStatus | null>(null);
  const [runDetails, setRunDetails] = useState<ScheduleRunDetails | null>(null);
  const [siteConfigurations, setSiteConfigurations] = useState<SiteConfigurationSummary[]>([]);
  const [workspaceSessions, setWorkspaceSessions] = useState<EVSessionSummary[]>([]);
  const [electricityTariffs, setElectricityTariffs] = useState<ElectricityTariffSummary[]>([]);
  const [prerequisitesLoading, setPrerequisitesLoading] = useState(false);
  const [prerequisitesError, setPrerequisitesError] = useState("");
  const [prerequisiteRefreshKey, setPrerequisiteRefreshKey] = useState(0);
  const [analysisTab, setAnalysisTab] = useState<AnalysisTab>("forecast");
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsRefreshKey, setResultsRefreshKey] = useState(0);
  const [resultsWarning, setResultsWarning] = useState("");

  const [forecastModel, setForecastModel] = useState("RandomForest");
  const [forecastHorizon, setForecastHorizon] = useState("24");
  const [runName, setRunName] = useState("Optimization Run");
  const [allocationTab, setAllocationTab] = useState<AllocationTab>("optimized");

  const [forecastBusy, setForecastBusy] = useState(false);
  const [optimizationBusy, setOptimizationBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedRun = useMemo(
    () => runs.find((run) => String(run.schedule_run_id) === selectedRunId),
    [runs, selectedRunId],
  );

  const currentAllocations = useMemo(() => {
    if (!allocations) return [];
    if (allocationTab === "fcfs") return allocations.fcfs_allocations ?? [];
    if (allocationTab === "equal_share") return allocations.equal_share_allocations ?? [];
    return allocations.optimized_allocations ?? [];
  }, [allocations, allocationTab]);

  useEffect(() => {
    let active = true;

    async function loadProjects() {
      try {
        const data = await apiRequest<Project[]>("/api/projects");
        if (!Array.isArray(data)) {
          throw new Error("The backend returned an invalid project list.");
        }
        if (!active) return;
        setProjects(data);
        setProjectsError("");
        setRunsLoading(data.length > 0);
        setPrerequisitesLoading(data.length > 0);
        setPrerequisitesError("");
        setSelectedProjectId((current) => {
          if (data.some((project) => String(project.project_id) === current)) return current;
          return data.length ? String(data[0].project_id) : "";
        });
      } catch (loadError) {
        if (active) {
          setProjectsError(loadError instanceof Error ? loadError.message : "Unable to load projects.");
        }
      } finally {
        if (active) setProjectsLoading(false);
      }
    }

    void loadProjects();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedProjectId) return;

    let active = true;

    apiRequest<{ items?: ScheduleRun[] }>(
      `/api/projects/${selectedProjectId}/algorithm/schedule-runs?skip=0&limit=30`,
    )
      .then((data) => {
        if (!active) return;
        const items = Array.isArray(data.items) ? data.items : [];
        setRuns(items);
        setSelectedRunId((current) => {
          if (current && items.some((run) => String(run.schedule_run_id) === current)) return current;
          return items.length ? String(items[0].schedule_run_id) : "";
        });
      })
      .catch((loadError) => {
        if (active) {
          setRuns([]);
          setProjectsError(loadError instanceof Error ? loadError.message : "Unable to load schedule history.");
        }
      })
      .finally(() => {
        if (active) setRunsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedProjectId, runRefreshKey]);

  useEffect(() => {
    if (!selectedProjectId) return;

    let active = true;

    async function loadPrerequisites() {
      const results = await Promise.allSettled([
        apiRequest<SiteConfigurationSummary[]>(
          `/api/projects/${selectedProjectId}/site-configurations`,
        ),
        apiRequest<EVSessionSummary[]>(
          `/api/projects/${selectedProjectId}/sessions`,
        ),
        apiRequest<ElectricityTariffSummary[]>(
          `/api/projects/${selectedProjectId}/tariffs`,
        ),
      ]);

      if (!active) return;

      const errors: string[] = [];
      if (results[0].status === "fulfilled" && Array.isArray(results[0].value)) {
        setSiteConfigurations(results[0].value);
      } else {
        setSiteConfigurations([]);
        errors.push("site configuration");
      }

      if (results[1].status === "fulfilled" && Array.isArray(results[1].value)) {
        setWorkspaceSessions(results[1].value);
      } else {
        setWorkspaceSessions([]);
        errors.push("EV sessions");
      }

      if (results[2].status === "fulfilled" && Array.isArray(results[2].value)) {
        setElectricityTariffs(results[2].value);
      } else {
        setElectricityTariffs([]);
        errors.push("electricity tariffs");
      }

      setPrerequisitesError(
        errors.length
          ? `Unable to verify ${errors.join(", ")}. Refresh the workspace or check the connection.`
          : "",
      );
      setPrerequisitesLoading(false);
    }

    void loadPrerequisites().catch((loadError) => {
      if (!active) return;
      setPrerequisitesError(
        loadError instanceof Error ? loadError.message : "Unable to verify project prerequisites.",
      );
      setPrerequisitesLoading(false);
    });

    return () => {
      active = false;
    };
  }, [selectedProjectId, prerequisiteRefreshKey]);

  useEffect(() => {
    if (!selectedProjectId || !selectedRunId) return;

    let active = true;
    const base = `/api/projects/${selectedProjectId}/algorithm/schedule-runs/${selectedRunId}`;

    async function loadResults() {
      // Defer state updates until after the effect has completed its synchronous phase.
      await Promise.resolve();
      if (!active) return;

      setResultsLoading(true);
      setResultsWarning("");
      setRunStatus(null);
      setRunDetails(null);
      setAllocations(null);
      setEvaluation(null);
      setComparison(null);
      const results = await Promise.allSettled([
        apiRequest<RunStatus>(`${base}/status`),
        apiRequest<AllocationResponse>(`${base}/allocations`),
        apiRequest<Evaluation>(`${base}/evaluation`),
        apiRequest<ComparisonResponse>(`${base}/comparison`),
        apiRequest<ScheduleRunDetails>(base),
      ]);

      if (!active) return;

      if (results[0].status === "fulfilled") setRunStatus(results[0].value);
      if (results[1].status === "fulfilled") setAllocations(results[1].value);
      if (results[2].status === "fulfilled") setEvaluation(results[2].value);
      if (results[3].status === "fulfilled") setComparison(results[3].value);

      // Optimization-only runs intentionally have no saved forecast. Check the
      // run summary first so the UI does not request a forecast that cannot exist.
      if (results[4].status === "fulfilled") {
        const details = results[4].value;
        setRunDetails(details);
        const summary = details.result_summary;
        const hasForecastResult = Boolean(
          summary &&
          (summary.forecast !== null && summary.forecast !== undefined ||
            typeof summary.forecast_model === "string"),
        );

        if (hasForecastResult) {
          const forecastResult = await Promise.allSettled([
            apiRequest<Record<string, unknown>>(
              `/api/projects/${selectedProjectId}/algorithm/forecast/${selectedRunId}`,
            ),
          ]);

          if (!active) return;

          if (forecastResult[0].status === "fulfilled") {
            const record = forecastResult[0].value;
            const values = Array.isArray(record.forecasted_demand_kw)
              ? record.forecasted_demand_kw.map(Number).filter(Number.isFinite)
              : [];
            if (values.length) {
              setForecast({
                model_name: String(record.model_name ?? "Forecast"),
                forecast_horizon: Number(record.forecast_horizon ?? values.length),
                forecasted_demand_kw: values,
                mae: numberValue(record.mae),
                rmse: numberValue(record.rmse),
                generated_at: typeof record.generated_at === "string" ? record.generated_at : null,
              });
            } else {
              setForecast(null);
            }
          } else {
            setForecast(null);
          }
        } else {
          setForecast(null);
        }
      } else {
        setRunDetails(null);
        setForecast(null);
      }

      const optimizationSectionsMissing = [1, 2, 3].some(
        (index) => results[index].status === "rejected",
      );

      if (
        optimizationSectionsMissing &&
        results[0].status === "fulfilled" &&
        results[0].value.status === "completed"
      ) {
        const allocationMissing = results[1].status === "rejected";
        const evaluationMissing = results[2].status === "rejected";
        const comparisonMissing = results[3].status === "rejected";

        if (allocationMissing && evaluationMissing && comparisonMissing) {
          setResultsWarning("This run has no optimization result data. It may be a forecast-only run.");
        } else {
          setResultsWarning("Some optimization result sections are not available for this run.");
        }
      } else if (results[0].status === "rejected") {
        setResultsWarning("Unable to retrieve the selected run status. Check the backend connection and try again.");
      }
      setResultsLoading(false);
    }

    void loadResults().catch((loadError) => {
      if (!active) return;
      setResultsWarning(loadError instanceof Error ? loadError.message : "Unable to load saved run results.");
      setResultsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [selectedProjectId, selectedRunId, resultsRefreshKey]);

  async function generateForecast() {
    if (!selectedProjectId) {
      setError("Create or select a project before generating a forecast.");
      return;
    }

    setForecastBusy(true);
    setError("");
    setNotice("");

    try {
      const data = await apiRequest<{
        schedule_run_id: number;
        forecast_result: Record<string, unknown>;
      }>(`/api/projects/${selectedProjectId}/algorithm/forecast`, {
        method: "POST",
        body: JSON.stringify({
          model_name: forecastModel,
          forecast_horizon: Number(forecastHorizon),
        }),
      });

      const result = data.forecast_result ?? {};
      const values = Array.isArray(result.forecasted_demand_kw)
        ? result.forecasted_demand_kw.map(Number).filter(Number.isFinite)
        : [];

      if (!values.length) {
        throw new Error("The forecasting API returned no forecast values.");
      }

      setForecast({
        model_name: String(result.model_name ?? forecastModel),
        forecast_horizon: Number(result.forecast_horizon ?? forecastHorizon),
        forecasted_demand_kw: values,
        timestamps: Array.isArray(result.timestamps) ? result.timestamps.map(String) : [],
        baseline_forecast_kw: Array.isArray(result.baseline_forecast_kw)
          ? result.baseline_forecast_kw.map(Number).filter(Number.isFinite)
          : [],
        mae: numberValue(result.mae),
        rmse: numberValue(result.rmse),
        notes: typeof result.notes === "string" ? result.notes : null,
        generated_at: typeof result.generated_at === "string" ? result.generated_at : null,
      });

      setAnalysisTab("forecast");
      setNotice(`Forecast generated successfully. Forecast run #${data.schedule_run_id}.`);
      setSelectedRunId(String(data.schedule_run_id));
      setResultsLoading(true);
      setRunsLoading(true);
      setRunRefreshKey((value) => value + 1);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Forecast generation failed.");
    } finally {
      setForecastBusy(false);
    }
  }

  async function runOptimization() {
    if (!selectedProjectId) {
      setError("Create or select a project before running optimization.");
      return;
    }

    setOptimizationBusy(true);
    setError("");
    setNotice("");

    try {
      const data = await apiRequest<{ schedule_run: ScheduleRun; message?: string }>(
        `/api/projects/${selectedProjectId}/algorithm/optimize`,
        {
          method: "POST",
          body: JSON.stringify({ run_name: runName.trim() || "Optimization Run" }),
        },
      );

      const run = data.schedule_run;
      if (!run || !run.schedule_run_id) {
        throw new Error("The backend did not return a valid schedule run.");
      }

      setForecast(null);
      setAnalysisTab("comparison");
      setSelectedRunId(String(run.schedule_run_id));
      setResultsLoading(true);
      setRunsLoading(true);
      setRunRefreshKey((value) => value + 1);

      if (run.status === "failed") {
        setError(run.error_message || "Optimization failed. Review the project prerequisites and backend logs.");
      } else {
        setNotice(`Optimization run #${run.schedule_run_id} finished with status: ${run.status}.`);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Optimization request failed.");
    } finally {
      setOptimizationBusy(false);
    }
  }

  async function runFullPipeline() {
    if (!selectedProjectId) {
      setError("Create or select a project before running the full pipeline.");
      return;
    }

    setOptimizationBusy(true);
    setError("");
    setNotice("");

    try {
      const data = await apiRequest<{ schedule_run: ScheduleRun; message?: string }>(
        `/api/projects/${selectedProjectId}/algorithm/schedule-runs`,
        {
          method: "POST",
          body: JSON.stringify({ run_name: runName.trim() || "Full Pipeline Run" }),
        },
      );

      const run = data.schedule_run;
      if (!run || !run.schedule_run_id) {
        throw new Error("The backend did not return a valid full-pipeline run.");
      }

      setForecast(null);
      setAnalysisTab("comparison");
      setSelectedRunId(String(run.schedule_run_id));
      setResultsLoading(true);
      setRunsLoading(true);
      setRunRefreshKey((value) => value + 1);

      if (run.status === "failed") {
        setError(run.error_message || "The full pipeline failed. Check active site configuration, EV sessions, dataset and backend logs.");
      } else {
        setNotice(`Full pipeline run #${run.schedule_run_id} completed.`);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Full pipeline execution failed.");
    } finally {
      setOptimizationBusy(false);
    }
  }

  async function exportSchedule() {
    if (!selectedProjectId || !selectedRunId) return;

    setExportBusy(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `/api/projects/${selectedProjectId}/algorithm/schedule-runs/${selectedRunId}/export/csv`,
        { cache: "no-store", credentials: "same-origin" },
      );

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : `CSV export failed (${response.status}).`,
        );
      }

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const disposition = response.headers.get("content-disposition") ?? "";
      const match = disposition.match(/filename="?([^"]+)"?/i);
      anchor.href = objectUrl;
      anchor.download = match?.[1] ?? `gridpilot-schedule-run-${selectedRunId}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
      setNotice("Optimized schedule CSV downloaded.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to export schedule.");
    } finally {
      setExportBusy(false);
    }
  }

  function exportEvaluationSummary() {
    if (!selectedRunId) return;

    const rows: Array<[string, string, string, string]> = [
      ["section", "metric", "value", "unit"],
      ["run", "schedule_run_id", selectedRunId, ""],
      ["run", "run_name", selectedRun?.run_name ?? "", ""],
    ];

    const snapshot = runDetails?.input_snapshot;
    if (snapshot) {
      rows.push(
        ["configuration", "site_configuration_id", String(snapshot.site_configuration_id ?? ""), ""],
        ["configuration", "site_power_limit_kw", String(snapshot.site_power_limit_kw ?? ""), "kW"],
        ["configuration", "slot_hours", String(snapshot.slot_hours ?? ""), "hours"],
        ["configuration", "session_count", String(snapshot.session_count ?? ""), "sessions"],
        ["configuration", "peak_rate", String(snapshot.peak_rate ?? ""), "per kWh"],
        ["configuration", "off_peak_rate", String(snapshot.off_peak_rate ?? ""), "per kWh"],
      );
    }

    const rawComparison = comparison?.comparison ?? {};
    for (const [strategy, metrics] of Object.entries(rawComparison)) {
      if (!metrics || typeof metrics !== "object") continue;
      for (const [metric, value] of Object.entries(metrics as Record<string, unknown>)) {
        if (value !== null && value !== undefined && typeof value !== "object") {
          rows.push([strategy, metric, String(value), ""]);
        }
      }
    }

    if (evaluation) {
      for (const [metric, value] of Object.entries(evaluation)) {
        if (value !== null && value !== undefined && typeof value !== "object") {
          rows.push(["evaluation", metric, String(value), ""]);
        }
      }
    }

    const escapeCell = (value: string) => {
      const safe = /^[=+@\-]/.test(value) ? `'${value}` : value;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const csv = rows.map((row) => row.map(escapeCell).join(",")).join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const objectUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `gridpilot-evaluation-run-${selectedRunId}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
    setNotice("Evaluation summary CSV downloaded.");
    setError("");
  }

  const comparisonRows = useMemo(() => {
    const raw = comparison?.comparison ?? {};
    const labels: Record<string, string> = {
      Baseline: "Baseline",
      Optimized: "Optimized",
      FCFS: "FCFS",
      Equal_Share: "Equal Share",
    };
    return Object.entries(raw)
      .filter(([key, value]) => Boolean(labels[key]) && value && typeof value === "object")
      .map(([key, value]) => ({
        key,
        label: labels[key],
        metrics: value as Record<string, unknown>,
      }));
  }, [comparison]);

  const activeSiteConfiguration =
    siteConfigurations.find((configuration) => configuration.is_active) ?? null;
  const activeTariffs = electricityTariffs.filter((tariff) => tariff.is_active);
  const siteReady = Boolean(activeSiteConfiguration);
  const sessionsReady = workspaceSessions.length > 0;
  const tariffsReady = activeTariffs.length > 0;
  const prerequisitesVerified = Number(siteReady) + Number(sessionsReady) + Number(tariffsReady);

  const forecastValues = forecast?.forecasted_demand_kw ?? [];
  const forecastPeak = forecastValues.length ? Math.max(...forecastValues) : null;
  const forecastMinimum = forecastValues.length ? Math.min(...forecastValues) : null;
  const forecastAverage = forecastValues.length
    ? forecastValues.reduce((sum, value) => sum + value, 0) / forecastValues.length
    : null;
  const forecastPeakHour = forecastPeak === null ? null : forecastValues.indexOf(forecastPeak) + 1;

  const baselineComparison = comparisonRows.find((row) => row.key === "Baseline");
  const fcfsComparison = comparisonRows.find((row) => row.key === "FCFS");
  const optimizedComparison = comparisonRows.find((row) => row.key === "Optimized");
  const optimizedPeak = numberValue(
    optimizedComparison?.metrics.Peak_Load_kW ?? evaluation?.optimized_peak_load_kw,
  );
  const peakReferenceRow = fcfsComparison ?? baselineComparison;
  const peakReference = numberValue(
    peakReferenceRow?.metrics.Peak_Load_kW ??
      (peakReferenceRow === baselineComparison ? evaluation?.baseline_peak_load_kw : null),
  );
  const peakReduction =
    peakReference !== null && peakReference > 0 && optimizedPeak !== null
      ? ((peakReference - optimizedPeak) / peakReference) * 100
      : null;
  const peakReferenceLabel = fcfsComparison ? "FCFS" : "Baseline";

  const baselineCost = numberValue(baselineComparison?.metrics.Estimated_Cost);
  const optimizedCost = numberValue(optimizedComparison?.metrics.Estimated_Cost);
  const estimatedCostSavings =
    baselineCost !== null && optimizedCost !== null ? baselineCost - optimizedCost : null;
  const savingsCurrency = activeTariffs[0]?.currency ?? "USD";
  const savingsDisplay =
    estimatedCostSavings === null
      ? "—"
      : `${estimatedCostSavings < 0 ? "−" : ""}${savingsCurrency === "USD" ? "$" : `${savingsCurrency} `}${formatNumber(Math.abs(estimatedCostSavings))}`;

  const comparisonPeakRows = comparisonRows.filter(
    (row) => numberValue(row.metrics.Peak_Load_kW) !== null,
  );

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <section className="rounded-2xl border border-white/[0.08] bg-[#111A16] p-4 shadow-[0_16px_48px_rgba(0,0,0,0.12)] sm:p-5">
        <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-center 2xl:justify-between">
          <div className="grid min-w-0 flex-1 gap-3 md:grid-cols-[minmax(230px,1fr)_auto_auto] md:items-end">
            <label htmlFor="project-select" className="block min-w-0 text-[11px] font-semibold text-slate-400">
              Active Workspace Project
              <select
                id="project-select"
                value={selectedProjectId}
                onChange={(event) => {
                  setSiteConfigurations([]);
                  setWorkspaceSessions([]);
                  setElectricityTariffs([]);
                  setPrerequisitesLoading(true);
                  setPrerequisitesError("");
                  setSelectedProjectId(event.target.value);
                  setForecast(null);
                  setRuns([]);
                  setSelectedRunId("");
                  setAllocations(null);
                  setEvaluation(null);
                  setComparison(null);
                  setRunStatus(null);
                  setRunDetails(null);
                  setResultsWarning("");
                  setResultsLoading(false);
                  setRunsLoading(true);
                  setProjectsError("");
                  setError("");
                  setNotice("");
                  setAnalysisTab("forecast");
                }}
                disabled={projectsLoading || projects.length === 0}
                className={`${inputClass} mt-1.5 min-h-10 py-2.5 font-semibold`}
              >
                {projects.length === 0 ? <option value="">No project available</option> : null}
                {projects.map((project) => (
                  <option key={project.project_id} value={String(project.project_id)}>
                    {project.project_name} (ID: {project.project_id})
                  </option>
                ))}
              </select>
            </label>

            <div className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
              prerequisitesVerified === 3
                ? "border-emerald-500/25 bg-emerald-500/[0.09] text-emerald-300"
                : "border-amber-400/20 bg-amber-400/[0.06] text-amber-200"
            }`}>
              <span className="text-sm">{prerequisitesLoading ? "…" : prerequisitesVerified === 3 ? "✓" : "!"}</span>
              <span>
                {prerequisitesLoading
                  ? "Checking prerequisites..."
                  : `Prerequisites ${prerequisitesVerified}/3`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                document.getElementById("pipeline-parameters")?.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                });
              }}
              className={buttonSecondary}
            >
              <span className="mr-2">☷</span>
              Configure Parameters
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void generateForecast()}
              disabled={!selectedProjectId || forecastBusy || optimizationBusy}
              className={buttonSecondary}
            >
              <span className="mr-2 text-emerald-400">⌁</span>
              {forecastBusy ? "Generating..." : "Generate Forecast"}
            </button>
            <button
              type="button"
              onClick={() => void runOptimization()}
              disabled={!selectedProjectId || optimizationBusy || forecastBusy}
              className={buttonSecondary}
            >
              <span className="mr-2 text-amber-400">⚙</span>
              {optimizationBusy ? "Running..." : "Run Optimization"}
            </button>
            <button
              type="button"
              onClick={() => void runFullPipeline()}
              disabled={!selectedProjectId || optimizationBusy || forecastBusy}
              className={`${buttonPrimary} shadow-[0_8px_22px_rgba(16,185,129,0.16)]`}
            >
              <span className="mr-2">▶</span>
              Run Full Pipeline
            </button>
          </div>
        </div>

        {projectsLoading ? (
          <p className="mt-3 text-xs text-slate-500">Loading projects from the backend...</p>
        ) : projectsError ? (
          <p role="alert" className="mt-3 text-xs text-amber-300">{projectsError}</p>
        ) : projects.length === 0 ? (
          <p className="mt-3 text-xs text-amber-300">
            No project is available. <Link href="/projects" className="underline underline-offset-2">Create a project</Link> to begin.
          </p>
        ) : null}

        <div className="mt-4 grid gap-2 border-t border-white/[0.07] pt-4 md:grid-cols-3">
          <Link
            href="/site-configuration"
            className="group flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0B120F] px-3 py-3 transition hover:border-emerald-500/25"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">ϟ</span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-white">Active Site Config</span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                  {prerequisitesLoading
                    ? "Checking site configuration..."
                    : activeSiteConfiguration
                      ? `${activeSiteConfiguration.site_name} · Max Site Power ${formatNumber(activeSiteConfiguration.max_site_power_kw)} kW`
                      : "No active site configuration"}
                </span>
              </span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-emerald-400">{siteReady ? "Edit →" : "Add →"}</span>
          </Link>

          <Link
            href="/ev-sessions"
            className="group flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0B120F] px-3 py-3 transition hover:border-emerald-500/25"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">▱</span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-white">Saved EV Sessions</span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                  {prerequisitesLoading ? "Checking sessions..." : `${workspaceSessions.length} session${workspaceSessions.length === 1 ? "" : "s"} saved for this project`}
                </span>
              </span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-emerald-400">Manage →</span>
          </Link>

          <Link
            href="/site-configuration"
            className="group flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0B120F] px-3 py-3 transition hover:border-emerald-500/25"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">◎</span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-white">Electricity Tariffs</span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                  {prerequisitesLoading
                    ? "Checking tariffs..."
                    : activeTariffs.length
                      ? `${activeTariffs.length} active tariff${activeTariffs.length === 1 ? "" : "s"} · ${activeTariffs.map((tariff) => tariff.tariff_name).slice(0, 2).join(" / ")}`
                      : "No active tariff configured"}
                </span>
              </span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-emerald-400">Tariffs →</span>
          </Link>
        </div>

        {prerequisitesError ? (
          <p role="alert" className="mt-3 text-[11px] text-amber-200">{prerequisitesError}</p>
        ) : null}
        {prerequisitesVerified < 3 && !prerequisitesLoading && !prerequisitesError && selectedProjectId ? (
          <p className="mt-3 text-[11px] text-slate-500">
            {!siteReady || !sessionsReady
              ? "An active Site Configuration and at least one saved EV Session are required before optimization can run. Active tariffs are recommended for tariff-aware cost evaluation."
              : "Required project inputs are available. Active electricity tariffs are recommended for tariff-aware cost evaluation."}
          </p>
        ) : null}
      </section>

      {error ? (
        <div role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>
      ) : null}
      {notice ? (
        <div role="status" className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{notice}</div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#111A16] p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-medium text-slate-400">Peak Forecasted Demand</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-400">∿</span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-3">
            <p className="text-3xl font-bold tracking-tight text-white">
              {formatNumber(forecastPeak)} <span className="text-xs font-medium text-slate-500">kW</span>
            </p>
            {forecastPeakHour !== null ? (
              <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">Hour {forecastPeakHour}</span>
            ) : null}
          </div>
          <p className="mt-3 text-[10px] text-slate-500">
            Min: {formatNumber(forecastMinimum)} kW · Avg: {formatNumber(forecastAverage)} kW
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#111A16] p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-medium text-slate-400">Model Error Metrics</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/20 bg-sky-500/[0.08] text-sky-300">◎</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">MAE</p>
              <p className="mt-1 text-2xl font-bold text-white">{formatNumber(forecast?.mae)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">RMSE</p>
              <p className="mt-1 text-2xl font-bold text-white">{formatNumber(forecast?.rmse)}</p>
            </div>
          </div>
          <p className="mt-3 text-[10px] text-slate-500">{forecast?.model_name ?? "Forecast model metrics appear after generation"}</p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#111A16] p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-medium text-slate-400">Peak Load Shaving</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/[0.08] text-amber-300">⌁</span>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight text-emerald-400">
            {peakReduction === null ? "—" : `${formatNumber(peakReduction)}%`}
          </p>
          <p className="mt-3 text-[10px] text-slate-500">
            {peakReduction === null
              ? "Comparison metrics appear after optimization"
              : `${peakReduction >= 0 ? "Reduction" : "Increase"} vs ${peakReferenceLabel} · Optimized peak ${formatNumber(optimizedPeak)} kW`}
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#111A16] p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-medium text-slate-400">Est. Tariff Cost Savings</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/20 bg-violet-500/[0.08] text-violet-300">✧</span>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight text-white">
            {savingsDisplay} <span className="text-xs font-semibold text-emerald-400">/ cycle</span>
          </p>
          <p className="mt-3 text-[10px] text-slate-500">
            {estimatedCostSavings === null
              ? "Cost comparison appears after optimization"
              : "Baseline estimated cost minus optimized estimated cost"}
          </p>
        </div>
      </section>

      <section className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1.8fr)_minmax(330px,0.92fr)]">
        <div className="min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111A16]">
          <div className="flex flex-col gap-3 border-b border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.08] px-3 py-1.5 font-mono text-[11px] font-bold text-emerald-300">
                {selectedRun ? `Run #${selectedRun.schedule_run_id}` : "Workspace"}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-white">Demand Forecast & Schedule Analysis</h2>
                <p className="mt-0.5 text-[10px] text-slate-500">
                  {selectedRun
                    ? `${selectedRun.run_name || "Schedule run"} · ${formatDate(runStatus?.completed_at || selectedRun.completed_at || selectedRun.created_at)}`
                    : "Generate a forecast or run the optimization pipeline to view analysis."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedRun ? (
                <span className={`rounded-md border px-2.5 py-1.5 text-[10px] font-semibold uppercase ${statusClass(runStatus?.status || selectedRun.status)}`}>
                  {runStatus?.status || selectedRun.status}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setResultsRefreshKey((value) => value + 1)}
                disabled={!selectedRunId || resultsLoading}
                aria-label="Refresh selected run results"
                title="Refresh results"
                className={`${buttonSecondary} min-h-8 px-2.5 py-1.5 text-[11px]`}
              >
                {resultsLoading ? "…" : "↻"}
              </button>
              <button
                type="button"
                onClick={() => void exportSchedule()}
                disabled={exportBusy || runStatus?.status !== "completed"}
                className={`${buttonSecondary} min-h-8 px-3 py-1.5 text-[10px]`}
              >
                {exportBusy ? "Preparing..." : "↓ Optimized CSV"}
              </button>
              <button
                type="button"
                onClick={exportEvaluationSummary}
                disabled={resultsLoading || runStatus?.status !== "completed"}
                className={`${buttonSecondary} min-h-8 px-3 py-1.5 text-[10px]`}
              >
                ▤ Evaluation CSV
              </button>
            </div>
          </div>

          <div className="flex gap-1 overflow-x-auto border-b border-white/[0.07] px-4 pt-2">
            {([
              ["forecast", "1. Demand Forecast"],
              ["comparison", "2. Strategy Comparison"],
              ["allocation", "3. Allocation & Load Profile"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setAnalysisTab(value)}
                className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition ${
                  analysisTab === value
                    ? "border-emerald-400 text-emerald-300"
                    : "border-transparent text-slate-500 hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-4 sm:p-5">
            {resultsLoading ? (
              <div className="mb-4 rounded-lg border border-white/[0.07] bg-[#0B120F] px-3 py-2 text-xs text-slate-400">
                Loading saved run results...
              </div>
            ) : null}
            {runStatus?.status === "failed" || selectedRun?.status === "failed" ? (
              <div role="alert" className="mb-4 rounded-lg border border-red-500/20 bg-red-500/[0.07] p-3 text-xs leading-5 text-red-200">
                {runStatus?.error_message || selectedRun?.error_message || "The backend marked this run as failed."}
              </div>
            ) : null}
            {resultsWarning ? (
              <div className="mb-4 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-200">
                {resultsWarning}
              </div>
            ) : null}

            {analysisTab === "forecast" ? (
              <div className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Forecasted Charging Demand ({forecast?.forecast_horizon ?? forecastHorizon}h Interval)</h3>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {forecast?.generated_at ? `Generated ${formatDate(forecast.generated_at)}` : "Hourly demand forecast returned by the selected backend model"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {forecast ? (
                      <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.08] px-3 py-1.5 text-[10px] font-semibold text-emerald-300">
                        ● {forecast.model_name}
                      </span>
                    ) : null}
                    <span className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-semibold text-slate-400">Unit: kW</span>
                  </div>
                </div>
                <ForecastChart forecast={forecast} />
                {forecast?.notes ? (
                  <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-200">{forecast.notes}</p>
                ) : null}
                {forecast ? (
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="rounded-xl border border-white/[0.06] bg-[#0B120F] p-3">
                      <p className="text-[10px] text-slate-500">Minimum Demand</p>
                      <p className="mt-1 text-sm font-bold text-white">{formatNumber(forecastMinimum)} kW</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-[#0B120F] p-3">
                      <p className="text-[10px] text-slate-500">Average Demand</p>
                      <p className="mt-1 text-sm font-bold text-white">{formatNumber(forecastAverage)} kW</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-[#0B120F] p-3">
                      <p className="text-[10px] text-slate-500">Peak Demand</p>
                      <p className="mt-1 text-sm font-bold text-emerald-300">{formatNumber(forecastPeak)} kW · Hour {forecastPeakHour}</p>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {analysisTab === "comparison" ? (
              <div className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Scheduling Strategy Benchmark</h3>
                    <p className="mt-1 text-[11px] text-slate-500">Comparing Baseline, FCFS, Equal-Share and optimized results returned by the evaluation API.</p>
                  </div>
                  {comparisonRows.length ? (
                    <span className="w-fit rounded-full bg-emerald-500/10 px-3 py-1.5 text-[10px] font-semibold text-emerald-300">
                      {optimizedComparison && optimizedCost !== null && baselineCost !== null && optimizedCost <= baselineCost
                        ? "Optimized cost below baseline"
                        : "Backend evaluation results"}
                    </span>
                  ) : null}
                </div>

                <StrategyPeakChart rows={comparisonPeakRows} />

                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  {comparisonRows.map((row) => (
                    <div
                      key={row.key}
                      className={`rounded-xl border p-3 ${
                        row.key === "Optimized"
                          ? "border-emerald-500/25 bg-emerald-500/[0.07]"
                          : "border-white/[0.07] bg-[#0B120F]"
                      }`}
                    >
                      <p className={`text-[11px] font-semibold ${row.key === "Optimized" ? "text-emerald-300" : "text-slate-400"}`}>{row.label}</p>
                      <p className="mt-2 text-xl font-bold text-white">
                        {numberValue(row.metrics.Estimated_Cost) === null
                          ? "—"
                          : `${savingsCurrency === "USD" ? "$" : `${savingsCurrency} `}${formatNumber(row.metrics.Estimated_Cost)}`}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        Peak: {formatNumber(row.metrics.Peak_Load_kW)} kW
                      </p>
                    </div>
                  ))}
                </div>

                {evaluation ? (
                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    <MetricCard label="Average Waiting Time" value={evaluation.average_waiting_time_hrs} unit="hrs" />
                    <MetricCard label="Deadline Success" value={evaluation.deadline_success_rate_pct} unit="%" />
                    <MetricCard label="Unmet Energy" value={evaluation.unmet_energy_kwh} unit="kWh" />
                  </div>
                ) : null}

                {runDetails?.input_snapshot ? (
                  <div className="rounded-xl border border-white/[0.07] bg-[#0B120F] p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-white">Run Configuration Snapshot</h4>
                      <span className="text-[10px] text-slate-500">Site config #{runDetails.input_snapshot.site_configuration_id ?? "—"}</span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div><p className="text-[10px] text-slate-500">Site Power Limit</p><p className="mt-1 text-sm font-semibold text-white">{formatNumber(runDetails.input_snapshot.site_power_limit_kw)} kW</p></div>
                      <div><p className="text-[10px] text-slate-500">Scheduling Interval</p><p className="mt-1 text-sm font-semibold text-white">{formatNumber(runDetails.input_snapshot.slot_hours)} hours</p></div>
                      <div><p className="text-[10px] text-slate-500">EV Sessions</p><p className="mt-1 text-sm font-semibold text-white">{formatNumber(runDetails.input_snapshot.session_count)} sessions</p></div>
                    </div>
                  </div>
                ) : null}

                {comparisonRows.length ? (
                  <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
                    <table className="w-full min-w-[650px] text-left text-xs">
                      <thead className="bg-[#0B120F] text-[10px] uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-3 py-3">Strategy</th>
                          <th className="px-3 py-3">Peak Load (kW)</th>
                          <th className="px-3 py-3">Est. Cost</th>
                          <th className="px-3 py-3">Waiting (hrs)</th>
                          <th className="px-3 py-3">Deadline Success</th>
                          <th className="px-3 py-3">Unmet Energy (kWh)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {comparisonRows.map((row) => (
                          <tr key={row.key} className={row.key === "Optimized" ? "bg-emerald-500/[0.045]" : ""}>
                            <td className="px-3 py-3 font-semibold text-slate-200">{row.label}</td>
                            <td className="px-3 py-3 text-slate-300">{formatNumber(row.metrics.Peak_Load_kW)}</td>
                            <td className="px-3 py-3 text-slate-300">{formatNumber(row.metrics.Estimated_Cost)}</td>
                            <td className="px-3 py-3 text-slate-300">{formatNumber(row.metrics.Average_Waiting_Time_hrs)}</td>
                            <td className="px-3 py-3 text-slate-300">{formatNumber(row.metrics.Deadline_Success_Rate_pct)}%</td>
                            <td className="px-3 py-3 text-slate-300">{formatNumber(row.metrics.Unmet_Energy_kWh)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">
                    Run optimization or select a completed optimization run to compare strategies.
                  </div>
                )}
              </div>
            ) : null}

            {analysisTab === "allocation" ? (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Charging Allocation & Aggregate Load</h3>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {allocations?.total_allocations ?? 0} stored allocation slots across the selected run
                    </p>
                  </div>
                  <div className="inline-flex w-fit rounded-xl border border-white/[0.08] bg-[#0B120F] p-1">
                    {([
                      ["optimized", "Optimized"],
                      ["fcfs", "FCFS"],
                      ["equal_share", "Equal Share"],
                    ] as const).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setAllocationTab(value)}
                        className={`rounded-lg px-3 py-2 text-[10px] font-semibold transition ${
                          allocationTab === value
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "text-slate-500 hover:text-slate-200"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <AggregateLoadChart
                  allocations={currentAllocations}
                  sitePowerLimit={runDetails?.input_snapshot?.site_power_limit_kw}
                  strategyLabel={allocationTab === "equal_share" ? "Equal Share" : allocationTab === "fcfs" ? "FCFS" : "Optimized"}
                />

                <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
                  <table className="w-full min-w-[650px] text-left text-xs">
                    <thead className="bg-[#0B120F] text-[10px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3 py-3">Vehicle / Session</th>
                        <th className="px-3 py-3">Slot</th>
                        <th className="px-3 py-3">Scheduled Start</th>
                        <th className="px-3 py-3">Scheduled End</th>
                        <th className="px-3 py-3">Allocated Power</th>
                        <th className="px-3 py-3">Allocated Energy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {currentAllocations.map((allocation) => (
                        <tr key={allocation.allocation_id}>
                          <td className="px-3 py-3 font-mono text-slate-300">Session #{allocation.session_id}</td>
                          <td className="px-3 py-3 text-slate-400">{allocation.slot_index + 1}</td>
                          <td className="px-3 py-3 text-slate-300">{formatDate(allocation.slot_start)}</td>
                          <td className="px-3 py-3 text-slate-300">{formatDate(allocation.slot_end)}</td>
                          <td className="px-3 py-3 font-semibold text-emerald-300">{formatNumber(allocation.power_kw)} kW</td>
                          <td className="px-3 py-3 text-slate-300">{formatNumber(allocation.allocated_energy_kwh)} kWh</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!currentAllocations.length ? (
                  <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-slate-500">
                    No {allocationTab.replace("_", " ")} allocations are available for the selected run.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <aside className="space-y-5">
          <section id="pipeline-parameters" className="scroll-mt-8 rounded-2xl border border-white/[0.08] bg-[#111A16] p-5">
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
              <div>
                <h2 className="text-sm font-bold text-white">Pipeline Parameters</h2>
                <p className="mt-1 text-[10px] text-slate-500">Configure the next forecast and optimization run</p>
              </div>
              <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.07] px-2 py-1 font-mono text-[10px] font-semibold text-emerald-300">PuLP + ML</span>
            </div>

            <div className="mt-4 space-y-4">
              <label className="block text-[11px] font-semibold text-slate-400">
                Forecast Model
                <select
                  id="forecast-model"
                  value={forecastModel}
                  onChange={(event) => setForecastModel(event.target.value)}
                  className={`${inputClass} mt-1.5 py-2.5`}
                  disabled={forecastBusy || optimizationBusy}
                >
                  <option value="RandomForest">Random Forest (Auto-Fallback Enabled)</option>
                  <option value="HistoricalHourlyBaseline">Historical Hourly Baseline</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[11px] font-semibold text-slate-400">
                  Horizon
                  <select
                    id="forecast-horizon"
                    value={forecastHorizon}
                    onChange={(event) => setForecastHorizon(event.target.value)}
                    className={`${inputClass} mt-1.5 py-2.5`}
                    disabled={forecastBusy || optimizationBusy}
                  >
                    <option value="24">24 hours</option>
                    <option value="48">48 hours</option>
                    <option value="72">72 hours</option>
                    <option value="168">7 days</option>
                  </select>
                </label>
                <label className="block text-[11px] font-semibold text-slate-400">
                  Schedule Run Name
                  <input
                    id="run-name"
                    value={runName}
                    onChange={(event) => setRunName(event.target.value)}
                    maxLength={150}
                    className={`${inputClass} mt-1.5 py-2.5`}
                    placeholder="Optimization Run"
                    disabled={optimizationBusy || forecastBusy}
                  />
                </label>
              </div>

              <div className="rounded-xl border border-emerald-500/10 bg-[#0B120F] p-3">
                <p className="text-[10px] leading-5 text-slate-400">
                  <span className="font-semibold text-emerald-300">Smart Fallback:</span>{" "}
                  Random Forest automatically falls back to the historical hourly baseline when the dataset does not contain enough training intervals.
                </p>
              </div>
              <p className="text-[10px] leading-5 text-slate-500">
                Parameters are applied to the next run. Optimization uses the selected project&apos;s active site configuration, EV sessions and available tariff records.
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-[#111A16] p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-white">Schedule Run History</h2>
                <p className="mt-1 text-[10px] text-slate-500">Saved runs for the selected project</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRunsLoading(true);
                  setPrerequisitesLoading(true);
                  setPrerequisitesError("");
                  setRunRefreshKey((value) => value + 1);
                  setPrerequisiteRefreshKey((value) => value + 1);
                }}
                disabled={runsLoading || prerequisitesLoading}
                aria-label="Refresh schedule history and prerequisites"
                title="Refresh"
                className="rounded-lg border border-white/[0.08] p-2 text-slate-400 transition hover:border-emerald-500/30 hover:text-emerald-300 disabled:opacity-50"
              >
                ↻
              </button>
            </div>

            {runsLoading ? (
              <p className="mt-4 text-xs text-slate-500">Loading saved runs...</p>
            ) : runs.length ? (
              <div className="mt-4 space-y-2">
                {runs.slice(0, 5).map((run) => {
                  const active = String(run.schedule_run_id) === selectedRunId;
                  return (
                    <div
                      key={run.schedule_run_id}
                      className={`rounded-xl border p-3 transition ${
                        active
                          ? "border-emerald-500/30 bg-emerald-500/[0.07]"
                          : "border-white/[0.06] bg-[#0B120F]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[11px] font-bold text-slate-200">
                          <span className="mr-1.5 font-mono text-emerald-300">#{run.schedule_run_id}</span>
                          {run.run_name || "Schedule Run"}
                        </p>
                        <span className={`shrink-0 rounded-md border px-2 py-1 text-[9px] font-bold uppercase ${statusClass(run.status)}`}>
                          {run.status}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <span className="text-[10px] text-slate-500">{formatDate(run.created_at || run.started_at)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setForecast(null);
                            setAllocations(null);
                            setEvaluation(null);
                            setComparison(null);
                            setRunStatus(null);
                            setResultsLoading(true);
                            setSelectedRunId(String(run.schedule_run_id));
                          }}
                          className="text-[10px] font-semibold text-emerald-300 transition hover:text-emerald-200"
                        >
                          {active ? "Active View →" : "View →"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-slate-500">
                No saved runs for this project yet. Start with Generate Forecast or Run Full Pipeline.
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/[0.07] bg-[#0B120F] p-4">
            <h3 className="text-xs font-semibold text-slate-300">Workspace shortcuts</h3>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[11px] font-semibold">
              <Link href="/ev-sessions" className="text-emerald-300 hover:text-emerald-200">EV Sessions →</Link>
              <Link href="/site-configuration" className="text-emerald-300 hover:text-emerald-200">Site & Tariffs →</Link>
              <Link href="/projects" className="text-emerald-300 hover:text-emerald-200">Projects →</Link>
            </div>
          </section>
        </aside>
      </section>

      {selectedRun && runDetails?.input_snapshot ? (
        <section className="rounded-2xl border border-white/[0.07] bg-[#111A16] p-5">
          <h2 className="text-xs font-semibold text-white">Run Configuration Snapshot</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Peak Rate" value={runDetails.input_snapshot.peak_rate} unit="per kWh" />
            <MetricCard label="Off-Peak Rate" value={runDetails.input_snapshot.off_peak_rate} unit="per kWh" />
            <MetricCard label="Site Power Limit" value={runDetails.input_snapshot.site_power_limit_kw} unit="kW" />
            <MetricCard label="Total Optimized Power" value={runDetails.total_optimized_power_kw} unit="kW" />
          </div>
        </section>
      ) : null}

      {(!siteReady || !sessionsReady) && !prerequisitesLoading && !prerequisitesError && selectedProjectId ? (
        <section className="rounded-2xl border border-amber-400/15 bg-amber-400/[0.04] p-4">
          <h2 className="text-xs font-semibold text-amber-200">Complete the required project setup</h2>
          <p className="mt-2 text-[11px] leading-5 text-slate-400">
            An active Site Configuration and at least one saved EV Session are required before optimization can run. Active electricity tariffs are recommended for tariff-aware cost evaluation.
          </p>
          <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
            <Link href="/ev-sessions" className="text-emerald-300 hover:text-emerald-200">Manage EV Sessions →</Link>
            <Link href="/site-configuration" className="text-emerald-300 hover:text-emerald-200">Configure Site & Tariffs →</Link>
            <Link href="/projects" className="text-emerald-300 hover:text-emerald-200">Manage Projects →</Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
