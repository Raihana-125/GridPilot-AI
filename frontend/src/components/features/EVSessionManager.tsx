"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

type Project = {
  project_id: number;
  project_name: string;
};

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

type CSVValidation = {
  is_valid?: boolean;
  total_valid_rows?: number;
  total_invalid_rows?: number;
  errors?: unknown;
  message?: string;
};

function getErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "detail" in payload) {
    const detail = (payload as { detail?: unknown }).detail;

    if (typeof detail === "string") return detail;

    if (Array.isArray(detail)) {
      return detail.map((item) =>
        item && typeof item === "object" && "msg" in item
          ? String((item as { msg?: unknown }).msg)
          : String(item)
      ).join(" ");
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

function toDateTimeLocal(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const pad = (number: number) => String(number).padStart(2, "0");

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#0B110E] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10";

const buttonClass =
  "rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-[#06130D] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-emerald-500 hover:text-emerald-400 disabled:opacity-50";

export default function EVSessionManager() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");

  const [sessions, setSessions] = useState<EVSession[]>([]);

  const [arrivalTime, setArrivalTime] = useState("");
  const [departureTime, setDepartureTime] = useState("");
  const [requiredEnergy, setRequiredEnergy] = useState("");
  const [maxPower, setMaxPower] = useState("");

  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);

  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvInputKey, setCsvInputKey] = useState(0);
  const [csvValidation, setCsvValidation] = useState<CSVValidation | null>(null);
  const [validatedFile, setValidatedFile] = useState<File | null>(null);

  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const [deletingSessionId, setDeletingSessionId] = useState<number | null>(null);
  const [validatingCsv, setValidatingCsv] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);

  const [projectError, setProjectError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [createError, setCreateError] = useState("");
  const [csvError, setCsvError] = useState("");

  const [loadMessage, setLoadMessage] = useState("");
  const [createMessage, setCreateMessage] = useState("");
  const [csvMessage, setCsvMessage] = useState("");

  const selectedProject = projects.find(
    (project) => String(project.project_id) === projectId
  );

  const canImportCsv =
    csvFile !== null &&
    validatedFile === csvFile &&
    csvValidation?.is_valid === true &&
    Number(csvValidation.total_invalid_rows ?? 0) === 0;

  useEffect(() => {
    let active = true;

    async function loadProjects() {
      try {
        const response = await fetch("/api/projects", {
          method: "GET",
          cache: "no-store",
        });

        const data: unknown = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            getErrorMessage(data, "Unable to load projects.")
          );
        }

        if (!Array.isArray(data)) {
          throw new Error("Invalid project list received from backend.");
        }

        if (active) {
          setProjects(data as Project[]);
          setProjectError("");
        }
      } catch (error) {
        if (active) {
          setProjectError(
            error instanceof Error ? error.message : "Unable to load projects."
          );
        }
      } finally {
        if (active) setLoadingProjects(false);
      }
    }

    void loadProjects();

    return () => {
      active = false;
    };
  }, []);

  function resetSessionForm() {
    setEditingSessionId(null);
    setArrivalTime("");
    setDepartureTime("");
    setRequiredEnergy("");
    setMaxPower("");
    setCreateError("");
    setCreateMessage("");
  }

  async function requestSessions(id: number) {
    const response = await fetch(`/api/projects/${id}/sessions`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });

    const data: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        getErrorMessage(data, "Unable to retrieve EV sessions.")
      );
    }

    if (!Array.isArray(data)) {
      throw new Error("Invalid EV session list received from backend.");
    }

    setSessions(data as EVSession[]);
    setLoadMessage(`${data.length} EV session(s) loaded.`);
  }

  async function handleProjectChange(value: string) {
    setProjectId(value);
    setSessions([]);
    setLoadError("");
    setLoadMessage("");

    resetSessionForm();

    setCsvValidation(null);
    setValidatedFile(null);
    setCsvError("");
    setCsvMessage("");

    const id = parseProjectId(value);
    if (!id) return;

    setLoadingSessions(true);

    try {
      await requestSessions(id);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Unable to load sessions."
      );
    } finally {
      setLoadingSessions(false);
    }
  }

  async function handleLoadSessions() {
    const id = parseProjectId(projectId);

    if (!id) {
      setLoadError("Please select a project first.");
      return;
    }

    setLoadingSessions(true);
    setLoadError("");
    setLoadMessage("");

    try {
      await requestSessions(id);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Unable to load sessions."
      );
    } finally {
      setLoadingSessions(false);
    }
  }

  async function handleSaveSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setCreateError("");
    setCreateMessage("");

    const id = parseProjectId(projectId);

    if (!id) {
      setCreateError("Please select a project first.");
      return;
    }

    const energy = Number(requiredEnergy);
    const power = Number(maxPower);
    const arrival = new Date(arrivalTime);
    const departure = new Date(departureTime);

    if (
      !arrivalTime ||
      !departureTime ||
      Number.isNaN(arrival.getTime()) ||
      Number.isNaN(departure.getTime())
    ) {
      setCreateError("Please provide valid arrival and departure times.");
      return;
    }

    if (departure <= arrival) {
      setCreateError("Departure time must be after arrival time.");
      return;
    }

    if (
      !Number.isFinite(energy) ||
      energy <= 0 ||
      !Number.isFinite(power) ||
      power <= 0
    ) {
      setCreateError("Energy and charging power must be greater than zero.");
      return;
    }

    const durationHours =
      (departure.getTime() - arrival.getTime()) / 3600000;

    if (energy > power * durationHours) {
      setCreateError(
        "Required energy exceeds the maximum available charging energy."
      );
      return;
    }

    const isEditing = editingSessionId !== null;

    const payload = {
      arrival_time: toUtcISOString(arrivalTime),
      departure_time: toUtcISOString(departureTime),
      required_energy_kwh: energy,
      max_charging_power_kw: power,
    };

    setSavingSession(true);

    try {
      const response = await fetch(
        isEditing
          ? `/api/projects/${id}/sessions/${editingSessionId}`
          : `/api/projects/${id}/sessions`,
        {
          method: isEditing ? "PATCH" : "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to save EV session.")
        );
      }

      setCreateMessage(
        isEditing
          ? "EV session updated successfully."
          : "EV session created successfully."
      );

      resetSessionForm();

      try {
        await requestSessions(id);
      } catch (error) {
        setLoadError(
          error instanceof Error
            ? error.message
            : "Saved successfully, but session refresh failed."
        );
      }
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : "Unable to save EV session."
      );
    } finally {
      setSavingSession(false);
    }
  }

  function handleEditSession(session: EVSession) {
    setEditingSessionId(session.session_id);
    setArrivalTime(toDateTimeLocal(session.arrival_time));
    setDepartureTime(toDateTimeLocal(session.departure_time));
    setRequiredEnergy(String(session.required_energy_kwh));
    setMaxPower(String(session.max_charging_power_kw));

    setCreateError("");
    setCreateMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDeleteSession(session: EVSession) {
    const confirmed = window.confirm(
      `Delete EV Session #${session.session_id}? This action cannot be undone.`
    );

    if (!confirmed) return;

    const id = parseProjectId(projectId);
    if (!id) return;

    setDeletingSessionId(session.session_id);
    setLoadError("");

    try {
      const response = await fetch(
        `/api/projects/${id}/sessions/${session.session_id}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        }
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to delete EV session.")
        );
      }

      if (editingSessionId === session.session_id) {
        resetSessionForm();
      }

      setSessions((current) =>
        current.filter((item) => item.session_id !== session.session_id)
      );

      setLoadMessage("EV session deleted successfully.");

      try {
        await requestSessions(id);
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Session refresh failed."
        );
      }
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Unable to delete session."
      );
    } finally {
      setDeletingSessionId(null);
    }
  }

  function validateCsvFile(file: File): string | null {
    if (!file.name.toLowerCase().endsWith(".csv")) {
      return "Please choose a .csv file.";
    }

    if (file.size > 5 * 1024 * 1024) {
      return "CSV file must be smaller than 5 MB.";
    }

    return null;
  }

  async function handleCsvValidation() {
    const id = parseProjectId(projectId);

    setCsvError("");
    setCsvMessage("");
    setCsvValidation(null);
    setValidatedFile(null);

    if (!id) {
      setCsvError("Please select a project first.");
      return;
    }

    if (!csvFile) {
      setCsvError("Choose a CSV file first.");
      return;
    }

    const fileError = validateCsvFile(csvFile);

    if (fileError) {
      setCsvError(fileError);
      return;
    }

    setValidatingCsv(true);

    try {
      const formData = new FormData();
      formData.append("file", csvFile);

      const response = await fetch(
        `/api/projects/${id}/sessions/validate`,
        {
          method: "POST",
          credentials: "same-origin",
          body: formData,
        }
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "CSV validation failed.")
        );
      }

      if (!data || typeof data !== "object") {
        throw new Error("Invalid CSV validation response.");
      }

      const result = data as CSVValidation;

      setCsvValidation(result);
      setValidatedFile(csvFile);

      if (
        result.is_valid === true &&
        Number(result.total_invalid_rows ?? 0) === 0
      ) {
        setCsvMessage("CSV validation successful. You can now import this file.");
      } else {
        setCsvError(
          "CSV validation found invalid rows. Correct the errors before importing."
        );
      }
    } catch (error) {
      setCsvError(
        error instanceof Error ? error.message : "CSV validation failed."
      );
    } finally {
      setValidatingCsv(false);
    }
  }

  async function handleCsvImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setCsvError("");
    setCsvMessage("");

    const id = parseProjectId(projectId);

    if (!id || !csvFile) {
      setCsvError("Select a project and CSV file first.");
      return;
    }

    if (!canImportCsv) {
      setCsvError("Validate the current CSV file successfully before importing.");
      return;
    }

    setImportingCsv(true);

    try {
      const formData = new FormData();
      formData.append("file", csvFile);

      const response = await fetch(
        `/api/projects/${id}/sessions/import-csv`,
        {
          method: "POST",
          credentials: "same-origin",
          body: formData,
        }
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "CSV import failed.")
        );
      }

      const result = data as {
        inserted_rows?: number;
        message?: string;
      };

      setCsvMessage(
        result.message ||
          `CSV imported successfully. Rows inserted: ${result.inserted_rows ?? "unknown"}.`
      );

      setCsvFile(null);
      setCsvValidation(null);
      setValidatedFile(null);
      setCsvInputKey((current) => current + 1);

      try {
        await requestSessions(id);
      } catch (error) {
        setLoadError(
          error instanceof Error
            ? error.message
            : "CSV imported, but refresh failed."
        );
      }
    } catch (error) {
      setCsvError(
        error instanceof Error ? error.message : "CSV import failed."
      );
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
        <h1 className="mt-2 text-3xl font-bold text-white">
          EV Session Management
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Create, manage, validate and import EV charging sessions.
        </p>
      </div>

      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-white">
            Select Project
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Projects are retrieved directly from your GridPilot database.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block flex-1 text-xs font-semibold text-slate-300">
            Project
            <select
              value={projectId}
              onChange={(event) => void handleProjectChange(event.target.value)}
              disabled={loadingProjects || savingSession || importingCsv}
              className={inputClass}
            >
              <option value="">
                {loadingProjects ? "Loading projects..." : "Select a project"}
              </option>
              {projects.map((project) => (
                <option
                  key={project.project_id}
                  value={project.project_id}
                >
                  {project.project_name} (ID: {project.project_id})
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => void handleLoadSessions()}
            disabled={!projectId || loadingSessions}
            className={buttonClass}
          >
            {loadingSessions ? "Loading..." : "Refresh Sessions"}
          </button>
        </div>

        {selectedProject && (
          <p className="mt-3 text-xs text-emerald-400">
            Selected: {selectedProject.project_name}
          </p>
        )}

        {!loadingProjects && projects.length === 0 && !projectError && (
          <p className="mt-3 text-xs text-amber-300">
            No projects found. Create a project first from the{" "}
            <Link href="/projects" className="underline">
              Projects page
            </Link>.
          </p>
        )}

        {projectError && (
          <p role="alert" className="mt-3 text-xs text-red-300">
            {projectError}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-white">
            {editingSessionId !== null ? "Edit EV Session" : "Create EV Session"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {editingSessionId !== null
              ? `Updating Session #${editingSessionId}`
              : "Enter charging session information for the selected project."}
          </p>
        </div>

        <form onSubmit={handleSaveSession} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-300">
              Arrival Time
              <input
                type="datetime-local"
                value={arrivalTime}
                onChange={(event) => setArrivalTime(event.target.value)}
                className={inputClass}
                required
              />
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Departure Time
              <input
                type="datetime-local"
                value={departureTime}
                onChange={(event) => setDepartureTime(event.target.value)}
                className={inputClass}
                required
              />
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Required Energy (kWh)
              <input
                type="number"
                min="0.01"
                step="any"
                value={requiredEnergy}
                onChange={(event) => setRequiredEnergy(event.target.value)}
                placeholder="e.g. 30"
                className={inputClass}
                required
              />
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Maximum Charging Power (kW)
              <input
                type="number"
                min="0.01"
                step="any"
                value={maxPower}
                onChange={(event) => setMaxPower(event.target.value)}
                placeholder="e.g. 11"
                className={inputClass}
                required
              />
            </label>
          </div>

          {createError && (
            <p role="alert" className="text-xs text-red-300">
              {createError}
            </p>
          )}

          {createMessage && (
            <p role="status" className="text-xs text-emerald-400">
              {createMessage}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={!projectId || savingSession}
              className={buttonClass}
            >
              {savingSession
                ? "Saving..."
                : editingSessionId !== null
                  ? "Update EV Session"
                  : "Create EV Session"}
            </button>

            {editingSessionId !== null && (
              <button
                type="button"
                onClick={resetSessionForm}
                disabled={savingSession}
                className={secondaryButtonClass}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-white">
            View EV Sessions
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Sessions stored in PostgreSQL for the selected project.
          </p>
        </div>

        {loadError && (
          <p role="alert" className="mb-4 text-xs text-red-300">
            {loadError}
          </p>
        )}

        {loadMessage && (
          <p role="status" className="mb-4 text-xs text-emerald-400">
            {loadMessage}
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-white/[0.07]">
          <table className="min-w-[1100px] w-full text-left text-xs">
            <thead className="bg-[#0D1310] text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Session ID</th>
                <th className="px-4 py-3 font-semibold">Arrival</th>
                <th className="px-4 py-3 font-semibold">Departure</th>
                <th className="px-4 py-3 font-semibold">Energy (kWh)</th>
                <th className="px-4 py-3 font-semibold">Max Power (kW)</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.06] text-slate-300">
              {sessions.map((session) => (
                <tr key={session.session_id}>
                  <td className="px-4 py-3 font-mono">
                    {session.session_id}
                  </td>
                  <td className="px-4 py-3">
                    {formatDate(session.arrival_time)}
                  </td>
                  <td className="px-4 py-3">
                    {formatDate(session.departure_time)}
                  </td>
                  <td className="px-4 py-3">
                    {session.required_energy_kwh}
                  </td>
                  <td className="px-4 py-3">
                    {session.max_charging_power_kw}
                  </td>
                  <td className="px-4 py-3 uppercase">
                    {session.source}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditSession(session)}
                        disabled={
                          savingSession || deletingSessionId !== null
                        }
                        className="rounded-lg border border-emerald-500/30 px-3 py-2 text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-50"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteSession(session)}
                        disabled={
                          savingSession ||
                          deletingSessionId !== null
                        }
                        className="rounded-lg border border-red-500/30 px-3 py-2 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                      >
                        {deletingSessionId === session.session_id
                          ? "Deleting..."
                          : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {sessions.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    {projectId
                      ? "No EV sessions found for this project."
                      : "Select a project to view EV sessions."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-white">
            Import EV Sessions CSV
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Validate your CSV file before importing it into PostgreSQL.
          </p>
        </div>

        <div className="mb-5 rounded-xl border border-white/[0.07] bg-[#0D1310] p-4">
          <p className="text-xs font-semibold text-slate-300">
            Required CSV columns
          </p>
          <p className="mt-2 break-all font-mono text-[11px] leading-6 text-emerald-300">
            arrival_time, departure_time, required_energy_kwh, max_charging_power_kw
          </p>
          <p className="mt-2 text-[11px] leading-5 text-slate-500">
            Date-time values must include a timezone offset, for example +06:00 or Z.
            Maximum file size: 5 MB.
          </p>
        </div>

        <form onSubmit={handleCsvImport} className="space-y-4">
          <label className="block text-xs font-semibold text-slate-300">
            Choose CSV File
            <input
              key={csvInputKey}
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setCsvFile(file);
                setCsvValidation(null);
                setValidatedFile(null);
                setCsvError("");
                setCsvMessage("");
              }}
              className="mt-2 block w-full rounded-xl border border-white/10 bg-[#0B110E] px-4 py-3 text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-500 file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#06130D]"
              required
            />
          </label>

          {csvFile && (
            <p className="text-xs text-slate-400">
              Selected: {csvFile.name}
            </p>
          )}

          {csvError && (
            <p role="alert" className="text-xs text-red-300">
              {csvError}
            </p>
          )}

          {csvMessage && (
            <p role="status" className="text-xs text-emerald-400">
              {csvMessage}
            </p>
          )}

          {csvValidation && (
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#0D1310] p-4">
              <h3 className="text-sm font-semibold text-white">
                CSV Validation Report
              </h3>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] text-slate-500">Valid Rows</p>
                  <p className="mt-1 text-xl font-bold text-emerald-400">
                    {csvValidation.total_valid_rows ?? 0}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500">Invalid Rows</p>
                  <p className="mt-1 text-xl font-bold text-red-400">
                    {csvValidation.total_invalid_rows ?? 0}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500">Validation</p>
                  <p className={`mt-1 text-sm font-bold ${
                    canImportCsv ? "text-emerald-400" : "text-red-400"
                  }`}>
                    {canImportCsv ? "PASSED" : "FAILED"}
                  </p>
                </div>
              </div>

              {csvValidation.message && (
                <p className="text-xs text-slate-300">
                  {csvValidation.message}
                </p>
              )}

              {csvValidation.errors !== undefined &&
                csvValidation.errors !== null &&
                csvValidation.errors !== false &&
                (!Array.isArray(csvValidation.errors) ||
                  csvValidation.errors.length > 0) && (
                  <div>
                    <p className="mb-2 text-xs font-semibold text-red-300">
                      Validation Errors
                    </p>
                    <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-3 text-[11px] text-red-200">
                      {JSON.stringify(csvValidation.errors, null, 2)}
                    </pre>
                  </div>
                )}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleCsvValidation()}
              disabled={!projectId || !csvFile || validatingCsv || importingCsv}
              className={secondaryButtonClass}
            >
              {validatingCsv ? "Validating..." : "Validate CSV"}
            </button>

            <button
              type="submit"
              disabled={!canImportCsv || importingCsv || validatingCsv}
              className={buttonClass}
            >
              {importingCsv ? "Importing CSV..." : "Import Validated CSV"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
