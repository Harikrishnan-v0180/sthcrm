import Link from "next/link";
import { MapPin, ArrowRight } from "lucide-react";
import type { PortalProject } from "@/lib/customerportal-data";

const STATUS_STYLES: Record<
  PortalProject["status"],
  { bg: string; text: string }
> = {
  Ongoing: { bg: "bg-blue-100", text: "text-blue-700" },
  Completed: { bg: "bg-green-100", text: "text-green-700" },
  Upcoming: { bg: "bg-amber-100", text: "text-amber-700" },
};

export function ProjectCard({ project }: { project: PortalProject }) {
  const style = STATUS_STYLES[project.status];

  return (
    <div className="group bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-slate-100 flex flex-col">
      {/* Cover image */}
      <div className="relative h-52 overflow-hidden">
        <img
          src={project.coverImage}
          alt={project.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <span
          className={`absolute top-3 right-3 text-xs font-semibold px-2.5 py-1 rounded-full ${style.bg} ${style.text}`}
        >
          {project.status}
        </span>
      </div>

      {/* Content */}
      <div className="p-5 flex flex-col flex-1">
        <h3 className="font-bold text-lg text-slate-900 mb-1 leading-snug">
          {project.name}
        </h3>
        <div className="flex items-center gap-1.5 text-slate-500 text-sm mb-4">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>{project.location}</span>
        </div>

        {/* Progress bar */}
        <div className="mb-4">
          <div className="flex justify-between text-xs text-slate-500 mb-1.5">
            <span>Completion</span>
            <span className="font-semibold text-slate-700">
              {project.completionPercentage}%
            </span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${project.completionPercentage}%`,
                background: "#2563EB",
              }}
            />
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-5 flex-1 line-clamp-2">
          {project.shortDescription}
        </p>

        <Link
          href={`/customerportal/projects/${project.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold transition-colors group/link"
          style={{ color: "#2563EB" }}
        >
          View Details
          <ArrowRight className="w-4 h-4 group-hover/link:translate-x-0.5 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
