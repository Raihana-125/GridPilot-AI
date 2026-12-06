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

  const selectedProject = useMemo(
    () => projects.find((project) => String(project.project_id) === selectedProjectId),
    [projects, selectedProjectId],
  );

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

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[2px] text-emerald-400">
            GRIDPILOT AI / INTELLIGENCE
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
            Forecasting & Optimization
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Generate charging-demand forecasts, execute EV charging optimization, compare scheduling strategies and review saved performance results.
          </p>
        </div>
        <Link href="/projects" className={buttonSecondary}>
          Manage Projects
        </Link>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div role="status" className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {notice}
        </div>
      ) : null}

      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="project-select" className="mb-2 block text-xs font-semibold text-slate-300">
              Active Project
            </label>
            <select
              id="project-select"
              value={selectedProjectId}
              onChange={(event) => {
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
              }}
              disabled={projectsLoading || projects.length === 0}
              className={inputClass}
            >
              {projects.length === 0 ? <option value="">No project available</option> : null}
              {projects.map((project) => (
                <option key={project.project_id} value={String(project.project_id)}>
                  {project.project_name} (ID: {project.project_id})
                </option>
              ))}
            </select>
            {selectedProject ? (
              <p className="mt-2 text-[11px] text-slate-500">
                All schedule runs and results below belong to {selectedProject.project_name}.
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setRunsLoading(true);
                setRunRefreshKey((value) => value + 1);
              }}
              disabled={!selectedProjectId || runsLoading}
              className={buttonSecondary}
            >
              {runsLoading ? "Refreshing..." : "Refresh History"}
            </button>
          </div>
        </div>

        {projectsLoading ? (
          <p className="mt-4 text-xs text-slate-500">Loading projects from the backend...</p>
        ) : projectsError ? (
          <p className="mt-4 text-xs text-amber-300">{projectsError}</p>
        ) : projects.length === 0 ? (
          <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-4">
            <p className="text-sm font-semibold text-amber-200">Create a project first</p>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Forecasting and optimization require a project owned by your signed-in account.
            </p>
            <Link href="/projects" className="mt-3 inline-flex text-xs font-semibold text-emerald-300 hover:text-emerald-200">
              Go to Project Management →
            </Link>
          </div>
        ) : null}
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-lg text-sky-300">⌁</div>
            <div>
              <h2 className="text-base font-semibold text-white">Demand Forecasting</h2>
              <p className="mt-1 text-xs text-slate-500">Backend historical-data forecasting API</p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="forecast-model" className="mb-2 block text-xs font-semibold text-slate-300">Forecast model</label>
              <select
                id="forecast-model"
                value={forecastModel}
                onChange={(event) => setForecastModel(event.target.value)}
                className={inputClass}
                disabled={forecastBusy || optimizationBusy}
              >
                <option value="RandomForest">Random Forest</option>
                <option value="HistoricalHourlyBaseline">Historical Hourly Baseline</option>
              </select>
            </div>
            <div>
              <label htmlFor="forecast-horizon" className="mb-2 block text-xs font-semibold text-slate-300">Forecast horizon (hours)</label>
              <select
                id="forecast-horizon"
                value={forecastHorizon}
                onChange={(event) => setForecastHorizon(event.target.value)}
                className={inputClass}
                disabled={forecastBusy || optimizationBusy}
              >
                <option value="24">24 hours</option>
                <option value="48">48 hours</option>
                <option value="72">72 hours</option>
                <option value="168">7 days (168 hours)</option>
              </select>
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-5 text-slate-500">
            The current Backend forecasting endpoint uses the configured historical dataset. Random Forest falls back to the historical hourly baseline when the dataset does not contain enough training intervals.
          </p>
          <button
            type="button"
            onClick={() => void generateForecast()}
            disabled={!selectedProjectId || forecastBusy || optimizationBusy}
            className={`${buttonPrimary} mt-5 w-full`}
          >
            {forecastBusy ? "Generating Forecast..." : "Generate Demand Forecast"}
          </button>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-lg text-emerald-300">⚡</div>
            <div>
              <h2 className="text-base font-semibold text-white">EV Charging Optimization</h2>
              <p className="mt-1 text-xs text-slate-500">PuLP optimization with FCFS and Equal-Share baselines</p>
            </div>
          </div>
          <div className="mt-5">
            <label htmlFor="run-name" className="mb-2 block text-xs font-semibold text-slate-300">Schedule run name</label>
            <input
              id="run-name"
              value={runName}
              onChange={(event) => setRunName(event.target.value)}
              maxLength={150}
              className={inputClass}
              placeholder="Optimization Run"
              disabled={optimizationBusy || forecastBusy}
            />
          </div>
          <p className="mt-3 text-[11px] leading-5 text-slate-500">
            Optimization uses the selected project’s active site configuration, electricity tariffs and saved EV sessions. Configure these before running.
          </p>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void runOptimization()}
              disabled={!selectedProjectId || optimizationBusy || forecastBusy}
              className={buttonPrimary}
            >
              {optimizationBusy ? "Running..." : "Run Optimization"}
            </button>
            <button
              type="button"
              onClick={() => void runFullPipeline()}
              disabled={!selectedProjectId || optimizationBusy || forecastBusy}
              className={buttonSecondary}
            >
              Run Full Pipeline
            </button>
          </div>
          <p className="mt-2 text-[10px] text-slate-500">
            Full Pipeline runs forecasting, optimization, baseline scheduling and evaluation together.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">Demand Forecast Chart</h2>
            <p className="mt-1 text-xs text-slate-500">
              {forecast?.generated_at ? `Generated ${formatDate(forecast.generated_at)}` : "Forecast output from the backend model"}
            </p>
          </div>
          {forecast ? (
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="rounded-lg border border-white/10 px-3 py-2 text-slate-300">Model: {forecast.model_name}</span>
              <span className="rounded-lg border border-white/10 px-3 py-2 text-slate-300">Horizon: {forecast.forecast_horizon}h</span>
              {forecast.mae !== null && forecast.mae !== undefined ? (
                <span className="rounded-lg border border-white/10 px-3 py-2 text-slate-300">MAE: {formatNumber(forecast.mae)}</span>
              ) : null}
              {forecast.rmse !== null && forecast.rmse !== undefined ? (
                <span className="rounded-lg border border-white/10 px-3 py-2 text-slate-300">RMSE: {formatNumber(forecast.rmse)}</span>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="mt-5">
          <ForecastChart forecast={forecast} />
        </div>
        {forecast?.notes ? (
          <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-200">
            {forecast.notes}
          </p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">Schedule Run History</h2>
            <p className="mt-1 text-xs text-slate-500">Saved backend runs for the selected project</p>
          </div>
          <span className="text-xs text-slate-400">{runs.length} run(s)</span>
        </div>

        {runsLoading ? (
          <p className="mt-5 text-sm text-slate-500">Loading schedule history...</p>
        ) : runs.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">
            No schedule runs have been recorded for this project yet.
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-xs">
              <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-3 font-semibold">Run</th>
                  <th className="px-3 py-3 font-semibold">Name</th>
                  <th className="px-3 py-3 font-semibold">Created</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {runs.map((run) => (
                  <tr key={run.schedule_run_id} className={String(run.schedule_run_id) === selectedRunId ? "bg-emerald-500/[0.05]" : ""}>
                    <td className="px-3 py-3 font-mono text-slate-300">#{run.schedule_run_id}</td>
                    <td className="px-3 py-3 text-slate-200">{run.run_name || "Unnamed run"}</td>
                    <td className="px-3 py-3 text-slate-400">{formatDate(run.created_at || run.started_at)}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-md border px-2 py-1 text-[10px] font-semibold uppercase ${statusClass(run.status)}`}>
                        {run.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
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
                        className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-semibold text-emerald-300 hover:border-emerald-500/40"
                      >
                        View Results
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedRunId ? (
        <>
          <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Run Results {selectedRun ? `· #${selectedRun.schedule_run_id}` : `· #${selectedRunId}`}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedRun?.run_name || "Schedule run"} · {formatDate(runStatus?.completed_at || selectedRun?.completed_at)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-lg border px-3 py-2 text-[10px] font-semibold uppercase ${statusClass(runStatus?.status || selectedRun?.status)}`}>
                  {runStatus?.status || selectedRun?.status || "Unknown"}
                </span>
                <button
                  type="button"
                  onClick={() => setResultsRefreshKey((value) => value + 1)}
                  disabled={resultsLoading}
                  className={buttonSecondary}
                >
                  {resultsLoading ? "Refreshing..." : "Refresh Results"}
                </button>
                <button
                  type="button"
                  onClick={() => void exportSchedule()}
                  disabled={exportBusy || runStatus?.status !== "completed"}
                  className={buttonSecondary}
                >
                  {exportBusy ? "Preparing CSV..." : "Export Optimized CSV"}
                </button>
                <button
                  type="button"
                  onClick={exportEvaluationSummary}
                  disabled={resultsLoading || runStatus?.status !== "completed"}
                  className={buttonSecondary}
                >
                  Export Evaluation CSV
                </button>
              </div>
            </div>

            {resultsLoading ? (
              <p className="mt-5 text-sm text-slate-500">Loading saved results...</p>
            ) : null}
            {runStatus?.status === "failed" || selectedRun?.status === "failed" ? (
              <p className="mt-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs leading-5 text-red-200">
                {runStatus?.error_message || selectedRun?.error_message || "The backend marked this run as failed."}
              </p>
            ) : null}
            {resultsWarning ? (
              <p className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-200">
                {resultsWarning}
              </p>
            ) : null}

            {evaluation ? (
              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
                <MetricCard label="Estimated Cost" value={runDetails?.estimated_cost_usd ?? selectedRun?.estimated_cost_usd} unit="USD" />
                <MetricCard label="Baseline Peak Load" value={evaluation.baseline_peak_load_kw} unit="kW" />
                <MetricCard label="Optimized Peak Load" value={evaluation.optimized_peak_load_kw} unit="kW" />
                <MetricCard label="Average Waiting Time" value={evaluation.average_waiting_time_hrs} unit="hrs" />
                <MetricCard label="Deadline Success" value={evaluation.deadline_success_rate_pct} unit="%" />
                <MetricCard label="Unmet Energy" value={evaluation.unmet_energy_kwh} unit="kWh" />
              </div>
            ) : !resultsLoading && runStatus?.status === "completed" ? (
              <div className="mt-5 rounded-xl border border-white/10 bg-[#0B110E] p-4 text-xs text-slate-500">
                Evaluation metrics are not available for this run.
              </div>
            ) : null}
          </section>

          {runDetails?.input_snapshot ? (
            <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 sm:p-6">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">Run Configuration Snapshot</h2>
                  <p className="mt-1 text-xs text-slate-500">The exact configuration values recorded when this schedule was executed.</p>
                </div>
                <span className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Site config #{runDetails.input_snapshot.site_configuration_id ?? "—"}
                </span>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <MetricCard label="Site Power Limit" value={runDetails.input_snapshot.site_power_limit_kw} unit="kW" />
                <MetricCard label="Scheduling Interval" value={runDetails.input_snapshot.slot_hours} unit="hours" />
                <MetricCard label="EV Sessions" value={runDetails.input_snapshot.session_count} unit="sessions" />
                <MetricCard label="Peak Rate Value" value={runDetails.input_snapshot.peak_rate} unit="per kWh" />
                <MetricCard label="Off-Peak Rate Value" value={runDetails.input_snapshot.off_peak_rate} unit="per kWh" />
                <MetricCard label="Total Optimized Power" value={runDetails.total_optimized_power_kw} unit="kW" />
              </div>
            </section>
          ) : null}

          <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 sm:p-6">
            <div>
              <h2 className="text-base font-semibold text-white">Scheduling Strategy Comparison</h2>
              <p className="mt-1 text-xs text-slate-500">Baseline, FCFS, Equal-Share and optimized results returned by the evaluation API</p>
            </div>
            {comparisonRows.length ? (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-500">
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
                      <tr key={row.key} className={row.key === "Optimized" ? "bg-emerald-500/[0.06]" : ""}>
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
              <p className="mt-5 rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-500">
                Comparison data is not available for the selected run.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Charging Allocation Schedule</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {allocations?.total_allocations ?? 0} stored allocation slot(s)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {([
                  ["optimized", "Optimized"],
                  ["fcfs", "FCFS"],
                  ["equal_share", "Equal Share"],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAllocationTab(value)}
                    className={`rounded-lg border px-3 py-2 text-[11px] font-semibold transition ${
                      allocationTab === value
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : "border-white/10 text-slate-400 hover:border-white/20"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {currentAllocations.length ? (
              <div className="mt-5 max-h-[430px] overflow-auto rounded-xl border border-white/[0.06]">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="sticky top-0 bg-[#101714] text-[10px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-3">Session</th>
                      <th className="px-3 py-3">Slot</th>
                      <th className="px-3 py-3">Start</th>
                      <th className="px-3 py-3">End</th>
                      <th className="px-3 py-3">Power (kW)</th>
                      <th className="px-3 py-3">Energy (kWh)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {currentAllocations.map((allocation) => (
                      <tr key={allocation.allocation_id}>
                        <td className="px-3 py-3 font-mono text-slate-300">#{allocation.session_id}</td>
                        <td className="px-3 py-3 text-slate-400">{allocation.slot_index + 1}</td>
                        <td className="px-3 py-3 text-slate-300">{formatDate(allocation.slot_start)}</td>
                        <td className="px-3 py-3 text-slate-300">{formatDate(allocation.slot_end)}</td>
                        <td className="px-3 py-3 text-emerald-300">{formatNumber(allocation.power_kw)}</td>
                        <td className="px-3 py-3 text-slate-300">{formatNumber(allocation.allocated_energy_kwh)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-5 rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-500">
                No {allocationTab.replace("_", " ")} allocations are available for this run.
              </p>
            )}
          </section>

          <AggregateLoadChart
            allocations={currentAllocations}
            sitePowerLimit={runDetails?.input_snapshot?.site_power_limit_kw}
            strategyLabel={allocationTab === "equal_share" ? "Equal Share" : allocationTab === "fcfs" ? "FCFS" : "Optimized"}
          />
        </>
      ) : null}

      <section className="rounded-2xl border border-amber-400/15 bg-amber-400/[0.04] p-5">
        <h2 className="text-sm font-semibold text-amber-200">Before running optimization</h2>
        <p className="mt-2 text-xs leading-6 text-slate-400">
          The selected project must have at least one active Site Configuration, saved EV Sessions and (optionally) active Electricity Tariffs. The backend pipeline reads these records from the database. If a prerequisite is missing, the backend returns a failed schedule run with an explanatory error.
        </p>
        <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
          <Link href="/ev-sessions" className="text-emerald-300 hover:text-emerald-200">Manage EV Sessions →</Link>
          <Link href="/site-configuration" className="text-emerald-300 hover:text-emerald-200">Configure Site & Tariffs →</Link>
          <Link href="/projects" className="text-emerald-300 hover:text-emerald-200">Manage Projects →</Link>
        </div>
      </section>
    </div>
  );
}
