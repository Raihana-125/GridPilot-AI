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
          if (
            item &&
            typeof item === "object" &&
            "msg" in item
          ) {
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
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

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
            getApiError(data, "Unable to load projects.")
          );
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

  const filteredProjects = useMemo(
    () =>
      projects.filter((project) =>
        project.project_name.toLowerCase().includes(search.toLowerCase())
      ),
    [projects, search]
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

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
        throw new Error(
          getApiError(data, "Unable to save project.")
        );
      }

      if (
        !data ||
        typeof data !== "object" ||
        !("project_id" in data)
      ) {
        throw new Error("Invalid project response from backend.");
      }

      const savedProject = data as Project;

      setProjects((current) =>
        isEditing
          ? current.map((project) =>
              project.project_id === savedProject.project_id
                ? savedProject
                : project
            )
          : [savedProject, ...current]
      );

      setProjectName("");
      setEditingId(null);
      setLoadError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save project."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Are you sure you want to delete this project?")) {
      return;
    }

    setDeletingId(id);
    setError("");

    try {
      const response = await fetch(`/api/projects/${id}`, {
        method: "DELETE",
      });

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          getApiError(data, "Unable to delete project.")
        );
      }

      setProjects((current) =>
        current.filter((project) => project.project_id !== id)
      );

      if (editingId === id) {
        setEditingId(null);
        setProjectName("");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete project."
      );
    } finally {
      setDeletingId(null);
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

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">

      <div className="mb-8">
        <p className="text-xs font-bold tracking-[2px] text-emerald-400">
          GRIDPILOT AI / WORKSPACE
        </p>
        <h1 className="mt-3 text-3xl font-bold text-white">Projects</h1>
        <p className="mt-2 text-sm text-slate-400">
          Create and manage your EV charging simulation projects.
        </p>
      </div>

      <section className="mb-8 rounded-2xl border border-white/10 bg-[#101714] p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-white">
          {editingId !== null ? "Edit Project" : "Create New Project"}
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          Enter a name for your charging project.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-5 flex flex-col gap-3 sm:flex-row"
        >
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="Enter project name"
            maxLength={150}
            minLength={2}
            disabled={saving}
            className="min-h-12 flex-1 rounded-xl border border-white/10 bg-[#080D0B] px-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-emerald-500"
          />

          <button
            type="submit"
            disabled={saving || deletingId !== null}
            className="min-h-12 rounded-xl bg-emerald-500 px-6 text-sm font-bold text-[#06130D] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : editingId !== null
                ? "Save Changes"
                : "+ Create Project"}
          </button>

          {editingId !== null && (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setEditingId(null);
                setProjectName("");
                setError("");
              }}
              className="rounded-xl border border-white/10 px-5 text-sm text-slate-300"
            >
              Cancel
            </button>
          )}
        </form>

        {error && (
          <p role="alert" className="mt-3 text-xs text-red-400">
            {error}
          </p>
        )}
      </section>

      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">All Projects</h2>
          <p className="mt-1 text-xs text-slate-500">
            {projects.length} project(s) created
          </p>
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects..."
          className="w-full rounded-xl border border-white/10 bg-[#101714] px-4 py-3 text-sm text-white outline-none focus:border-emerald-500 sm:w-64"
        />
      </div>

      {!loaded ? (
        <div className="rounded-2xl border border-white/10 bg-[#101714] p-10 text-center text-sm text-slate-400">
          Loading projects...
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-red-500/20 bg-[#101714] p-10 text-center">
          <p className="text-sm text-red-400">{loadError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg border border-white/10 px-5 py-2 text-xs text-slate-300 hover:border-emerald-500"
          >
            Retry
          </button>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-[#101714] px-5 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-2xl text-emerald-400">
            ◫
          </div>

          <h3 className="mt-5 text-lg font-semibold text-white">
            {search ? "No matching projects" : "No projects yet"}
          </h3>

          <p className="mt-2 text-sm text-slate-500">
            {search
              ? "Try another project name."
              : "Create your first EV charging project to get started."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => (
            <div
              key={project.project_id}
              className="rounded-2xl border border-white/10 bg-[#101714] p-5 transition hover:border-emerald-500/40"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-xl text-emerald-400">
                  ◫
                </div>

                <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-400">
                  PROJECT
                </span>
              </div>

              <h3 className="mt-5 break-words text-lg font-semibold text-white">
                {project.project_name}
              </h3>

              <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-xs text-slate-500">
                <div className="flex justify-between">
                  <span>Created</span>
                  <span className="text-slate-300">
                    {formatDate(project.created_at)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span>Last Updated</span>
                  <span className="text-slate-300">
                    {formatDate(project.updated_at)}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex gap-3">
                <button
                  type="button"
                  disabled={saving || deletingId !== null}
                  onClick={() => {
                    setProjectName(project.project_name);
                    setEditingId(project.project_id);
                    setError("");
                  }}
                  className="flex-1 rounded-lg border border-white/10 py-2.5 text-xs font-semibold text-slate-300 hover:border-emerald-500 hover:text-emerald-400 disabled:opacity-50"
                >
                  Edit
                </button>

                <button
                  type="button"
                  disabled={saving || deletingId !== null}
                  onClick={() => void handleDelete(project.project_id)}
                  className="flex-1 rounded-lg border border-red-500/20 py-2.5 text-xs font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                >
                  {deletingId === project.project_id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="mt-6 text-center text-[11px] text-slate-600">
        Data synced with your GridPilot AI database.
      </p>

    </main>
  );
}
