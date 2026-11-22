"use client";

import { useState } from "react";
import type { FormEvent } from "react";

type EVSession = {
  session_id: number;
  project_id: number;
  created_by_user_id: number;
  arrival_time: string;
  departure_time: string;
  required_energy_kwh: string | number;
  max_charging_power_kw: string | number;
  source: string;
  created_at: string;
};

function getErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "detail" in payload) {
    const detail = (payload as { detail?: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((item) =>
          item && typeof item === "object" && "msg" in item
            ? String((item as { msg?: unknown }).msg || "Invalid input")
            : "Invalid input"
        )
        .join(" ");
    }
  }
  return fallback;
}

function parseProjectId(value: string): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function toUtcISOString(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Please enter valid arrival and departure times.");
  }
  return date.toISOString();
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#0B110E] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10";

const buttonClass =
  "rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-[#06130D] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50";

export default function EVSessionManager() {
  const [projectId, setProjectId] = useState("");
  const [sessions, setSessions] = useState<EVSession[]>([]);

  const [arrivalTime, setArrivalTime] = useState("");
  const [departureTime, setDepartureTime] = useState("");
  const [requiredEnergy, setRequiredEnergy] = useState("");
  const [maxPower, setMaxPower] = useState("");

  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);

  const [loadError, setLoadError] = useState("");
  const [createError, setCreateError] = useState("");
  const [csvError, setCsvError] = useState("");
  const [loadMessage, setLoadMessage] = useState("");
  const [createMessage, setCreateMessage] = useState("");
  const [csvMessage, setCsvMessage] = useState("");

  async function requestSessions(id: number) {
    const response = await fetch(`/api/projects/${id}/sessions`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    const data: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        getErrorMessage(data, "Unable to retrieve EV sessions. Check the Project ID and sign-in status.")
      );
    }
    if (!Array.isArray(data)) {
      throw new Error("The backend returned an invalid EV session list.");
    }

    setSessions(data as EVSession[]);
    setLoadMessage(`${data.length} EV session(s) loaded.`);
  }

  async function handleLoadSessions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoadError("");
    setLoadMessage("");

    const id = parseProjectId(projectId);
    if (!id) {
      setLoadError("Enter a valid positive Project ID.");
      return;
    }

    setLoadingSessions(true);
    try {
      await requestSessions(id);
    } catch (error) {
      setSessions([]);
      setLoadError(error instanceof Error ? error.message : "Unable to load EV sessions.");
    } finally {
      setLoadingSessions(false);
    }
  }

  async function handleCreateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError("");
    setCreateMessage("");

    const id = parseProjectId(projectId);
    if (!id) {
      setCreateError("Enter a valid positive Project ID first.");
      return;
    }

    const energy = Number(requiredEnergy);
    const power = Number(maxPower);
    const arrival = new Date(arrivalTime);
    const departure = new Date(departureTime);

    if (!arrivalTime || !departureTime || Number.isNaN(arrival.getTime()) || Number.isNaN(departure.getTime())) {
      setCreateError("Please provide valid arrival and departure times.");
      return;
    }
    if (departure <= arrival) {
      setCreateError("Departure time must be after arrival time.");
      return;
    }
    if (!Number.isFinite(energy) || energy <= 0 || !Number.isFinite(power) || power <= 0) {
      setCreateError("Required energy and maximum charging power must be greater than zero.");
      return;
    }

    const durationHours = (departure.getTime() - arrival.getTime()) / 3600000;
    if (energy > power * durationHours) {
      setCreateError("Required energy exceeds the maximum energy available during the charging window.");
      return;
    }

    setCreatingSession(true);
    try {
      const response = await fetch(`/api/projects/${id}/sessions`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          arrival_time: toUtcISOString(arrivalTime),
          departure_time: toUtcISOString(departureTime),
          required_energy_kwh: energy,
          max_charging_power_kw: power,
        }),
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(getErrorMessage(data, "Unable to create EV session."));
      }

      setCreateMessage("EV session created successfully.");
      setArrivalTime("");
      setDepartureTime("");
      setRequiredEnergy("");
      setMaxPower("");
      try {
        await requestSessions(id);
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : "Session created, but list refresh failed.");
      }
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "Unable to create EV session.");
    } finally {
      setCreatingSession(false);
    }
  }

  async function handleCsvImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCsvError("");
    setCsvMessage("");

    const id = parseProjectId(projectId);
    if (!id) {
      setCsvError("Enter a valid positive Project ID first.");
      return;
    }
    if (!csvFile) {
      setCsvError("Choose a CSV file to upload.");
      return;
    }
    if (!csvFile.name.toLowerCase().endsWith(".csv")) {
      setCsvError("Please choose a .csv file.");
      return;
    }
    if (csvFile.size > 5 * 1024 * 1024) {
      setCsvError("CSV file must be smaller than 5 MB.");
      return;
    }

    setImportingCsv(true);
    try {
      const formData = new FormData();
      formData.append("file", csvFile);

      const response = await fetch(`/api/projects/${id}/sessions/import-csv`, {
        method: "POST",
        credentials: "same-origin",
        body: formData,
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(getErrorMessage(data, "CSV import failed."));
      }

      const result = data as { inserted_rows?: number; message?: string };
      setCsvMessage(
        result.message || `CSV imported successfully. Rows inserted: ${result.inserted_rows ?? "unknown"}.`
      );
      try {
        await requestSessions(id);
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : "CSV imported, but list refresh failed.");
      }
    } catch (error) {
      setCsvError(error instanceof Error ? error.message : "CSV import failed.");
    } finally {
      setImportingCsv(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[2px] text-emerald-400">
          Pages / EV Sessions
        </p>
        <h1 className="mt-2 text-3xl font-bold text-white">EV Session Management</h1>
        <p className="mt-2 text-sm text-slate-400">
          Create, view and import EV charging sessions using the existing backend endpoints.
        </p>
      </div>

      <section className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.05] p-5">
        <h2 className="text-sm font-semibold text-amber-300">Existing Project ID Required</h2>
        <p className="mt-2 text-xs leading-6 text-slate-400">
          The backend only provides EV session operations for an existing project owned by your account.
          Project creation is not available in the reviewed backend routes, so this page will not create a Project ID.
        </p>
        <label className="mt-4 block max-w-sm text-xs font-semibold text-slate-300">
          Project ID
          <input
            type="number"
            min="1"
            step="1"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            placeholder="Enter your existing project_id"
            className={inputClass}
          />
        </label>
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-white">Create EV Session</h2>
          <p className="mt-1 text-xs text-slate-500">Manual session creation for the selected Project ID.</p>
        </div>

        <form onSubmit={handleCreateSession} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-300">
              Arrival Time
              <input type="datetime-local" value={arrivalTime} onChange={(event) => setArrivalTime(event.target.value)} className={inputClass} required />
            </label>
            <label className="block text-xs font-semibold text-slate-300">
              Departure Time
              <input type="datetime-local" value={departureTime} onChange={(event) => setDepartureTime(event.target.value)} className={inputClass} required />
            </label>
            <label className="block text-xs font-semibold text-slate-300">
              Required Energy (kWh)
              <input type="number" min="0.01" step="any" value={requiredEnergy} onChange={(event) => setRequiredEnergy(event.target.value)} placeholder="e.g. 30" className={inputClass} required />
            </label>
            <label className="block text-xs font-semibold text-slate-300">
              Maximum Charging Power (kW)
              <input type="number" min="0.01" step="any" value={maxPower} onChange={(event) => setMaxPower(event.target.value)} placeholder="e.g. 11" className={inputClass} required />
            </label>
          </div>
          {createError && <p role="alert" className="text-xs text-red-300">{createError}</p>}
          {createMessage && <p role="status" className="text-xs text-emerald-400">{createMessage}</p>}
          <button type="submit" disabled={creatingSession} className={buttonClass}>
            {creatingSession ? "Creating Session..." : "Create EV Session"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-white">View EV Sessions</h2>
          <p className="mt-1 text-xs text-slate-500">Retrieve sessions belonging to the entered Project ID.</p>
        </div>

        <form id="load-sessions-form" onSubmit={handleLoadSessions}>
          <button type="submit" disabled={loadingSessions} className={buttonClass}>
            {loadingSessions ? "Loading Sessions..." : "Load / Refresh Sessions"}
          </button>
        </form>
        {loadError && <p role="alert" className="mt-4 text-xs text-red-300">{loadError}</p>}
        {loadMessage && <p role="status" className="mt-4 text-xs text-emerald-400">{loadMessage}</p>}

        <div className="mt-5 overflow-x-auto rounded-xl border border-white/[0.07]">
          <table className="min-w-[900px] w-full text-left text-xs">
            <thead className="bg-[#0D1310] text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Session ID</th>
                <th className="px-4 py-3 font-semibold">Arrival</th>
                <th className="px-4 py-3 font-semibold">Departure</th>
                <th className="px-4 py-3 font-semibold">Energy (kWh)</th>
                <th className="px-4 py-3 font-semibold">Max Power (kW)</th>
                <th className="px-4 py-3 font-semibold">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-slate-300">
              {sessions.map((session) => (
                <tr key={session.session_id}>
                  <td className="px-4 py-3 font-mono">{session.session_id}</td>
                  <td className="px-4 py-3">{formatDate(session.arrival_time)}</td>
                  <td className="px-4 py-3">{formatDate(session.departure_time)}</td>
                  <td className="px-4 py-3">{session.required_energy_kwh}</td>
                  <td className="px-4 py-3">{session.max_charging_power_kw}</td>
                  <td className="px-4 py-3 uppercase">{session.source}</td>
                </tr>
              ))}
              {sessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No sessions loaded. Enter a Project ID and load its sessions.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-white">Import EV Sessions CSV</h2>
          <p className="mt-1 text-xs text-slate-500">Upload a UTF-8 CSV file (maximum 5 MB).</p>
        </div>

        <div className="mb-5 rounded-xl border border-white/[0.07] bg-[#0D1310] p-4">
          <p className="text-xs font-semibold text-slate-300">Required CSV columns</p>
          <p className="mt-2 break-all font-mono text-[11px] leading-6 text-emerald-300">
            arrival_time, departure_time, required_energy_kwh, max_charging_power_kw
          </p>
          <p className="mt-2 text-[11px] leading-5 text-slate-500">
            Date-time values must include a timezone offset, for example +06:00 or Z.
          </p>
        </div>

        <form onSubmit={handleCsvImport} className="space-y-4">
          <label className="block text-xs font-semibold text-slate-300">
            Choose CSV File
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => setCsvFile(event.target.files?.[0] ?? null)}
              className="mt-2 block w-full rounded-xl border border-white/10 bg-[#0B110E] px-4 py-3 text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-500 file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#06130D]"
              required
            />
          </label>
          {csvFile && <p className="text-xs text-slate-400">Selected: {csvFile.name}</p>}
          {csvError && <p role="alert" className="text-xs text-red-300">{csvError}</p>}
          {csvMessage && <p role="status" className="text-xs text-emerald-400">{csvMessage}</p>}
          <button type="submit" disabled={importingCsv} className={buttonClass}>
            {importingCsv ? "Importing CSV..." : "Import CSV"}
          </button>
        </form>
      </section>
    </div>
  );
}
