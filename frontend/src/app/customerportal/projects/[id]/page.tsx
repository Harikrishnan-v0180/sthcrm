"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  MapPin,
  Calendar,
  FileText,
  Phone,
  CheckCircle2,
  Building2,
} from "lucide-react";
import { PortalHeader } from "@/components/customerportal/PortalHeader";
import { ProgressTimeline } from "@/components/customerportal/ProgressTimeline";
import { VideoPlayer } from "@/components/customerportal/VideoPlayer";
import { ProjectGallery } from "@/components/customerportal/ProjectGallery";
import { getProjectById } from "@/lib/customerportal-data";
import type { PortalProject } from "@/lib/customerportal-data";

const STATUS_STYLES: Record<
  PortalProject["status"],
  { bg: string; text: string }
> = {
  Ongoing: { bg: "bg-blue-100", text: "text-blue-700" },
  Completed: { bg: "bg-green-100", text: "text-green-700" },
  Upcoming: { bg: "bg-amber-100", text: "text-amber-700" },
};

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-2xl font-bold text-slate-900 mb-6">{children}</h2>
  );
}

export default function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const project = getProjectById(id);

  if (!project) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4"
        style={{ background: "#F8FAFC" }}
      >
        <Building2 className="w-16 h-16 text-slate-200" />
        <p className="text-xl font-semibold text-slate-600">
          Project not found
        </p>
        <Link
          href="/customerportal"
          className="text-sm font-medium hover:underline"
          style={{ color: "#2563EB" }}
        >
          ← Back to all projects
        </Link>
      </div>
    );
  }

  const statusStyle = STATUS_STYLES[project.status];
  const hasDocuments = Object.values(project.documents).some(Boolean);

  return (
    <div className="min-h-screen" style={{ background: "#F8FAFC" }}>
      <PortalHeader />

      {/* Back link */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <Link
          href="/customerportal"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          All Projects
        </Link>
      </div>

      {/* Banner */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
        <div className="relative rounded-2xl overflow-hidden h-72 md:h-[420px] shadow-lg">
          <img
            src={project.coverImage}
            alt={project.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6 md:p-10">
            <span
              className={`inline-block text-xs font-bold px-3 py-1 rounded-full mb-3 ${statusStyle.bg} ${statusStyle.text}`}
            >
              {project.status}
            </span>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-3 leading-tight">
              {project.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-white/75 text-sm">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 shrink-0" />
                {project.location}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 shrink-0" />
                Est. Completion: {project.estimatedCompletion}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16">

        {/* Overview — description + highlights | progress + amenities */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">
          {/* Left: description + highlights */}
          <div className="lg:col-span-2 space-y-10">
            <div>
              <SectionHeading>About This Project</SectionHeading>
              <p className="text-slate-600 leading-relaxed text-base">
                {project.description}
              </p>
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900 mb-4">
                Project Highlights
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {project.highlights.map((highlight, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2
                      className="w-4 h-4 mt-0.5 shrink-0"
                      style={{ color: "#2563EB" }}
                    />
                    {highlight}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right: progress card + amenities */}
          <div className="space-y-6">
            {/* Completion card */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
              <h3 className="font-bold text-slate-900 mb-4">
                Construction Progress
              </h3>
              <div className="flex justify-between text-sm text-slate-500 mb-2">
                <span>Overall Completion</span>
                <span className="font-bold text-slate-900 text-base">
                  {project.completionPercentage}%
                </span>
              </div>
              <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${project.completionPercentage}%`,
                    background: "linear-gradient(to right, #2563EB, #60a5fa)",
                  }}
                />
              </div>
              <p className="text-xs text-slate-400 mt-2">
                Est. completion: {project.estimatedCompletion}
              </p>
            </div>

            {/* Amenities */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
              <h3 className="font-bold text-slate-900 mb-4">Amenities</h3>
              <div className="flex flex-wrap gap-2">
                {project.amenities.map((amenity, i) => (
                  <span
                    key={i}
                    className="text-xs px-3 py-1.5 rounded-full font-medium"
                    style={{ background: "#EFF6FF", color: "#2563EB" }}
                  >
                    {amenity}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Construction Timeline */}
        <div>
          <SectionHeading>Construction Timeline</SectionHeading>
          <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100 max-w-lg">
            <ProgressTimeline items={project.progressTimeline} />
          </div>
        </div>

        {/* 3D Walkthrough */}
        <div>
          <SectionHeading>3D Walkthrough</SectionHeading>
          <p className="text-slate-500 text-sm -mt-4 mb-6">
            Experience an immersive virtual tour of this project.
          </p>
          <VideoPlayer src={project.walkthroughVideo} />
        </div>

        {/* Gallery */}
        {project.gallery.length > 0 && (
          <div>
            <SectionHeading>Project Gallery</SectionHeading>
            <ProjectGallery images={project.gallery} />
          </div>
        )}

        {/* Documents */}
        {hasDocuments && (
          <div>
            <SectionHeading>Documents</SectionHeading>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {project.documents.brochure && (
                <a
                  href={project.documents.brochure}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-4 bg-white rounded-xl px-5 py-4 shadow-sm border border-slate-100 hover:border-blue-200 hover:shadow-md transition-all group"
                >
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: "#EFF6FF" }}
                  >
                    <FileText
                      className="w-5 h-5"
                      style={{ color: "#2563EB" }}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Project Brochure
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Download PDF
                    </p>
                  </div>
                </a>
              )}
              {project.documents.floorPlan && (
                <a
                  href={project.documents.floorPlan}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-4 bg-white rounded-xl px-5 py-4 shadow-sm border border-slate-100 hover:border-blue-200 hover:shadow-md transition-all group"
                >
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: "#EFF6FF" }}
                  >
                    <FileText
                      className="w-5 h-5"
                      style={{ color: "#2563EB" }}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Floor Plans
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Download PDF
                    </p>
                  </div>
                </a>
              )}
              {project.documents.specifications && (
                <a
                  href={project.documents.specifications}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-4 bg-white rounded-xl px-5 py-4 shadow-sm border border-slate-100 hover:border-blue-200 hover:shadow-md transition-all group"
                >
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: "#EFF6FF" }}
                  >
                    <FileText
                      className="w-5 h-5"
                      style={{ color: "#2563EB" }}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Specifications
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Download PDF
                    </p>
                  </div>
                </a>
              )}
            </div>
          </div>
        )}

        {/* Contact CTA */}
        <div
          className="rounded-2xl p-10 md:p-14 text-center"
          style={{
            background: "linear-gradient(135deg, #0F172A 0%, #1B3A5E 60%, #2563EB 100%)",
          }}
        >
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-3">
            Interested in {project.name}?
          </h2>
          <p className="text-blue-200/80 mb-8 max-w-md mx-auto">
            Our sales team is ready to walk you through pricing, availability,
            and everything else you need to know.
          </p>
          <button
            className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 hover:scale-[1.02] shadow-lg"
            style={{ background: "#2563EB" }}
            onClick={() => alert("Contact flow coming soon!")}
          >
            <Phone className="w-4 h-4" />
            Contact Sales Team
          </button>
        </div>
      </div>

      {/* Footer */}
      <footer
        className="border-t border-slate-200 py-8 text-center text-sm text-slate-400"
        style={{ background: "#F8FAFC" }}
      >
        © {new Date().getFullYear()} P2 Homes. All rights reserved.
      </footer>
    </div>
  );
}
