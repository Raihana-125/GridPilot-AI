"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";

type Project = {
  project_id: number;
  owner_id: number;
  project_name: string;
  created_at: string;
  updated_at: string;
};

function getApiError(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "detail" in data) {
    const detail = (data as { detail?: unknown }).detail;

    if (typeof detail === "string") return detail;

    if (Array.isArray(detail)) {
      return detail
        .map((item) => {
          if (item && typeof item === "object" && "msg" in item) {
            return String((item as { msg: unknown }).msg);
          }
          return String(item);
        })
        .join(", ");
    }
  }

  return fallback;
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [projectName, setProjectName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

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
          throw new Error(getApiError(data, "Unable to load projects."));
        }
        if (!Array.isArray(data)) {
          throw new Error("Invalid project list received from backend.");
        }

        if (active) {
          setProjects(data as Project[]);
          setLoadError("");
        }
      } catch (err) {
        if (active) {
          setLoadError(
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
    if (!isModalOpen) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) {
        setIsModalOpen(false);
        setEditingId(null);
        setProjectName("");
        setError("");
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isModalOpen, saving]);

  const filteredProjects = useMemo(
    () =>
      projects.filter((project) =>
        project.project_name.toLowerCase().includes(search.toLowerCase())
      ),
    [projects, search]
  );

  const selectedCount = selectedIds.length;
  const allVisibleSelected =
    filteredProjects.length > 0 &&
    filteredProjects.every((project) => selectedIds.includes(project.project_id));

  function openCreateModal() {
    setEditingId(null);
    setProjectName("");
    setError("");
    setIsModalOpen(true);
  }

  function openEditModal(project: Project) {
    setEditingId(project.project_id);
    setProjectName(project.project_name);
    setError("");
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingId(null);
    setProjectName("");
    setError("");
  }

  function toggleProjectSelection(id: number) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  function toggleSelectAll() {
    if (allVisibleSelected) {
      const visibleIds = new Set(filteredProjects.map((project) => project.project_id));
      setSelectedIds((current) => current.filter((id) => !visibleIds.has(id)));
      return;
    }

    setSelectedIds((current) =>
      Array.from(
        new Set([...current, ...filteredProjects.map((project) => project.project_id)])
      )
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = projectName.trim();

    if (name.length < 2 || name.length > 150) {
      setError("Project name must contain 2 to 150 characters.");
      return;
    }

    setSaving(true);
    setError("");
    const isEditing = editingId !== null;

    try {
      const response = await fetch(
        isEditing ? `/api/projects/${editingId}` : "/api/projects",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ project_name: name }),
        }
      );
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(getApiError(data, "Unable to save project."));
      }
      if (!data || typeof data !== "object" || !("project_id" in data)) {
        throw new Error("Invalid project response from backend.");
      }

      const savedProject = data as Project;
      setProjects((current) =>
        isEditing
          ? current.map((project) =>
              project.project_id === savedProject.project_id ? savedProject : project
            )
          : [savedProject, ...current]
      );
      setLoadError("");
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save project.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Are you sure you want to delete this project?")) return;

    setDeletingId(id);
    setError("");
    try {
      const response = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(getApiError(data, "Unable to delete project."));
      }

      setProjects((current) => current.filter((project) => project.project_id !== id));
      setSelectedIds((current) => current.filter((selectedId) => selectedId !== id));
      if (editingId === id) closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete project.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleBulkDelete() {
    const ids = selectedIds.filter((id) => projects.some((project) => project.project_id === id));
    if (ids.length === 0) return;

    const confirmed = window.confirm(
      `Delete ${ids.length} selected project${ids.length === 1 ? "" : "s"}? This action cannot be undone.`
    );
    if (!confirmed) return;

    setBulkDeleting(true);
    setError("");

    try {
      const results = await Promise.all(
        ids.map(async (id) => {
          try {
            const response = await fetch(`/api/projects/${id}`, { method: "DELETE" });
            const data: unknown = await response.json().catch(() => null);
            if (!response.ok) {
              throw new Error(getApiError(data, `Unable to delete project ${id}.`));
            }
            return { ok: true as const, id };
          } catch (err) {
            return {
              ok: false as const,
              error: err instanceof Error ? err.message : `Unable to delete project ${id}.`,
            };
          }
        })
      );

      const deletedIds = results
        .filter((result): result is { ok: true; id: number } => result.ok)
        .map((result) => result.id);
      const failed = results.filter(
        (result): result is { ok: false; error: string } => !result.ok
      );

      setProjects((current) =>
        current.filter((project) => !deletedIds.includes(project.project_id))
      );
      setSelectedIds((current) => current.filter((id) => !deletedIds.includes(id)));

      if (failed.length > 0) {
        setError(
          `${deletedIds.length} project(s) deleted. ${failed.length} could not be deleted. ${failed[0].error}`
        );
      }
    } finally {
      setBulkDeleting(false);
    }
  }

  function formatDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Unknown";
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  const actionDisabled = saving || deletingId !== null || bulkDeleting;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[2px] text-[#174B35]">
            GRIDPILOT AI / WORKSPACE
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#183B2D]">Projects</h1>
          <p className="mt-2 text-sm text-[#3F5A49]">
            Create and manage your EV charging simulation projects.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          disabled={actionDisabled}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#174B35] px-6 text-sm font-bold text-white shadow-lg shadow-emerald-950/20 transition hover:bg-[#245C43] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="mr-2 text-lg leading-none">+</span> Create New Project
        </button>
      </div>

      <section className="rounded-2xl border border-[#245C43]/15 bg-[#FFF9E9]/90 p-4 shadow-[0_18px_60px_rgba(0,0,0,0.16)] sm:p-6">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#183B2D]">All Projects</h2>
            <p className="mt-1 text-xs text-[#52685A]">
              {projects.length} project(s) created
            </p>
          </div>

          <label className="relative block w-full sm:max-w-[245px]">
            <span className="sr-only">Search projects</span>
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[#52685A]">
              ⌕
            </span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search projects..."
              className="min-h-11 w-full rounded-xl border border-[#245C43]/15 bg-[#F7F0DC] pl-9 pr-4 text-sm text-[#183B2D] outline-none transition placeholder:text-[#52685A] focus:border-[#245C43]/70 focus:ring-2 focus:ring-[#C66A4A]/10"
            />
          </label>
        </div>

        {error && !isModalOpen && (
          <p role="alert" className="mb-4 rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3 text-xs text-red-300">
            {error}
          </p>
        )}

        {!loaded ? (
          <div className="rounded-xl border border-[#245C43]/15 bg-[#F7F0DC] p-10 text-center text-sm text-[#3F5A49]">
            <span className="mx-auto mb-3 block h-7 w-7 animate-spin rounded-full border-2 border-[#245C43]/20 border-t-[#C66A4A]" />
            Loading projects...
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-red-500/20 bg-[#F7F0DC] p-10 text-center">
            <p className="text-sm text-red-400">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg border border-[#245C43]/15 px-5 py-2 text-xs text-[#315642] transition hover:border-[#245C43]"
            >
              Retry
            </button>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#245C43]/15 bg-[#F7F0DC] px-5 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#174B35]/10 text-2xl text-[#174B35]">
              ◫
            </div>
            <h3 className="mt-5 text-lg font-semibold text-[#183B2D]">
              {search ? "No matching projects" : "No projects yet"}
            </h3>
            <p className="mt-2 text-sm text-[#52685A]">
              {search
                ? "Try another project name."
                : "Create your first EV charging project to get started."}
            </p>
            {!search && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-5 rounded-lg bg-[#174B35] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#245C43]"
              >
                + Create New Project
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-3 px-1 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#315642]">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                  aria-label="Select all visible projects"
                  className="h-[18px] w-[18px] cursor-pointer rounded border-[#245C43]/20 bg-[#F7F0DC] accent-emerald-500"
                />
                Select All
              </label>
              <button
                type="button"
                onClick={() => void handleBulkDelete()}
                disabled={selectedCount === 0 || actionDisabled}
                className="rounded-lg border border-red-500/30 px-3 py-2 font-semibold text-red-300 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-35"
              >
                {bulkDeleting ? "Deleting..." : `Delete${selectedCount ? ` (${selectedCount})` : ""}`}
              </button>
              {selectedCount > 0 && (
                <span className="rounded-lg border border-[#B9C2B2]/20 bg-[#AAB5A8]/10 px-3 py-2 text-[#315642]">
                  {selectedCount} selected
                </span>
              )}
            </div>

            <div
              className="mb-3 hidden gap-3 px-4 text-left text-xs text-[#52685A] sm:grid sm:grid-cols-[24px_minmax(260px,1fr)_170px_190px_190px] sm:items-center"
              aria-hidden="true"
            >
              <span />
              <span />
              <span>Created</span>
              <span>Last Updated</span>
              <span />
            </div>

            <div className="space-y-2">
              {filteredProjects.map((project) => {
                const isSelected = selectedIds.includes(project.project_id);
                return (
                  <article
                    key={project.project_id}
                    className={`group grid gap-3 rounded-xl border px-3 py-4 transition sm:grid-cols-[24px_minmax(260px,1fr)_170px_190px_190px] sm:items-center sm:px-4 ${
                      isSelected
                        ? "border-[#245C43]/35 bg-[#174B35]/[0.08]"
                        : "border-[#245C43]/12 bg-[#F1E8D2] hover:border-[#245C43]/20 hover:bg-[#123D2B]/[0.03]"
                    }`}
                  >
                    <div className="flex items-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleProjectSelection(project.project_id)}
                        aria-label={`Select ${project.project_name}`}
                        className="h-[18px] w-[18px] cursor-pointer rounded border-[#245C43]/20 bg-[#F7F0DC] accent-emerald-500"
                      />
                    </div>

                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#245C43]/10 bg-[#174B35]/10 text-xl text-[#174B35]">
                        ◫
                      </div>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-[#183B2D] sm:text-base">
                          {project.project_name}
                        </p>
                        <span className="mt-1 inline-flex rounded-md border border-[#245C43]/15 bg-[#174B35]/[0.07] px-2 py-0.5 text-[9px] font-bold tracking-wider text-[#174B35] sm:hidden">
                          PROJECT
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-[88px_1fr] gap-2 pl-1 text-xs sm:block sm:pl-0">
                      <span className="text-[#52685A] sm:hidden">Created</span>
                      <span className="text-[#315642]">{formatDate(project.created_at)}</span>
                    </div>

                    <div className="grid grid-cols-[88px_1fr] gap-2 pl-1 text-xs sm:block sm:pl-0">
                      <span className="text-[#52685A] sm:hidden">Last Updated</span>
                      <span className="text-[#315642]">{formatDate(project.updated_at)}</span>
                    </div>

                    <div className="flex gap-2 pl-1 sm:justify-end sm:pl-0">
                      <button
                        type="button"
                        disabled={actionDisabled}
                        onClick={() => openEditModal(project)}
                        className="min-w-[76px] flex-1 rounded-lg border border-[#245C43]/15 px-4 py-2 text-xs font-semibold text-[#244936] transition hover:border-[#245C43]/60 hover:text-[#245C43] disabled:opacity-40 sm:flex-none"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={actionDisabled}
                        onClick={() => void handleDelete(project.project_id)}
                        className="min-w-[76px] flex-1 rounded-lg border border-red-500/25 px-4 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/10 disabled:opacity-40 sm:flex-none"
                      >
                        {deletingId === project.project_id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      <p className="mt-6 text-center text-[11px] text-[#52685A]">
        Data synced with your GridPilot AI database.
      </p>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 px-4 py-6 backdrop-blur-[5px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) closeModal();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-modal-title"
            className="w-full max-w-[540px] overflow-hidden rounded-2xl border border-[#245C43]/15 bg-[#EDE4CE] shadow-[0_28px_100px_rgba(0,0,0,0.65)]"
          >
            <div className="border-b border-[#245C43]/15 px-6 py-5 sm:px-7">
              <h2 id="project-modal-title" className="text-xl font-bold text-[#183B2D]">
                {editingId !== null ? "Edit Project" : "Create New Project"}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="px-6 py-5 sm:px-7 sm:py-6">
              <label htmlFor="project-name" className="block text-sm font-medium text-[#244936]">
                Enter a name for your charging project
              </label>
              <input
                id="project-name"
                type="text"
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="e.g., Solar Charging Hub A"
                maxLength={150}
                minLength={2}
                required
                autoFocus
                disabled={saving}
                className="mt-3 min-h-12 w-full rounded-xl border border-[#245C43]/70 bg-[#F7F0DC] px-4 text-sm text-[#183B2D] outline-none transition placeholder:text-[#52685A] focus:border-[#397456] focus:ring-2 focus:ring-[#C66A4A]/15"
              />

              {error && (
                <p role="alert" className="mt-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-xs text-red-300">
                  {error}
                </p>
              )}

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="min-h-11 rounded-xl border border-[#245C43]/15 px-5 text-sm font-semibold text-[#244936] transition hover:bg-white/5 disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || deletingId !== null || bulkDeleting}
                  className="min-h-11 rounded-xl bg-[#174B35] px-5 text-sm font-bold text-white transition hover:bg-[#245C43] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId !== null
                      ? "Save Changes"
                      : "+ Create Project"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
