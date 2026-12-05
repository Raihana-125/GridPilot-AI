"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { FormEvent } from "react";

type Project = {
  project_id: number;
  project_name: string;
};

type SiteConfiguration = {
  site_configuration_id: number;
  project_id: number;
  site_name: string;
  max_site_power_kw: number;
  max_grid_import_kw: number | null;
  time_slot_minutes: number;
  timezone: string;
  is_active: boolean;
  description: string | null;
};

type ElectricityTariff = {
  tariff_id: number;
  project_id: number;
  tariff_name: string;
  start_time: string;
  end_time: string;
  rate_per_kwh: number;
  currency: string;
  day_type: string;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean;
};

type SiteForm = {
  site_name: string;
  max_site_power_kw: string;
  max_grid_import_kw: string;
  time_slot_minutes: string;
  timezone: string;
  description: string;
  is_active: boolean;
};

type TariffForm = {
  tariff_name: string;
  start_time: string;
  end_time: string;
  rate_per_kwh: string;
  currency: string;
  day_type: string;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
};


const emptySite: SiteForm = {
  site_name: "",
  max_site_power_kw: "",
  max_grid_import_kw: "",
  time_slot_minutes: "60",
  timezone: "UTC",
  description: "",
  is_active: true,
};

const emptyTariff: TariffForm = {
  tariff_name: "",
  start_time: "00:00",
  end_time: "23:59",
  rate_per_kwh: "",
  currency: "USD",
  day_type: "all",
  valid_from: "",
  valid_until: "",
  is_active: true,
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#080D0B] px-4 py-3 text-sm text-white outline-none transition focus:border-emerald-500";

const labelClass =
  "mb-2 block text-xs font-semibold text-slate-300";

async function apiRequest<T>(
  url: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);

  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
  });

  const data =
    response.status === 204
      ? null
      : await response.json().catch(() => null);

  if (!response.ok) {
    const detail = data?.detail;

    const message = Array.isArray(detail)
      ? detail.map((item: { msg?: string }) => item.msg ?? "Validation error").join("; ")
      : typeof detail === "string"
        ? detail
        : `Request failed with status ${response.status}.`;

    throw new Error(message);
  }

  return data as T;
}

function normalizeSite(value: unknown): SiteConfiguration {
  const item = value as Record<string, unknown>;

  return {
    site_configuration_id: Number(item.site_configuration_id),
    project_id: Number(item.project_id),
    site_name: String(item.site_name),
    max_site_power_kw: Number(item.max_site_power_kw),
    max_grid_import_kw:
      item.max_grid_import_kw == null
        ? null
        : Number(item.max_grid_import_kw),
    time_slot_minutes: Number(item.time_slot_minutes),
    timezone: String(item.timezone),
    is_active: Boolean(item.is_active),
    description:
      item.description == null ? null : String(item.description),
  };
}

function normalizeTariff(value: unknown): ElectricityTariff {
  const item = value as Record<string, unknown>;

  return {
    tariff_id: Number(item.tariff_id),
    project_id: Number(item.project_id),
    tariff_name: String(item.tariff_name),
    start_time: String(item.start_time).slice(0, 5),
    end_time: String(item.end_time).slice(0, 5),
    rate_per_kwh: Number(item.rate_per_kwh),
    currency: String(item.currency),
    day_type: String(item.day_type),
    valid_from:
      item.valid_from == null ? null : String(item.valid_from),
    valid_until:
      item.valid_until == null ? null : String(item.valid_until),
    is_active: Boolean(item.is_active),
  };
}

async function fetchProjectResources(projectId: string) {
  const [siteData, tariffData] = await Promise.all([
    apiRequest<unknown[]>(
      `/api/projects/${projectId}/site-configurations`
    ),
    apiRequest<unknown[]>(
      `/api/projects/${projectId}/tariffs`
    ),
  ]);

  if (!Array.isArray(siteData) || !Array.isArray(tariffData)) {
    throw new Error("Invalid configuration data received from backend.");
  }

  return {
    sites: siteData.map(normalizeSite),
    tariffs: tariffData.map(normalizeTariff),
  };
}

