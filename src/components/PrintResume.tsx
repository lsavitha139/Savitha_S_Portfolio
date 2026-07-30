/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PortfolioData } from "../types";

interface PrintResumeProps {
  data: PortfolioData;
}

export default function PrintResume({ data }: PrintResumeProps) {
  const { profile, experience, projects, skills, education } = data;

  return (
    <div
      id="print-resume-container"
      className="hidden print:block print:bg-white print:text-black print:p-8 print:w-full print:max-w-4xl print:mx-auto font-sans"
    >
      {/* Header */}
      <div className="border-b border-gray-300 pb-4 mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">{profile.name}</h1>
        <p className="text-lg font-medium text-teal-700 mt-1">{profile.title}</p>
        
        {/* Contact Info Row */}
        <div className="flex flex-wrap gap-x-6 gap-y-1 mt-3 text-sm text-gray-600 font-mono">
          {profile.email && <span>✉ {profile.email}</span>}
          {profile.phone && <span>📞 {profile.phone}</span>}
          {profile.alternatePhone && profile.alternatePhone.trim() !== "" && <span>📞 {profile.alternatePhone}</span>}
          {profile.location && <span>📍 {profile.location}</span>}
          {profile.socials.website && <span>🌐 {profile.socials.website}</span>}
        </div>
      </div>

      {/* Grid Layout: Main Timeline (Left) and Details/Skills (Right) */}
      <div className="grid grid-cols-3 gap-8">
        
        {/* Left Column - Experience & Projects (Span 2) */}
        <div className="col-span-2 space-y-6">
          {/* Profile Statement */}
          <div>
            <h2 className="text-sm font-bold tracking-wider text-gray-900 uppercase border-b border-gray-200 pb-1 mb-2">
              Professional Summary
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">{profile.bio}</p>
          </div>

          {/* Work Experience */}
          <div>
            <h2 className="text-sm font-bold tracking-wider text-gray-900 uppercase border-b border-gray-200 pb-1 mb-3">
              Work Experience
            </h2>
            <div className="space-y-4">
              {experience.map((exp) => (
                <div key={exp.id}>
                  <div className="flex justify-between items-baseline">
                    <h3 className="text-sm font-semibold text-gray-900">{exp.role}</h3>
                    <span className="text-xs font-mono text-gray-500">{exp.duration}</span>
                  </div>
                  <p className="text-xs font-semibold text-teal-700">{exp.company}</p>
                  <p className="text-xs text-gray-600 mt-1 leading-relaxed">{exp.description}</p>
                  {exp.skills && exp.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      <span className="text-[10px] font-bold text-gray-400">Core Technologies:</span>
                      <span className="text-[10px] font-mono text-gray-600">
                        {exp.skills.join(", ")}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Core Projects */}
          <div>
            <h2 className="text-sm font-bold tracking-wider text-gray-900 uppercase border-b border-gray-200 pb-1 mb-3">
              Selected Projects
            </h2>
            <div className="space-y-3">
              {projects.map((proj) => (
                <div key={proj.id}>
                  <h3 className="text-xs font-bold text-gray-900">{proj.title}</h3>
                  <p className="text-xs text-gray-600 leading-relaxed mt-0.5">{proj.description}</p>
                  <p className="text-[10px] font-mono text-teal-700 mt-1">
                    Tech Stack: {proj.technologies.join(", ")}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column - Skills, Education (Span 1) */}
        <div className="col-span-1 space-y-6">
          
          {/* Skills Grid */}
          <div>
            <h2 className="text-sm font-bold tracking-wider text-gray-900 uppercase border-b border-gray-200 pb-1 mb-3">
              Core Expertise
            </h2>
            
            {/* Group skills by category */}
            <div className="space-y-3">
              {["Frontend", "Backend", "Tools", "Soft Skills"].map((cat) => {
                const catSkills = skills.filter((s) => s.category.toLowerCase() === cat.toLowerCase());
                if (catSkills.length === 0) return null;
                
                return (
                  <div key={cat}>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                      {cat}
                    </h4>
                    <ul className="text-xs text-gray-700 list-disc list-inside space-y-0.5">
                      {catSkills.map((s) => (
                        <li key={s.id}>{s.name}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Education */}
          <div>
            <h2 className="text-sm font-bold tracking-wider text-gray-900 uppercase border-b border-gray-200 pb-1 mb-3">
              Education
            </h2>
            <div className="space-y-3">
              {education.map((edu) => (
                <div key={edu.id}>
                  <h3 className="text-xs font-bold text-gray-900">{edu.degree}</h3>
                  <p className="text-xs text-teal-700">{edu.institution}</p>
                  <p className="text-[10px] font-mono text-gray-500 mt-0.5">{edu.duration}</p>
                  {edu.description && (
                    <p className="text-[11px] text-gray-600 mt-1 leading-normal">{edu.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* Footer / Meta */}
      <div className="border-t border-gray-200 mt-8 pt-4 text-center">
        <p className="text-[10px] font-mono text-gray-400">
          Generated via Alex Carter's Live Portfolio. View online for active contact links.
        </p>
      </div>
    </div>
  );
}
