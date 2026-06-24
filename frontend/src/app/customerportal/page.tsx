"use client";

import { useState, useMemo } from "react";
import { Building2 } from "lucide-react";
import { PortalHeader } from "@/components/customerportal/PortalHeader";
import { ProjectCard } from "@/components/customerportal/ProjectCard";
import {
  ProjectFilters,
  type StatusFilter,
} from "@/components/customerportal/ProjectFilters";
import { MOCK_PROJECTS } from "@/lib/customerportal-data";

export default function CustomerPortalPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("All");

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return MOCK_PROJECTS.filter((p) => {
      const matchSearch =
        q === "" ||
        p.name.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q);
      const matchStatus = status === "All" || p.status === status;
      return matchSearch && matchStatus;
    });
  }, [search, status]);

  const heading =
    status === "All" ? "All Projects" : `${status} Projects`;

  return (
    <div className="min-h-screen" style={{ background: "#F8FAFC" }}>
      <PortalHeader />

      {/* Hero */}
      <section className="relative overflow-hidden py-24 px-4">
        {/* Background house image */}
        <img
          src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1600&q=85"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover"
        />
        {/* Dark overlay */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(135deg, rgba(15,23,42,0.90) 0%, rgba(37,99,235,0.60) 100%)",
          }}
        />

        <div className="relative max-w-4xl mx-auto text-center">
          <p className="text-blue-300 text-sm font-semibold uppercase tracking-widest mb-4">
            Premium Real Estate
          </p>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-5 leading-tight">
            Discover Our Projects
          </h1>
          <p className="text-lg text-blue-100/80 mb-10 max-w-xl mx-auto leading-relaxed">
            Explore ongoing and completed construction projects with immersive
            3D walkthroughs.
          </p>
          <ProjectFilters
            search={search}
            status={status}
            onSearchChange={setSearch}
            onStatusChange={setStatus}
          />
        </div>
      </section>

      {/* Stats bar */}
      <div className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center gap-6">
          {[
            {
              label: "Total Projects",
              value: MOCK_PROJECTS.length,
              color: "text-slate-700",
            },
            {
              label: "Ongoing",
              value: MOCK_PROJECTS.filter((p) => p.status === "Ongoing").length,
              color: "text-blue-600",
            },
            {
              label: "Completed",
              value: MOCK_PROJECTS.filter((p) => p.status === "Completed")
                .length,
              color: "text-green-600",
            },
            {
              label: "Upcoming",
              value: MOCK_PROJECTS.filter((p) => p.status === "Upcoming")
                .length,
              color: "text-amber-600",
            },
          ].map((stat) => (
            <div key={stat.label} className="flex items-baseline gap-1.5">
              <span className={`text-2xl font-bold ${stat.color}`}>
                {stat.value}
              </span>
              <span className="text-sm text-slate-500">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Projects grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold text-slate-900">{heading}</h2>
          <span className="text-sm text-slate-500">
            {filtered.length} {filtered.length === 1 ? "project" : "projects"}{" "}
            found
          </span>
        </div>

        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-28 text-center">
            <Building2 className="w-16 h-16 text-slate-200 mb-5" />
            <p className="text-lg font-semibold text-slate-500 mb-1">
              No projects found
            </p>
            <p className="text-sm text-slate-400">
              Try adjusting your search or changing the filter.
            </p>
          </div>
        )}
      </section>

      {/* Footer */}
      <footer
        className="mt-auto border-t border-slate-200 py-8 text-center text-sm text-slate-400"
        style={{ background: "#F8FAFC" }}
      >
        © {new Date().getFullYear()} P2 Homes. All rights reserved.
      </footer>
    </div>
  );
}
