"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";

type Project = {
  project_id: number;
  project_name: string;
  created_at: string;
  updated_at: string;
};

const STORAGE_KEY = "gridpilot-projects-preview";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setProjects(parsed);
      }
    } catch {
      setProjects([]);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    }
  }, [projects, loaded]);

  const filteredProjects = useMemo(
    () =>
      projects.filter((project) =>
        project.project_name.toLowerCase().includes(search.toLowerCase())
      ),
    [projects, search]
  );

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const name = projectName.trim();

    if (!name) {
      setError("Please enter a project name.");
      return;
    }

    const now = new Date().toISOString();

    if (editingId !== null) {
      setProjects((current) =>
        current.map((project) =>
          project.project_id === editingId
            ? { ...project, project_name: name, updated_at: now }
            : project
        )
      );
    } else {
      setProjects((current) => [
        {
          project_id: Date.now(),
          project_name: name,
          created_at: now,
          updated_at: now,
        },
        ...current,
      ]);
    }

    setProjectName("");
    setEditingId(null);
    setError("");
  }

  function handleDelete(id: number) {
    if (!window.confirm("Are you sure you want to delete this project?")) {
      return;
    }

    setProjects((current) =>
      current.filter((project) => project.project_id !== id)
    );

    if (editingId === id) {
      setEditingId(null);
      setProjectName("");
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
            className="min-h-12 flex-1 rounded-xl border border-white/10 bg-[#080D0B] px-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-emerald-500"
          />

          <button
            type="submit"
            className="min-h-12 rounded-xl bg-emerald-500 px-6 text-sm font-bold text-[#06130D] hover:bg-emerald-400"
          >
            {editingId !== null ? "Save Changes" : "+ Create Project"}
          </button>

          {editingId !== null && (
            <button
              type="button"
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

        {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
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
                  onClick={() => {
                    setProjectName(project.project_name);
                    setEditingId(project.project_id);
                    setError("");
                  }}
                  className="flex-1 rounded-lg border border-white/10 py-2.5 text-xs font-semibold text-slate-300 hover:border-emerald-500 hover:text-emerald-400"
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(project.project_id)}
                  className="flex-1 rounded-lg border border-red-500/20 py-2.5 text-xs font-semibold text-red-400 hover:bg-red-500/10"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="mt-6 text-center text-[11px] text-slate-600">
        Frontend Preview Mode · Data stored locally in this browser.
      </p>

    </main>
  );
}