export default function SiteConfigurationPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [sites, setSites] = useState<SiteConfiguration[]>([]);
  const [tariffs, setTariffs] = useState<ElectricityTariff[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [activeTab, setActiveTab] = useState<"site" | "tariff">("site");

  const [siteForm, setSiteForm] = useState<SiteForm>(emptySite);
  const [tariffForm, setTariffForm] = useState<TariffForm>(emptyTariff);

  const [editingSiteId, setEditingSiteId] = useState<number | null>(null);
  const [editingTariffId, setEditingTariffId] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProjects() {
      try {
        const data = await apiRequest<Project[]>("/api/projects");

        if (!Array.isArray(data)) {
          throw new Error("Invalid project list received.");
        }

        if (!active) return;

        setProjects(data);

        setSelectedProjectId((current) => {
          if (data.some((project) =>
            String(project.project_id) === current
          )) {
            return current;
          }

          return data.length
            ? String(data[0].project_id)
            : "";
        });
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load projects."
          );
        }
      } finally {
        if (active) setLoaded(true);
      }
    }

    void loadProjects();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded || !selectedProjectId) return;

    let active = true;

    fetchProjectResources(selectedProjectId)
      .then((data) => {
        if (!active) return;
        setSites(data.sites);
        setTariffs(data.tariffs);
        setError("");
      })
      .catch((err) => {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load project configurations."
        );
      });

    return () => {
      active = false;
    };
  }, [loaded, selectedProjectId]);

  const selectedProject = useMemo(
    () => projects.find(
      (p) => String(p.project_id) === selectedProjectId
    ),
    [projects, selectedProjectId]
  );

  const projectSites = useMemo(
    () => sites.filter(
      (item) => String(item.project_id) === selectedProjectId
    ),
    [sites, selectedProjectId]
  );

  const projectTariffs = useMemo(
    () => tariffs.filter(
      (item) => String(item.project_id) === selectedProjectId
    ),
    [tariffs, selectedProjectId]
  );

  async function refreshResources() {
    if (!selectedProjectId) return;

    const data = await fetchProjectResources(selectedProjectId);
    setSites(data.sites);
    setTariffs(data.tariffs);
  }

  function resetSiteForm() {
    setSiteForm(emptySite);
    setEditingSiteId(null);
    setError("");
  }

  function resetTariffForm() {
    setTariffForm(emptyTariff);
    setEditingTariffId(null);
    setError("");
  }

  async function handleSiteSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!selectedProject) {
      setError("Please select a project first.");
      return;
    }

    const power = Number(siteForm.max_site_power_kw);
    const gridPower = siteForm.max_grid_import_kw.trim()
      ? Number(siteForm.max_grid_import_kw)
      : null;
    const slot = Number(siteForm.time_slot_minutes);

    if (
      siteForm.site_name.trim().length < 2 ||
      !Number.isFinite(power) ||
      power <= 0
    ) {
      setError("Enter a valid site name and maximum site power.");
      return;
    }

    if (
      gridPower !== null &&
      (!Number.isFinite(gridPower) || gridPower <= 0)
    ) {
      setError("Maximum grid import must be a positive number.");
      return;
    }

    if (!Number.isInteger(slot) || slot <= 0 || slot > 1440) {
      setError("Time slot must be between 1 and 1440 minutes.");
      return;
    }

    const payload = {
      site_name: siteForm.site_name.trim(),
      max_site_power_kw: power,
      ...(gridPower !== null
        ? { max_grid_import_kw: gridPower }
        : {}),
      time_slot_minutes: slot,
      timezone: siteForm.timezone.trim() || "UTC",
      ...(siteForm.description.trim()
        ? { description: siteForm.description.trim() }
        : {}),
      is_active: siteForm.is_active,
    };

    const projectId = selectedProjectId;
    const editingId = editingSiteId;

    try {
      await apiRequest(
        editingId !== null
          ? `/api/projects/${projectId}/site-configurations/${editingId}`
          : `/api/projects/${projectId}/site-configurations`,
        {
          method: editingId !== null ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        }
      );

      resetSiteForm();

      try {
        await refreshResources();
      } catch {
        setError("Saved successfully, but refreshing the list failed.");
      }

      setNotice(
        editingId !== null
          ? "Site configuration updated."
          : "Site configuration created."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save site configuration."
      );
    }
  }

  function editSite(item: SiteConfiguration) {
    setSelectedProjectId(String(item.project_id));

    setSiteForm({
      site_name: item.site_name,
      max_site_power_kw: String(item.max_site_power_kw),
      max_grid_import_kw:
        item.max_grid_import_kw === null
          ? ""
          : String(item.max_grid_import_kw),
      time_slot_minutes: String(item.time_slot_minutes),
      timezone: item.timezone,
      description: item.description ?? "",
      is_active: item.is_active,
    });

    setEditingSiteId(item.site_configuration_id);
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteSite(id: number) {
    if (!window.confirm("Delete this site configuration?")) return;
    if (!selectedProjectId) return;

    setError("");
    setNotice("");

    try {
      await apiRequest(
        `/api/projects/${selectedProjectId}/site-configurations/${id}`,
        { method: "DELETE" }
      );

      if (editingSiteId === id) resetSiteForm();

      await refreshResources();
      setNotice("Site configuration deleted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete site configuration."
      );
    }
  }

  async function handleTariffSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!selectedProject) {
      setError("Please select a project first.");
      return;
    }

    const rate = Number(tariffForm.rate_per_kwh);
    const currency = tariffForm.currency.trim().toUpperCase();

    if (
      tariffForm.tariff_name.trim().length < 2 ||
      !Number.isFinite(rate) ||
      rate < 0
    ) {
      setError("Enter a valid tariff name and rate.");
      return;
    }

    if (currency.length !== 3) {
      setError("Currency must contain exactly 3 letters.");
      return;
    }

    if (
      tariffForm.valid_from &&
      tariffForm.valid_until &&
      tariffForm.valid_until < tariffForm.valid_from
    ) {
      setError("Valid Until cannot be earlier than Valid From.");
      return;
    }

    const payload = {
      tariff_name: tariffForm.tariff_name.trim(),
      start_time: tariffForm.start_time,
      end_time: tariffForm.end_time,
      rate_per_kwh: rate,
      currency,
      day_type: tariffForm.day_type,
      valid_from: tariffForm.valid_from || null,
      valid_until: tariffForm.valid_until || null,
      is_active: tariffForm.is_active,
    };

    const projectId = selectedProjectId;
    const editingId = editingTariffId;

    try {
      await apiRequest(
        editingId !== null
          ? `/api/projects/${projectId}/tariffs/${editingId}`
          : `/api/projects/${projectId}/tariffs`,
        {
          method: editingId !== null ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        }
      );

      resetTariffForm();

      try {
        await refreshResources();
      } catch {
        setError("Saved successfully, but refreshing the list failed.");
      }

      setNotice(
        editingId !== null
          ? "Electricity tariff updated."
          : "Electricity tariff created."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save electricity tariff."
      );
    }
  }

  function editTariff(item: ElectricityTariff) {
    setSelectedProjectId(String(item.project_id));

    setTariffForm({
      tariff_name: item.tariff_name,
      start_time: item.start_time,
      end_time: item.end_time,
      rate_per_kwh: String(item.rate_per_kwh),
      currency: item.currency,
      day_type: item.day_type,
      valid_from: item.valid_from ?? "",
      valid_until: item.valid_until ?? "",
      is_active: item.is_active,
    });

    setEditingTariffId(item.tariff_id);
    setActiveTab("tariff");
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteTariff(id: number) {
    if (!window.confirm("Delete this electricity tariff?")) return;
    if (!selectedProjectId) return;

    setError("");
    setNotice("");

    try {
      await apiRequest(
        `/api/projects/${selectedProjectId}/tariffs/${id}`,
        { method: "DELETE" }
      );

      if (editingTariffId === id) resetTariffForm();

      await refreshResources();
      setNotice("Electricity tariff deleted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete electricity tariff."
      );
    }
  }

  if (!loaded) {
    return (
      <main className="p-10 text-center text-slate-400">
        Loading configuration...
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

      <div className="mb-8">
        <p className="text-xs font-bold tracking-[2px] text-emerald-400">
          GRIDPILOT AI / WORKSPACE
        </p>
        <h1 className="mt-3 text-3xl font-bold text-white">
          Site Configuration
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Configure charging site capacity, time slots and electricity tariffs.
        </p>
      </div>

      <section className="mb-7 rounded-2xl border border-white/10 bg-[#101714] p-5">
        <label className={labelClass}>Select Project</label>

        {projects.length > 0 ? (
          <select
            value={selectedProjectId}
            onChange={(e) => {
              setSelectedProjectId(e.target.value);
              resetSiteForm();
              resetTariffForm();
              setNotice("");
            }}
            className={`${inputClass} max-w-xl`}
          >
            {projects.map((project) => (
              <option
                key={project.project_id}
                value={project.project_id}
                className="bg-[#101714]"
              >
                {project.project_name}
              </option>
            ))}
          </select>
        ) : (
          <div className="rounded-xl border border-dashed border-white/10 p-5">
            <p className="text-sm text-slate-300">
              No projects available. Create a project before configuring a site.
            </p>
            <Link
              href="/projects"
              className="mt-4 inline-flex rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-[#06130D]"
            >
              Go to Projects
            </Link>
          </div>
        )}

        {selectedProject && (
          <p className="mt-3 text-xs text-slate-500">
            Configuration belongs to: {selectedProject.project_name}
          </p>
        )}
      </section>

      <div className="mb-7 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab("site");
            resetTariffForm();
            setNotice("");
          }}
          className={`rounded-xl px-5 py-3 text-sm font-semibold transition ${
            activeTab === "site"
              ? "bg-emerald-500 text-[#06130D]"
              : "border border-white/10 bg-[#101714] text-slate-400 hover:text-white"
          }`}
        >
          Site Settings ({projectSites.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("tariff");
            resetSiteForm();
            setNotice("");
          }}
          className={`rounded-xl px-5 py-3 text-sm font-semibold transition ${
            activeTab === "tariff"
              ? "bg-emerald-500 text-[#06130D]"
              : "border border-white/10 bg-[#101714] text-slate-400 hover:text-white"
          }`}
        >
          Electricity Tariffs ({projectTariffs.length})
        </button>
      </div>

      {notice && (
        <div className="mb-5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-400">
          {notice}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {!selectedProject ? null : activeTab === "site" ? (
        <>
          <section className="mb-8 rounded-2xl border border-white/10 bg-[#101714] p-5 sm:p-7">
            <h2 className="text-lg font-semibold text-white">
              {editingSiteId !== null
                ? "Edit Site Configuration"
                : "Add New Site Configuration"}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Configure the charging station capacity and operating settings.
            </p>

            <form onSubmit={handleSiteSubmit} className="mt-6 grid gap-5 md:grid-cols-2">

              <div>
                <label className={labelClass}>Site Name *</label>
                <input
                  required
                  maxLength={150}
                  value={siteForm.site_name}
                  onChange={(e) => setSiteForm({...siteForm, site_name: e.target.value})}
                  placeholder="e.g. Main Charging Station"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Maximum Site Power (kW) *</label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={siteForm.max_site_power_kw}
                  onChange={(e) => setSiteForm({...siteForm, max_site_power_kw: e.target.value})}
                  placeholder="e.g. 100"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Maximum Grid Import (kW)</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={siteForm.max_grid_import_kw}
                  onChange={(e) => setSiteForm({...siteForm, max_grid_import_kw: e.target.value})}
                  placeholder="Optional"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Time Slot (Minutes) *</label>
                <select
                  value={siteForm.time_slot_minutes}
                  onChange={(e) => setSiteForm({...siteForm, time_slot_minutes: e.target.value})}
                  className={inputClass}
                >
                  <option value="15">15 Minutes</option>
                  <option value="30">30 Minutes</option>
                  <option value="60">60 Minutes</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Timezone</label>
                <input
                  value={siteForm.timezone}
                  onChange={(e) => setSiteForm({...siteForm, timezone: e.target.value})}
                  placeholder="e.g. Asia/Dhaka"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Description</label>
                <input
                  value={siteForm.description}
                  onChange={(e) => setSiteForm({...siteForm, description: e.target.value})}
                  placeholder="Optional site description"
                  className={inputClass}
                />
              </div>

              <label className="flex items-center gap-3 text-sm text-slate-300 md:col-span-2">
                <input
                  type="checkbox"
                  checked={siteForm.is_active}
                  onChange={(e) => setSiteForm({...siteForm, is_active: e.target.checked})}
                  className="h-4 w-4 accent-emerald-500"
                />
                Active site configuration
              </label>

              <div className="flex flex-wrap gap-3 md:col-span-2">
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-[#06130D] hover:bg-emerald-400"
                >
                  {editingSiteId !== null ? "Save Changes" : "+ Add Site"}
                </button>

                {editingSiteId !== null && (
                  <button
                    type="button"
                    onClick={resetSiteForm}
                    className="rounded-xl border border-white/10 px-5 py-3 text-sm text-slate-300"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                Configured Sites
              </h2>
              <span className="text-xs text-slate-500">
                {projectSites.length} site(s)
              </span>
            </div>

            {projectSites.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-[#101714] px-5 py-14 text-center">
                <h3 className="text-lg font-semibold text-white">
                  No site configuration yet
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  Add your first charging site using the form above.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {projectSites.map((item) => (
                  <article
                    key={item.site_configuration_id}
                    className="rounded-2xl border border-white/10 bg-[#101714] p-5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-semibold text-white">
                        {item.site_name}
                      </h3>
                      <span className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                        item.is_active
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-slate-500/10 text-slate-400"
                      }`}>
                        {item.is_active ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </div>

                    <div className="mt-5 space-y-3 border-t border-white/10 pt-4 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Site Power</span>
                        <span className="text-slate-200">{item.max_site_power_kw} kW</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Grid Import</span>
                        <span className="text-slate-200">
                          {item.max_grid_import_kw ?? "Not set"}
                          {item.max_grid_import_kw !== null ? " kW" : ""}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Time Slot</span>
                        <span className="text-slate-200">{item.time_slot_minutes} min</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Timezone</span>
                        <span className="text-slate-200">{item.timezone}</span>
                      </div>
                    </div>

                    {item.description && (
                      <p className="mt-3 text-xs text-slate-500">
                        {item.description}
                      </p>
                    )}

                    <div className="mt-5 flex gap-3">
                      <button
                        type="button"
                        onClick={() => editSite(item)}
                        className="flex-1 rounded-lg border border-white/10 py-2.5 text-xs font-semibold text-slate-300 hover:border-emerald-500 hover:text-emerald-400"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSite(item.site_configuration_id)}
                        className="flex-1 rounded-lg border border-red-500/20 py-2.5 text-xs font-semibold text-red-400 hover:bg-red-500/10"
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          <section className="mb-8 rounded-2xl border border-white/10 bg-[#101714] p-5 sm:p-7">
            <h2 className="text-lg font-semibold text-white">
              {editingTariffId !== null
                ? "Edit Electricity Tariff"
                : "Add Electricity Tariff"}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Define time-based electricity rates for the selected project.
            </p>

            <form onSubmit={handleTariffSubmit} className="mt-6 grid gap-5 md:grid-cols-2">

              <div>
                <label className={labelClass}>Tariff Name *</label>
                <input
                  required
                  maxLength={100}
                  value={tariffForm.tariff_name}
                  onChange={(e) => setTariffForm({...tariffForm, tariff_name: e.target.value})}
                  placeholder="e.g. Peak Hours"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Rate per kWh *</label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.000001"
                  value={tariffForm.rate_per_kwh}
                  onChange={(e) => setTariffForm({...tariffForm, rate_per_kwh: e.target.value})}
                  placeholder="e.g. 0.15"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Start Time *</label>
                <input
                  required
                  type="time"
                  value={tariffForm.start_time}
                  onChange={(e) => setTariffForm({...tariffForm, start_time: e.target.value})}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>End Time *</label>
                <input
                  required
                  type="time"
                  value={tariffForm.end_time}
                  onChange={(e) => setTariffForm({...tariffForm, end_time: e.target.value})}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Currency</label>
                <input
                  required
                  minLength={3}
                  maxLength={3}
                  value={tariffForm.currency}
                  onChange={(e) => setTariffForm({...tariffForm, currency: e.target.value.toUpperCase().slice(0, 3)})}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Day Type</label>
                <select
                  value={tariffForm.day_type}
                  onChange={(e) => setTariffForm({...tariffForm, day_type: e.target.value})}
                  className={inputClass}
                >
                  <option value="all">All Days</option>
                  <option value="weekday">Weekdays</option>
                  <option value="weekend">Weekends</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Valid From</label>
                <input
                  type="date"
                  value={tariffForm.valid_from}
                  onChange={(e) => setTariffForm({...tariffForm, valid_from: e.target.value})}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Valid Until</label>
                <input
                  type="date"
                  value={tariffForm.valid_until}
                  onChange={(e) => setTariffForm({...tariffForm, valid_until: e.target.value})}
                  className={inputClass}
                />
              </div>

              <label className="flex items-center gap-3 text-sm text-slate-300 md:col-span-2">
                <input
                  type="checkbox"
                  checked={tariffForm.is_active}
                  onChange={(e) => setTariffForm({...tariffForm, is_active: e.target.checked})}
                  className="h-4 w-4 accent-emerald-500"
                />
                Active tariff
              </label>

              <div className="flex flex-wrap gap-3 md:col-span-2">
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-[#06130D] hover:bg-emerald-400"
                >
                  {editingTariffId !== null ? "Save Changes" : "+ Add Tariff"}
                </button>

                {editingTariffId !== null && (
                  <button
                    type="button"
                    onClick={resetTariffForm}
                    className="rounded-xl border border-white/10 px-5 py-3 text-sm text-slate-300"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                Electricity Tariffs
              </h2>
              <span className="text-xs text-slate-500">
                {projectTariffs.length} tariff(s)
              </span>
            </div>

            {projectTariffs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-[#101714] px-5 py-14 text-center">
                <h3 className="text-lg font-semibold text-white">
                  No electricity tariffs yet
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  Add your first electricity tariff using the form above.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#101714]">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="border-b border-white/10 bg-white/[0.03] text-xs text-slate-400">
                    <tr>
                      <th className="px-5 py-4">Tariff</th>
                      <th className="px-5 py-4">Time</th>
                      <th className="px-5 py-4">Rate / kWh</th>
                      <th className="px-5 py-4">Day Type</th>
                      <th className="px-5 py-4">Validity</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {projectTariffs.map((item) => (
                      <tr key={item.tariff_id} className="text-slate-300">
                        <td className="px-5 py-4 font-medium text-white">
                          {item.tariff_name}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {item.start_time} – {item.end_time}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {item.rate_per_kwh} {item.currency}
                        </td>
                        <td className="px-5 py-4">{item.day_type}</td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {item.valid_from || "Any"} – {item.valid_until || "Open"}
                        </td>
                        <td className="px-5 py-4">
                          <span className={item.is_active ? "text-emerald-400" : "text-slate-500"}>
                            {item.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => editTariff(item)}
                              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTariff(item.tariff_id)}
                              className="text-xs font-semibold text-red-400 hover:text-red-300"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <p className="mt-8 text-center text-[11px] text-slate-600">
        Live Backend Mode · Data managed by GridPilot API.
      </p>
    </main>
  );
}
