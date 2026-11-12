
"use client";

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

type Project = {
  id: string;
  name: string;
  description: string;
  location: string;
  siteCapacityKw: number;
  chargingStations: number;
  createdAt: string;
  updatedAt: string;
};

type ProjectForm = {
  name: string;
  description: string;
  location: string;
  siteCapacityKw: string;
  chargingStations: string;
};

const STORAGE_KEY = "gridpilot-projects-v1";

const emptyForm: ProjectForm = {
  name: "",
  description: "",
  location: "",
  siteCapacityKw: "",
  chargingStations: "1",
};

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#0D1310] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10";

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function StatCard({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <h3 className="mt-3 text-3xl font-bold text-white">
        {value}
      </h3>
      <p className="mt-2 text-xs text-slate-500">
        {description}
      </p>
    </div>
  );
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [ready, setReady] = useState(false);

  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] =
    useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<Project | null>(null);

  const [form, setForm] = useState<ProjectForm>(emptyForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // LOAD PROJECTS FROM BROWSER STORAGE
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (saved) {
        const parsed: unknown = JSON.parse(saved);

        if (Array.isArray(parsed)) {
          setProjects(parsed as Project[]);
        }
      }
    } catch {
      setProjects([]);
    }

    setReady(true);
  }, []);

  // SAVE PROJECTS TO BROWSER STORAGE
  useEffect(() => {
    if (!ready) return;

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(projects)
    );
  }, [projects, ready]);

  // SEARCH
  const filteredProjects = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return projects;

    return projects.filter((project) =>
      [
        project.name,
        project.description,
        project.location,
      ]
        .join(" ")
        .toLowerCase()
        .includes(keyword)
    );
  }, [projects, search]);

  // STATISTICS
  const totalCapacity = projects.reduce(
    (total, project) => total + project.siteCapacityKw,
    0
  );

  const totalStations = projects.reduce(
    (total, project) => total + project.chargingStations,
    0
  );

  // OPEN CREATE FORM
  function openCreate() {
    setEditingProject(null);
    setForm(emptyForm);
    setError("");
    setModalOpen(true);
  }

  // OPEN EDIT FORM
  function openEdit(project: Project) {
    setEditingProject(project);

    setForm({
      name: project.name,
      description: project.description,
      location: project.location,
      siteCapacityKw: String(project.siteCapacityKw),
      chargingStations: String(project.chargingStations),
    });

    setError("");
    setModalOpen(true);
  }

  // UPDATE FORM
  function updateField(
    field: keyof ProjectForm,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // CREATE OR UPDATE PROJECT
  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = form.name.trim();
    const location = form.location.trim();
    const capacity = Number(form.siteCapacityKw);
    const stations = Number(form.chargingStations);

    if (!name) {
      setError("Please enter a project name.");
      return;
    }

    if (!location) {
      setError("Please enter a project location.");
      return;
    }

    if (!Number.isFinite(capacity) || capacity <= 0) {
      setError("Enter a valid site capacity.");
      return;
    }

    if (!Number.isInteger(stations) || stations < 1) {
      setError("Enter at least one charging station.");
      return;
    }

    const now = new Date().toISOString();

    if (editingProject) {
      const updated: Project = {
        ...editingProject,
        name,
        description: form.description.trim(),
        location,
        siteCapacityKw: capacity,
        chargingStations: stations,
        updatedAt: now,
      };

      setProjects((previous) =>
        previous.map((project) =>
          project.id === editingProject.id
            ? updated
            : project
        )
      );

      setNotice("Project updated successfully.");
    } else {
      const created: Project = {
        id: crypto.randomUUID(),
        name,
        description: form.description.trim(),
        location,
        siteCapacityKw: capacity,
        chargingStations: stations,
        createdAt: now,
        updatedAt: now,
      };

      setProjects((previous) => [
        created,
        ...previous,
      ]);

      setNotice("Project created successfully.");
    }

    setModalOpen(false);
    setEditingProject(null);
    setForm(emptyForm);
    setError("");
  }

  // DELETE PROJECT
  function handleDelete() {
    if (!deleteTarget) return;

    setProjects((previous) =>
      previous.filter(
        (project) => project.id !== deleteTarget.id
      )
    );

    setNotice("Project deleted successfully.");
    setDeleteTarget(null);
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-7">

      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <p className="text-xs font-semibold uppercase tracking-[2px] text-emerald-400">
            Pages / Workspace / Projects
          </p>

          <h1 className="mt-2 text-3xl font-bold text-white">
            Project Management
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Create and manage your EV charging
            optimization projects.
          </p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-[#06130D] transition hover:bg-emerald-400"
        >
          <span className="text-xl">+</span>
          Create Project
        </button>

      </div>

      {/* STORAGE STATUS */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] px-5 py-4">

        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />

          <div>
            <p className="text-sm font-semibold text-amber-300">
              Browser Storage Mode
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Backend API integration is pending.
            </p>
          </div>
        </div>

        <span className="text-xs font-semibold text-amber-300">
          LOCAL STORAGE
        </span>

      </div>

      {/* SUCCESS MESSAGE */}
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3">

          <p className="text-sm text-emerald-400">
            {notice}
          </p>

          <button
            onClick={() => setNotice("")}
            className="text-emerald-400"
          >
            ✕
          </button>

        </div>
      )}

      {/* PROJECT STATISTICS */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <StatCard
          label="Total Projects"
          value={String(projects.length)}
          description="Projects saved in this browser"
        />

        <StatCard
          label="Total Site Capacity"
          value={`${totalCapacity.toLocaleString()} kW`}
          description="Combined configured capacity"
        />

        <StatCard
          label="Charging Stations"
          value={String(totalStations)}
          description="Across all projects"
        />

      </section>

      {/* PROJECT LIST */}
      <section className="space-y-5">

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>
            <h2 className="text-lg font-semibold text-white">
              All Projects
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {projects.length} project(s) available
            </p>
          </div>

          <div className="relative w-full sm:w-72">

            <input
              type="search"
              placeholder="Search projects..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              className={inputClass + " mt-0"}
            />

          </div>

        </div>

        {!ready ? (

          <div className="rounded-2xl border border-white/10 bg-[#151C19] p-12 text-center text-slate-400">
            Loading projects...
          </div>

        ) : filteredProjects.length === 0 ? (

          <div className="rounded-2xl border border-dashed border-white/10 bg-[#151C19] px-6 py-16 text-center">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400">
              <svg
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z" />
                <path d="M12 11v6m-3-3h6" />
              </svg>
            </div>

            <h3 className="mt-5 text-lg font-semibold text-white">
              {search ? "No matching projects" : "No projects yet"}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              {search
                ? "Try another search keyword."
                : "Create your first EV charging optimization project to get started."}
            </p>

            {!search && (
              <button
                onClick={openCreate}
                className="mt-6 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-[#06130D] hover:bg-emerald-400"
              >
                + Create Your First Project
              </button>
            )}

          </div>

        ) : (

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">

            {filteredProjects.map((project) => (

              <div
                key={project.id}
                className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 transition hover:border-emerald-500/30"
              >

                <div className="flex items-start justify-between">

                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">

                    <svg
                      width="23"
                      height="23"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    >
                      <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z" />
                    </svg>

                  </div>

                  <span className="rounded-lg bg-emerald-500/10 px-3 py-1 text-[10px] font-semibold text-emerald-400">
                    CREATED
                  </span>

                </div>

                <h3 className="mt-5 truncate text-lg font-bold text-white">
                  {project.name}
                </h3>

                <p className="mt-2 min-h-10 text-sm leading-5 text-slate-400">
                  {project.description || "No description provided."}
                </p>

                <div className="mt-5 space-y-3 border-t border-white/[0.07] pt-4">

                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-slate-500">Location</span>
                    <span className="max-w-[60%] truncate text-right text-slate-300">
                      {project.location}
                    </span>
                  </div>

                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Site Capacity</span>
                    <span className="font-semibold text-white">
                      {project.siteCapacityKw} kW
                    </span>
                  </div>

                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Charging Stations</span>
                    <span className="font-semibold text-white">
                      {project.chargingStations}
                    </span>
                  </div>

                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Created</span>
                    <span className="text-slate-400">
                      {formatDate(project.createdAt)}
                    </span>
                  </div>

                </div>

                <div className="mt-5 flex gap-3 border-t border-white/[0.07] pt-4">

                  <button
                    onClick={() => openEdit(project)}
                    className="flex-1 rounded-lg border border-white/10 px-3 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-400"
                  >
                    Edit Project
                  </button>

                  <button
                    onClick={() => setDeleteTarget(project)}
                    className="rounded-lg border border-red-500/20 px-4 py-2.5 text-xs font-semibold text-red-400 transition hover:bg-red-500/10"
                  >
                    Delete
                  </button>

                </div>

              </div>

            ))}

          </div>

        )}

      </section>

      {/* CREATE / EDIT MODAL */}
      {modalOpen && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4">

          <div className="my-auto w-full max-w-2xl rounded-2xl border border-white/10 bg-[#151C19] p-6 shadow-2xl sm:p-8">

            <div className="flex items-center justify-between">

              <div>
                <h2 className="text-xl font-bold text-white">
                  {editingProject ? "Edit Project" : "Create New Project"}
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  Enter your EV charging project information.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg px-3 py-2 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                ✕
              </button>

            </div>

            <form onSubmit={handleSave} className="mt-7 space-y-5">

              <div>
                <label className="text-sm font-medium text-slate-300">
                  Project Name *
                </label>

                <input
                  className={inputClass}
                  placeholder="e.g. Dhaka EV Charging Project"
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  maxLength={100}
                  required
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-300">
                  Project Description
                </label>

                <textarea
                  className={inputClass + " min-h-24 resize-y"}
                  placeholder="Describe your EV charging project..."
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  maxLength={500}
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-300">
                  Project Location *
                </label>

                <input
                  className={inputClass}
                  placeholder="e.g. Dhaka, Bangladesh"
                  value={form.location}
                  onChange={(e) => updateField("location", e.target.value)}
                  maxLength={120}
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                <div>
                  <label className="text-sm font-medium text-slate-300">
                    Site Capacity (kW) *
                  </label>

                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    className={inputClass}
                    placeholder="e.g. 500"
                    value={form.siteCapacityKw}
                    onChange={(e) => updateField("siteCapacityKw", e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-300">
                    Charging Stations *
                  </label>

                  <input
                    type="number"
                    min="1"
                    step="1"
                    className={inputClass}
                    placeholder="e.g. 20"
                    value={form.chargingStations}
                    onChange={(e) => updateField("chargingStations", e.target.value)}
                    required
                  />
                </div>

              </div>

              {error && (
                <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">

                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-[#06130D] transition hover:bg-emerald-400"
                >
                  {editingProject ? "Save Changes" : "Create Project"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* DELETE CONFIRMATION */}
      {deleteTarget && (

        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4">

          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#151C19] p-6">

            <h3 className="text-lg font-bold text-white">
              Delete Project?
            </h3>

            <p className="mt-3 text-sm leading-6 text-slate-400">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-white">
                {deleteTarget.name}
              </span>
              ? This action cannot be undone.
            </p>

            <div className="mt-6 flex justify-end gap-3">

              <button
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-white/10 px-4 py-2.5 text-sm text-slate-300"
              >
                Cancel
              </button>

              <button
                onClick={handleDelete}
                className="rounded-lg bg-red-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-400"
              >
                Delete Project
              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}
