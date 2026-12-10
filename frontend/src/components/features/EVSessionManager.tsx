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
  "mt-2 w-full rounded-xl border border-[#245C43]/15 bg-[#F7F0DC] px-4 py-3 text-sm text-[#183B2D] outline-none transition placeholder:text-[#52685A] focus:border-[#245C43] focus:ring-2 focus:ring-[#C66A4A]/10";

const buttonClass =
  "rounded-xl bg-[#174B35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245C43] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "rounded-xl border border-[#245C43]/15 px-4 py-3 text-sm font-semibold text-[#315642] transition hover:border-[#245C43] hover:text-[#174B35] disabled:opacity-50";

export default function EVSessionManager() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");

  const [sessions, setSessions] = useState<EVSession[]>([]);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);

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
    setSessionModalOpen(false);
  }

  function handleOpenCreateSession() {
    resetSessionForm();
    setSessionModalOpen(true);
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
    setCsvModalOpen(false);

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
    setSessionModalOpen(true);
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
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[2px] text-[#174B35]">
            Pages / EV Sessions
          </p>
          <h1 className="mt-2 text-3xl font-bold text-[#183B2D]">
            EV Session Management
          </h1>
          <p className="mt-2 text-sm text-[#3F5A49]">
            Create, manage, validate and import EV charging sessions.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <button
            type="button"
            onClick={handleOpenCreateSession}
            disabled={!projectId || savingSession}
            className={buttonClass}
          >
            <span className="mr-2 text-lg leading-none">＋</span>
            Create EV Session
          </button>
          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            disabled={!projectId || importingCsv}
            className={secondaryButtonClass}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="mr-2 inline-block h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 19h14" />
            </svg>
            Import CSV
          </button>
        </div>
      </div>

      <section className="rounded-2xl border border-[#245C43]/10 bg-[#EDE4CE] p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-[#183B2D]">
            Select Project
          </h2>
          <p className="mt-1 text-xs text-[#52685A]">
            Projects are retrieved directly from your GridPilot database.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block flex-1 text-xs font-semibold text-[#315642]">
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
          <p className="mt-3 text-xs text-[#174B35]">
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

      {sessionModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/70 px-4 py-8 backdrop-blur-[3px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingSession) {
              resetSessionForm();
            }
          }}
        >
      <section role="dialog" aria-modal="true" aria-labelledby="ev-session-modal-title" className="my-auto max-h-[calc(100vh-64px)] w-full max-w-[620px] overflow-y-auto rounded-2xl border border-[#245C43]/15 bg-[#EDE4CE] p-6 shadow-[0_30px_100px_rgba(0,0,0,0.65)]">
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-[#245C43]/12 pb-4">
          <div>
            <h2 id="ev-session-modal-title" className="text-xl font-semibold text-[#183B2D]">
              {editingSessionId !== null ? "Edit EV Session" : "Create EV Session"}
            </h2>
            <p className="mt-1 text-xs text-[#52685A]">
              {editingSessionId !== null
                ? `Updating Session #${editingSessionId}`
                : "Enter charging session information for the selected project."}
            </p>
          </div>
          <button
            type="button"
            onClick={resetSessionForm}
            disabled={savingSession}
            aria-label="Close dialog"
            className="rounded-lg p-2 text-[#3F5A49] transition hover:bg-[#123D2B]/[0.04] hover:text-[#183B2D] disabled:opacity-40"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSaveSession} className="space-y-5">
          <label className="block text-xs font-semibold text-[#315642]">
            Session ID
            <input
              type="text"
              value={editingSessionId !== null ? String(editingSessionId) : ""}
              placeholder="Assigned automatically after creation"
              readOnly
              className={`${inputClass} cursor-not-allowed text-[#3F5A49]`}
            />
          </label>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#315642]">
              Arrival Time
              <input
                type="datetime-local"
                value={arrivalTime}
                onChange={(event) => setArrivalTime(event.target.value)}
                className={inputClass}
                required
              />
            </label>

            <label className="block text-xs font-semibold text-[#315642]">
              Departure Time
              <input
                type="datetime-local"
                value={departureTime}
                onChange={(event) => setDepartureTime(event.target.value)}
                className={inputClass}
                required
              />
            </label>

            <label className="block text-xs font-semibold text-[#315642]">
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

            <label className="block text-xs font-semibold text-[#315642]">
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

            <label className="block text-xs font-semibold text-[#315642] sm:col-span-2">
              Source
              <select
                value={sessions.find((item) => item.session_id === editingSessionId)?.source ?? "manual"}
                disabled
                className={`${inputClass} cursor-not-allowed text-[#3F5A49]`}
              >
                <option value="manual">Manual — assigned by the system</option>
                <option value="csv">CSV import — assigned by the system</option>
                <option value="api">API — assigned by the system</option>
              </select>
            </label>
          </div>

          {createError && (
            <p role="alert" className="text-xs text-red-300">
              {createError}
            </p>
          )}

          {createMessage && (
            <p role="status" className="text-xs text-[#174B35]">
              {createMessage}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3 border-t border-[#245C43]/12 pt-4">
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
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>
        </div>
      )}

      <section className="rounded-2xl border border-[#245C43]/10 bg-[#EDE4CE] p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-[#183B2D]">
            View EV Sessions
          </h2>
          <p className="mt-1 text-xs text-[#52685A]">
            Sessions stored in PostgreSQL for the selected project.
          </p>
        </div>

        {loadError && (
          <p role="alert" className="mb-4 text-xs text-red-300">
            {loadError}
          </p>
        )}

        {loadMessage && (
          <p role="status" className="mb-4 text-xs text-[#174B35]">
            {loadMessage}
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-[#245C43]/10">
          <table className="min-w-[980px] w-full text-left text-xs">
            <thead className="bg-[#FFF9E9] text-[#3F5A49]">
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

            <tbody className="divide-y divide-white/[0.06] text-[#315642]">
              {sessions.map((session) => (
                <tr key={session.session_id} className="transition-colors hover:bg-[#123D2B]/[0.02]">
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
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full border border-[#245C43]/12 bg-[#123D2B]/[0.03] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#315642]">
                      {session.source === "csv" ? "CSV" : session.source === "api" ? "API" : "Manual"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditSession(session)}
                        disabled={
                          savingSession || deletingSessionId !== null
                        }
                        aria-label={`Edit session ${session.session_id}`} title="Edit session" className="rounded-lg p-2 text-[#3F5A49] transition hover:bg-[#174B35]/10 hover:text-[#174B35] disabled:opacity-50"
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
                        </svg>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteSession(session)}
                        disabled={
                          savingSession ||
                          deletingSessionId !== null
                        }
                        aria-label={`Delete session ${session.session_id}`} title="Delete session" className="rounded-lg p-2 text-[#3F5A49] transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                      >
                        {deletingSessionId === session.session_id
                          ? "Deleting..."
                          : (
                            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M3 6h18" />
                              <path d="M8 6V4h8v2" />
                              <path d="m19 6-1 14H6L5 6" />
                              <path d="M10 11v5M14 11v5" />
                            </svg>
                          )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {sessions.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-[#52685A]"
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

      {csvModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/70 px-4 py-8 backdrop-blur-[3px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !importingCsv && !validatingCsv) {
              setCsvModalOpen(false);
            }
          }}
        >
      <section role="dialog" aria-modal="true" aria-labelledby="csv-modal-title" className="my-auto max-h-[calc(100vh-64px)] w-full max-w-[680px] overflow-y-auto rounded-2xl border border-[#245C43]/15 bg-[#EDE4CE] p-6 shadow-[0_30px_100px_rgba(0,0,0,0.65)]">
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-[#245C43]/12 pb-4">
          <div>
            <h2 id="csv-modal-title" className="text-xl font-semibold text-[#183B2D]">
              Import EV Sessions CSV
            </h2>
            <p className="mt-1 text-xs text-[#52685A]">
              Validate your CSV file before importing it into PostgreSQL.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCsvModalOpen(false)}
            disabled={importingCsv || validatingCsv}
            aria-label="Close CSV import dialog"
            className="rounded-lg p-2 text-[#3F5A49] transition hover:bg-[#123D2B]/[0.04] hover:text-[#183B2D] disabled:opacity-40"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="mb-5 rounded-xl border border-[#245C43]/10 bg-[#FFF9E9] p-4">
          <p className="text-xs font-semibold text-[#315642]">
            Required CSV columns
          </p>
          <p className="mt-2 break-all font-mono text-[11px] leading-6 text-[#245C43]">
            arrival_time, departure_time, required_energy_kwh, max_charging_power_kw
          </p>
          <p className="mt-2 text-[11px] leading-5 text-[#52685A]">
            Date-time values must include a timezone offset, for example +06:00 or Z.
            Maximum file size: 5 MB.
          </p>
        </div>

        <form onSubmit={handleCsvImport} className="max-h-[calc(100vh-220px)] space-y-4 overflow-y-auto">
          <label className="block text-xs font-semibold text-[#315642]">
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
              className="mt-2 block w-full rounded-xl border border-[#245C43]/15 bg-[#F7F0DC] px-4 py-3 text-sm text-[#315642] file:mr-4 file:rounded-lg file:border-0 file:bg-[#174B35] file:px-3 file:py-2 file:text-xs file:font-bold file:text-white"
              required
            />
          </label>

          {csvFile && (
            <p className="text-xs text-[#3F5A49]">
              Selected: {csvFile.name}
            </p>
          )}

          {csvError && (
            <p role="alert" className="text-xs text-red-300">
              {csvError}
            </p>
          )}

          {csvMessage && (
            <p role="status" className="text-xs text-[#174B35]">
              {csvMessage}
            </p>
          )}

          {csvValidation && (
            <div className="space-y-3 rounded-xl border border-[#245C43]/15 bg-[#FFF9E9] p-4">
              <h3 className="text-sm font-semibold text-[#183B2D]">
                CSV Validation Report
              </h3>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] text-[#52685A]">Valid Rows</p>
                  <p className="mt-1 text-xl font-bold text-[#174B35]">
                    {csvValidation.total_valid_rows ?? 0}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-[#52685A]">Invalid Rows</p>
                  <p className="mt-1 text-xl font-bold text-red-400">
                    {csvValidation.total_invalid_rows ?? 0}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-[#52685A]">Validation</p>
                  <p className={`mt-1 text-sm font-bold ${
                    canImportCsv ? "text-[#174B35]" : "text-red-400"
                  }`}>
                    {canImportCsv ? "PASSED" : "FAILED"}
                  </p>
                </div>
              </div>

              {csvValidation.message && (
                <p className="text-xs text-[#315642]">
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

          <div className="flex flex-wrap justify-end gap-3 border-t border-[#245C43]/12 pt-4">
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
      )}
    </div>
  );
}
