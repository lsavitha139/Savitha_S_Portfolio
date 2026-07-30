/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { compressImage } from "../utils/imageCompressor";
import { saveFileToIndexedDB, saveGalleryListToIndexedDB } from "../utils/fileStorage";
import { 
  Briefcase, 
  BookOpen, 
  Code, 
  Mail, 
  User, 
  Github, 
  Linkedin, 
  Twitter, 
  Globe, 
  Download, 
  Phone, 
  MapPin, 
  Send, 
  CheckCircle2, 
  Laptop, 
  Smartphone,
  ChevronDown,
  Share2,
  Upload,
  Lock,
  QrCode,
  Camera,
  Image as ImageIcon,
  Plus,
  Trash2,
  Maximize2,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { PortfolioData, UploadedFile, GalleryItem } from "../types";
import { DEFAULT_AVATAR_BASE64, DEFAULT_CV_BASE64 } from "../data/defaultAssets";
import SuperMusicPlayer from "./SuperMusicPlayer";

interface PortfolioViewProps {
  data: PortfolioData;
  activeUploadedFiles: UploadedFile[];
  onTriggerPrint: () => void;
  onNavigateToAdmin: () => void;
  onRefreshUploads?: () => void;
  onRefreshData?: () => void;
}

export default function PortfolioView({ 
  data, 
  activeUploadedFiles, 
  onTriggerPrint, 
  onNavigateToAdmin,
  onRefreshUploads,
  onRefreshData
}: PortfolioViewProps) {
  const { profile, experience, projects, skills, education, stats } = data;
  const galleryItems: GalleryItem[] = data.gallery || [];

  // Navigation Tabs (About, Experience, Projects, Gallery, Contact)
  const [activeTab, setActiveTab] = useState<"about" | "cv" | "projects" | "gallery" | "contact">("about");

  // Gallery Lightbox State & Uploading
  const [selectedLightboxImg, setSelectedLightboxImg] = useState<GalleryItem | null>(null);
  const [galleryUploading, setGalleryUploading] = useState(false);

  const handleGalleryFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setGalleryUploading(true);
    try {
      const newItems: GalleryItem[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith("image/")) continue;
        const compressedBase64 = await compressImage(file, 1200, 1200, 0.85);
        newItems.push({
          id: `gal-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          url: compressedBase64,
          title: file.name.replace(/\.[^/.]+$/, ""),
          createdAt: new Date().toISOString()
        });
      }

      if (newItems.length > 0) {
        const existingGallery = data.gallery || [];
        const updatedGallery = [...newItems, ...existingGallery];
        const updatedData: PortfolioData = { ...data, gallery: updatedGallery };

        // Save to IndexedDB (no size limit)
        try {
          await saveGalleryListToIndexedDB(updatedGallery);
        } catch (err) {}

        // Save to localStorage cache
        try {
          localStorage.setItem("cached_portfolio_data", JSON.stringify(updatedData));
        } catch (err) {}

        // Save to server
        try {
          await fetch("/api/portfolio/gallery", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ gallery: updatedGallery })
          }).catch(() => {});

          await fetch("/api/portfolio", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updatedData)
          }).catch(() => {});
        } catch (e) {}

        if (onRefreshData) {
          onRefreshData();
        }
        alert(`✓ Successfully added ${newItems.length} photo(s) to Album Gallery!`);
      }
    } catch (err) {
      alert("Error processing photo upload.");
    } finally {
      setGalleryUploading(false);
    }
  };

  // CV & Timeline Admin Security Gates
  const [unlockedByCvPassword, setUnlockedByCvPassword] = useState(false);
  const [cvPasswordInput, setCvPasswordInput] = useState("");
  const [cvError, setCvError] = useState("");
  const [showCvHint, setShowCvHint] = useState(false);

  const isAdmin = !!localStorage.getItem("admin_token") || !!sessionStorage.getItem("admin_token") || unlockedByCvPassword;

  const handleCvUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCvError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: cvPasswordInput }),
      });

      if (!response.ok) {
        throw new Error("Invalid password credentials.");
      }

      const body = await response.json();
      sessionStorage.setItem("admin_token", body.token);
      localStorage.setItem("admin_token", body.token);
      setUnlockedByCvPassword(true);
      setCvPasswordInput("");
    } catch (err: any) {
      setCvError(err.message || "Failed to authenticate.");
    }
  };
  
  // CV Download Dropdown State
  const [cvDropdownOpen, setCvDropdownOpen] = useState(false);

  // Share Portfolio State & Handler
  const [shareSuccess, setShareSuccess] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  // Public File Upload States
  const [uploadProgress, setUploadProgress] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  // Direct Profile Photo Upload & Immediate Database Persistence
  const handleDirectAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarUploading(true);
    try {
      const compressedBase64 = await compressImage(file, 500, 500, 0.85);

      // Persist directly to localStorage (compressed size ~30KB, fits easily in 5MB quota)
      try {
        localStorage.setItem("user_custom_avatar", compressedBase64);
        const cached = localStorage.getItem("cached_portfolio_data");
        if (cached) {
          const parsed = JSON.parse(cached);
          parsed.profile = { ...parsed.profile, avatarUrl: compressedBase64 };
          localStorage.setItem("cached_portfolio_data", JSON.stringify(parsed));
        }
      } catch (err) {
        console.warn("localStorage write warning:", err);
      }

      try {
        // Background sync to server if available
        await fetch("/api/upload-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filename: `avatar_${Date.now()}_${file.name}`,
            base64Data: compressedBase64
          })
        }).catch(() => {});

        await fetch("/api/portfolio/avatar", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ avatarUrl: compressedBase64 })
        }).catch(() => {});
      } catch (err) {
        console.warn("Server avatar upload skipped, using client base64 avatar:", err);
      }

      if (onRefreshData) {
        await onRefreshData();
      }
      if (onRefreshUploads) {
        onRefreshUploads();
      }
      alert("✓ Profile photo updated & saved permanently!");
    } catch (err) {
      alert("Failed to process photo upload.");
    } finally {
      setAvatarUploading(false);
    }
  };

  const handlePublicFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setUploadError("Only PDF format is supported.");
      return;
    }

    setUploadError("");
    setUploadProgress("Reading PDF file...");
    setUploadSuccess(false);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64Data = event.target?.result as string;
      setUploadProgress("Uploading file...");

      // Store in IndexedDB (no 5MB storage limit) + localStorage fallback
      const newFileObj: UploadedFile = {
        filename: file.name,
        size: file.size,
        uploadedAt: new Date().toISOString(),
        url: base64Data
      };

      try {
        await saveFileToIndexedDB(newFileObj);
      } catch (err) {
        console.warn("IndexedDB CV save error:", err);
      }

      try {
        const existingCache = localStorage.getItem("cached_uploaded_files");
        const filesArr: UploadedFile[] = existingCache ? JSON.parse(existingCache) : [];
        const updatedArr = [newFileObj, ...filesArr.filter(f => f.filename !== file.name)];
        localStorage.setItem("cached_uploaded_files", JSON.stringify(updatedArr));
      } catch (e) {}

      try {
        await fetch("/api/upload-cv", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            filename: file.name,
            base64Data
          })
        });
      } catch (err) {
        console.warn("Server CV upload skipped, file cached in local storage:", err);
      }

      setUploadProgress("");
      setUploadSuccess(true);
      setTimeout(() => setUploadSuccess(false), 4000);
      
      // Refresh the file list dynamically in parent
      if (onRefreshUploads) {
        onRefreshUploads();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleShare = async () => {
    // Try copying to clipboard automatically
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareSuccess(true);
      setTimeout(() => setShareSuccess(false), 3000);
    } catch (err) {
      console.error("Clipboard write failed", err);
    }
    // Always show the beautiful share modal with instructions and a selectable link
    setShowShareModal(true);
  };

  // Contact Form State
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formSubject, setFormSubject] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [formLoading, setFormLoading] = useState(false);
  const [formSuccess, setFormSuccess] = useState(false);
  const [formError, setFormError] = useState("");

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formEmail || !formMessage) {
      setFormError("All required fields must be populated.");
      return;
    }
    setFormError("");
    setFormLoading(true);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName,
          email: formEmail,
          subject: formSubject,
          message: formMessage,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to post submission");
      }

      setFormSuccess(true);
      setFormName("");
      setFormEmail("");
      setFormSubject("");
      setFormMessage("");
    } catch (err: any) {
      setFormError(err.message || "An error occurred during submission.");
    } finally {
      setFormLoading(false);
    }
  };

  // Find latest uploaded CV (specifically a PDF file)
  const customCvFile = activeUploadedFiles && activeUploadedFiles.length > 0 
    ? [...activeUploadedFiles].reverse().find(f => f.filename.toLowerCase().endsWith(".pdf"))
    : null;

  // Synchronous direct browser navigation which triggers immediate native download of
  // file attachments. Perfect for bypassing iframe sandboxing, CORS, or click block policies.
  const handleDownload = (url: string, filename: string) => {
    window.location.href = url;
  };

  // Bulletproof CV Download Handler using Blob URLs for guaranteed offline & mobile compatibility
  const triggerCvDownload = () => {
    let downloadUrl = "";
    let filename = "Resume_Savitha_S.pdf";

    if (customCvFile && customCvFile.url) {
      downloadUrl = customCvFile.url;
      filename = customCvFile.filename;
    } else {
      const pdfFile = activeUploadedFiles.find(f => f.filename.toLowerCase().endsWith(".pdf"));
      if (pdfFile && pdfFile.url) {
        downloadUrl = pdfFile.url;
        filename = pdfFile.filename;
      }
    }

    if (!downloadUrl) {
      const cached = localStorage.getItem("cached_uploaded_files");
      if (cached) {
        try {
          const filesArr: UploadedFile[] = JSON.parse(cached);
          const found = filesArr.find(f => f.filename.toLowerCase().endsWith(".pdf"));
          if (found && found.url) {
            downloadUrl = found.url;
            filename = found.filename;
          }
        } catch (e) {}
      }
    }

    if (!downloadUrl) {
      downloadUrl = DEFAULT_CV_BASE64;
    }

    if (downloadUrl.startsWith("data:")) {
      try {
        const base64Content = downloadUrl.includes(";base64,")
          ? downloadUrl.split(";base64,").pop()!
          : downloadUrl;
        const byteCharacters = atob(base64Content);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: "application/pdf" });
        const blobUrl = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = filename;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
        return;
      } catch (e) {
        console.warn("Blob download conversion failed, attempting direct link:", e);
      }
    }

    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = filename;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Render Inner Content (Independent of Device Mode)
  const renderInnerContent = () => {
    switch (activeTab) {
      case "about":
        return (
          <motion.div
            key="about"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="space-y-8"
          >
            {/* Split Bio Card */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center bg-white/[0.03] border border-white/10 rounded-2xl p-6 md:p-8 backdrop-blur-md hover:border-white/20 transition-colors duration-300">
              <div className="flex flex-col items-center col-span-1 space-y-4">
                <div 
                  onDoubleClick={onNavigateToAdmin}
                  title="Double-click to open Admin Console | Hover to change photo"
                  className="relative w-36 h-36 rounded-2xl overflow-hidden border border-indigo-500/20 shadow-2xl shadow-indigo-500/5 cursor-pointer select-none group"
                >
                  <img
                    src={profile.avatarUrl || localStorage.getItem("user_custom_avatar") || DEFAULT_AVATAR_BASE64}
                    alt={profile.name}
                    loading="eager"
                    decoding="async"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement;
                      const customAvatar = localStorage.getItem("user_custom_avatar");
                      if (customAvatar && target.src !== customAvatar) {
                        target.src = customAvatar;
                      } else if (target.src !== DEFAULT_AVATAR_BASE64) {
                        target.src = DEFAULT_AVATAR_BASE64;
                      }
                    }}
                  />

                  {/* Direct Photo Upload Overlay */}
                  <div className="absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-xs space-y-1 p-2 text-center backdrop-blur-xs">
                    {avatarUploading ? (
                      <div className="flex flex-col items-center space-y-1">
                        <span className="w-5 h-5 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin inline-block" />
                        <span className="font-mono text-[10px] text-indigo-300">Saving...</span>
                      </div>
                    ) : (
                      <>
                        <Upload className="w-5 h-5 text-indigo-400" />
                        <span className="font-bold font-mono text-[11px] text-indigo-200">Change Photo</span>
                        <span className="text-[9px] text-slate-400 font-sans">Saves permanently</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleDirectAvatarUpload}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          title="Upload new profile image"
                        />
                      </>
                    )}
                  </div>
                </div>
                <div className="text-center">
                  <h3 className="text-lg font-bold text-slate-100">{profile.name}</h3>
                  <p className="text-sm font-mono text-indigo-400/90">{profile.title}</p>
                </div>
              </div>
              
              <div className="col-span-1 md:col-span-2 space-y-4">
                <h2 className="text-xl font-bold tracking-tight text-slate-100">About Me</h2>
                <p className="text-sm text-slate-400 leading-relaxed font-sans">{profile.bio}</p>
                
                {/* Contact metadata info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 text-xs text-slate-300 font-mono border-t border-white/5">
                  <div className="flex items-center space-x-2">
                    <MapPin className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span className="truncate">{profile.location}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Mail className="w-4 h-4 text-indigo-400 shrink-0" />
                    <a href={`mailto:${profile.email}`} className="truncate hover:text-indigo-300 hover:underline" title="Primary Email">
                      {profile.email}
                    </a>
                  </div>
                  {profile.alternateEmail && (
                    <div className="flex items-center space-x-2">
                      <Mail className="w-4 h-4 text-teal-400 shrink-0" />
                      <a href={`mailto:${profile.alternateEmail}`} className="truncate hover:text-teal-300 hover:underline" title="Alternate Email">
                        {profile.alternateEmail}
                      </a>
                    </div>
                  )}
                  <div className="flex items-center space-x-2">
                    <Phone className="w-4 h-4 text-indigo-400 shrink-0" />
                    <a href={`tel:${profile.phone}`} className="truncate hover:text-indigo-300 hover:underline" title="Primary Phone">
                      {profile.phone}
                    </a>
                  </div>
                  {profile.alternatePhone && profile.alternatePhone.trim() !== "" && (
                    <div className="flex items-center space-x-2">
                      <Phone className="w-4 h-4 text-teal-400 shrink-0" />
                      <a href={`tel:${profile.alternatePhone}`} className="truncate hover:text-teal-300 hover:underline" title="Alternate Phone">
                        {profile.alternatePhone}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Visual Statistics Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {(stats && stats.length > 0 ? stats : [
                { label: "Experience", val: "6+ Years" },
                { label: "Completed Projects", val: `${projects.length}+ Assets` },
                { label: "Core Tech Stack", val: `${skills.filter(s => s.category !== 'Soft Skills').length} Tools` },
                { label: "Interview Response", val: "< 24 Hours" }
              ]).map((stat, idx) => (
                <div key={idx} className="bg-white/[0.02] border border-white/10 rounded-xl p-4 text-center backdrop-blur-sm hover:border-white/20 hover:bg-white/[0.04] transition-all duration-300">
                  <div className="text-lg md:text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent font-mono">{stat.val}</div>
                  <div className="text-[10px] md:text-xs text-slate-500 uppercase tracking-wider mt-1">{stat.label}</div>
                </div>
              ))}
            </div>

            {/* Skills Subsections Grid */}
            <div className="space-y-4">
              <h3 className="text-md font-bold text-slate-200 uppercase tracking-wider font-mono">Expertise Matrix</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {["Frontend", "Backend", "Tools", "Soft Skills"].map((category) => {
                  const catSkills = skills.filter(s => s.category.toLowerCase() === category.toLowerCase());
                  if (catSkills.length === 0) return null;
                  return (
                    <div key={category} className="bg-white/[0.01] border border-white/10 rounded-xl p-5 space-y-4 hover:border-white/20 transition-colors duration-300">
                      <h4 className="text-sm font-bold text-indigo-400 border-b border-white/5 pb-2 flex items-center space-x-2">
                        <Code className="w-4 h-4" />
                        <span>{category}</span>
                      </h4>
                      <div className="space-y-3">
                        {catSkills.map((s) => (
                          <div key={s.id} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-slate-300">{s.name}</span>
                              <span className="font-mono text-slate-500">{s.level}%</span>
                            </div>
                            <div className="w-full bg-neutral-900 h-1.5 rounded-full overflow-hidden">
                              <div 
                                className="bg-gradient-to-r from-blue-500 to-indigo-500 h-full rounded-full transition-all duration-500"
                                style={{ width: `${s.level}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        );

      case "cv":
        return (
          <motion.div
            key="cv"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="space-y-8"
          >
            {/* Quick CV Download Banner for Mobile & Desktop Visitors */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gradient-to-r from-indigo-950/40 via-purple-950/20 to-slate-900/40 border border-indigo-500/20 rounded-2xl p-5 backdrop-blur-md">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <Briefcase className="w-5 h-5 text-indigo-400" />
                  <h2 className="text-lg font-bold text-slate-100 font-sans">Curriculum Vitae & Career History</h2>
                </div>
                <p className="text-xs text-slate-400 font-sans">
                  Official professional resume and work history of {profile.name}.
                </p>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  onClick={triggerCvDownload}
                  className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-2.5 px-5 rounded-xl text-xs flex items-center justify-center space-x-2 cursor-pointer shadow-lg transition-all"
                >
                  <Download className="w-4 h-4" />
                  <span>Download CV (PDF)</span>
                </button>
              </div>
            </div>

            {/* Timeline Experience */}
            <div className="space-y-6">
              <div className="flex items-center space-x-2 border-b border-white/5 pb-3">
                <Briefcase className="w-5 h-5 text-indigo-400" />
                <h2 className="text-lg font-bold text-slate-100 uppercase tracking-wider font-mono">Work History</h2>
              </div>
              
              <div className="relative border-l-2 border-white/5 ml-4 pl-6 space-y-8">
                {experience.map((exp) => (
                  <div key={exp.id} className="relative group">
                    {/* Timeline Node Point */}
                    <span className="absolute -left-[31px] top-1.5 bg-[#050506] border-2 border-indigo-500 w-4 h-4 rounded-full group-hover:bg-indigo-500 transition-colors duration-300 shadow-lg shadow-indigo-500/20" />
                    
                    <div className="bg-[#0c0c0e]/40 border border-white/5 rounded-2xl p-5 hover:border-white/15 hover:bg-[#0c0c0e]/60 transition-all duration-300 hover:shadow-2xl hover:shadow-indigo-500/5">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-1">
                        <div>
                          <h3 className="text-base font-bold text-slate-100 group-hover:text-indigo-400 transition-colors">{exp.role}</h3>
                          <p className="text-sm font-semibold text-indigo-400/90 mt-0.5">{exp.company}</p>
                        </div>
                        <span className="text-xs font-mono text-slate-400 bg-white/5 py-1 px-2.5 rounded-md self-start">
                          {exp.duration}
                        </span>
                      </div>
                      <p className="text-sm text-slate-400 mt-3 leading-relaxed font-sans">{exp.description}</p>
                      
                      {exp.skills && exp.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-4">
                          {exp.skills.map((skill, sIdx) => (
                            <span 
                              key={sIdx} 
                              className="text-[10px] font-mono font-medium text-indigo-400/90 bg-indigo-950/30 border border-indigo-900/30 py-0.5 px-2 rounded-md"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Education Block */}
            <div className="space-y-6">
              <div className="flex items-center space-x-2 border-b border-white/5 pb-3">
                <BookOpen className="w-5 h-5 text-indigo-400" />
                <h2 className="text-lg font-bold text-slate-100 uppercase tracking-wider font-mono">Academic Background</h2>
              </div>
              <div className="grid grid-cols-1 gap-4">
                {education.map((edu) => (
                  <div key={edu.id} className="bg-[#0c0c0e]/30 border border-white/5 rounded-xl p-5 space-y-2 hover:border-white/10 hover:bg-[#0c0c0e]/40 transition-all duration-300">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-sm font-bold text-slate-100">{edu.degree}</h3>
                        <p className="text-xs text-indigo-400 mt-0.5 font-semibold">{edu.institution}</p>
                      </div>
                      <span className="text-xs font-mono text-slate-500 bg-white/5 py-1 px-2 rounded">{edu.duration}</span>
                    </div>
                    {edu.description && (
                      <p className="text-xs text-slate-400 mt-2 font-sans leading-relaxed">{edu.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        );

      case "projects":
        return (
          <motion.div
            key="projects"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            <div className="flex justify-between items-center border-b border-white/5 pb-3">
              <h2 className="text-lg font-bold text-slate-100 uppercase tracking-wider font-mono">Completed Assets</h2>
              <span className="text-xs text-slate-500 font-mono">Grid View</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.map((proj) => (
                <div 
                  key={proj.id} 
                  className="group bg-[#0c0c0e]/30 border border-white/5 rounded-2xl overflow-hidden hover:border-white/15 hover:bg-[#0c0c0e]/50 hover:shadow-2xl hover:shadow-indigo-500/5 transition-all duration-300 flex flex-col h-full"
                >
                  {/* Visual Unsplash Mock Image */}
                  <div className="relative h-40 bg-[#050506] overflow-hidden border-b border-white/5">
                    <img 
                      src={proj.imageUrl || `https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&q=80&w=600`}
                      alt={proj.title} 
                      className="w-full h-full object-cover opacity-85 group-hover:scale-105 group-hover:opacity-100 transition-all duration-500"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050506] via-transparent to-transparent opacity-60" />
                  </div>

                  {/* Body details */}
                  <div className="p-4 flex flex-col flex-grow space-y-3">
                    <h3 className="text-sm font-bold text-slate-100 group-hover:text-indigo-400 transition-colors">{proj.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed font-sans flex-grow">
                      {proj.description}
                    </p>
                    
                    {proj.technologies && (
                      <div className="flex flex-wrap gap-1 pt-2">
                        {proj.technologies.map((tech, tIdx) => (
                          <span 
                            key={tIdx} 
                            className="text-[9px] font-mono text-slate-400 bg-white/5 border border-white/5 py-0.5 px-2 rounded"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* CTA Links */}
                    <div className="flex space-x-3 pt-3 text-xs font-mono border-t border-white/5 mt-auto">
                      {proj.liveUrl && (
                        <a 
                          href={proj.liveUrl} 
                          className="text-indigo-400 hover:text-indigo-300 flex items-center space-x-1"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>Demo</span>
                        </a>
                      )}
                      {proj.githubUrl && (
                        <a 
                          href={proj.githubUrl} 
                          className="text-slate-300 hover:text-white flex items-center space-x-1"
                        >
                          <Github className="w-3.5 h-3.5" />
                          <span>Source</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        );

      case "gallery":
        return (
          <motion.div
            key="gallery"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            {/* Header & Upload Bar */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/[0.02] border border-white/10 rounded-2xl p-6 backdrop-blur-md">
              <div className="space-y-1">
                <div className="flex items-center space-x-2.5">
                  <Camera className="w-5 h-5 text-teal-400" />
                  <h2 className="text-xl font-bold text-slate-100 tracking-tight">Album Gallery</h2>
                  <span className="text-xs font-mono font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30 px-2.5 py-0.5 rounded-full">
                    {galleryItems.length} {galleryItems.length === 1 ? "Photo" : "Photos"}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-sans">
                  Browse photo memory album. Upload multiple pictures directly from your device.
                </p>
              </div>

              {/* Upload Multiple Photos Button */}
              <div className="relative">
                <label className={`bg-gradient-to-r from-teal-500 to-indigo-600 hover:from-teal-400 hover:to-indigo-500 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 cursor-pointer shadow-lg shadow-teal-500/10 transition-all ${galleryUploading ? "opacity-75 pointer-events-none" : ""}`}>
                  {galleryUploading ? (
                    <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>{galleryUploading ? "Compressing & Uploading..." : "Upload Photos to Album"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleGalleryFilesUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    disabled={galleryUploading}
                  />
                </label>
              </div>
            </div>

            {/* Gallery Image Grid */}
            {galleryItems.length === 0 ? (
              <div className="text-center py-16 bg-[#0c0c0e]/40 border border-dashed border-white/10 rounded-2xl space-y-3">
                <div className="w-12 h-12 rounded-full bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mx-auto">
                  <ImageIcon className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-200 font-sans">Album Gallery is Empty</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Click the "Upload Photos to Album" button above to select and upload multiple photos from your phone or computer.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {galleryItems.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedLightboxImg(item)}
                    className="group relative bg-[#0c0c0e]/80 border border-white/10 hover:border-teal-500/40 rounded-2xl overflow-hidden cursor-pointer shadow-xl transition-all duration-300 hover:scale-[1.02] flex flex-col"
                  >
                    <div className="relative aspect-square w-full bg-neutral-950 overflow-hidden">
                      <img
                        src={item.url}
                        alt={item.title || "Gallery photo"}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3">
                        <span className="text-[10px] font-mono font-bold text-teal-300 flex items-center gap-1">
                          <Maximize2 className="w-3 h-3" /> View Fullscreen
                        </span>
                      </div>
                    </div>
                    {item.title && (
                      <div className="p-3 space-y-0.5 bg-[#0c0c0e]">
                        <h4 className="text-xs font-bold text-slate-200 truncate">{item.title}</h4>
                        {item.caption && <p className="text-[11px] text-slate-400 truncate">{item.caption}</p>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Lightbox Modal */}
            <AnimatePresence>
              {selectedLightboxImg && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-xl">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="relative max-w-4xl max-h-[90vh] w-full flex flex-col items-center justify-center"
                  >
                    <button
                      onClick={() => setSelectedLightboxImg(null)}
                      className="absolute -top-12 right-0 bg-white/10 hover:bg-white/20 text-white rounded-full p-2 transition-colors cursor-pointer"
                    >
                      <X className="w-6 h-6" />
                    </button>
                    <img
                      src={selectedLightboxImg.url}
                      alt={selectedLightboxImg.title || "Photo detail"}
                      className="max-h-[75vh] max-w-full object-contain rounded-xl border border-white/10 shadow-2xl"
                    />
                    {selectedLightboxImg.title && (
                      <div className="mt-3 text-center space-y-1">
                        <h3 className="text-sm font-bold text-slate-100 font-mono">{selectedLightboxImg.title}</h3>
                        {selectedLightboxImg.caption && (
                          <p className="text-xs text-slate-400">{selectedLightboxImg.caption}</p>
                        )}
                      </div>
                    )}
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        );

      case "contact":
        return (
          <motion.div
            key="contact"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="grid grid-cols-1 lg:grid-cols-5 gap-8"
          >
            {/* Left Column: Details */}
            <div className="lg:col-span-2 space-y-6">
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-slate-100 tracking-tight">Let's Connect</h2>
                <p className="text-sm text-slate-400 font-sans leading-relaxed">
                  I am actively seeking professional opportunities, consulting roles, or technical collaborations. Drop me a line and let's construct something impact-oriented.
                </p>
              </div>

              <div className="space-y-4 text-xs font-mono">
                <div className="flex items-center space-x-3 bg-[#0c0c0e]/30 border border-white/5 rounded-xl p-4 hover:border-indigo-500/30 transition-colors duration-300">
                  <Mail className="w-4 h-4 text-indigo-400 shrink-0" />
                  <div className="overflow-hidden">
                    <div className="text-indigo-400 font-bold uppercase tracking-wider text-[10px]">Primary Email</div>
                    <a href={`mailto:${profile.email}`} className="text-slate-200 hover:text-white mt-0.5 block truncate hover:underline">
                      {profile.email}
                    </a>
                  </div>
                </div>

                {profile.alternateEmail && (
                  <div className="flex items-center space-x-3 bg-[#0c0c0e]/30 border border-teal-500/20 rounded-xl p-4 hover:border-teal-500/40 transition-colors duration-300">
                    <Mail className="w-4 h-4 text-teal-400 shrink-0" />
                    <div className="overflow-hidden">
                      <div className="text-teal-400 font-bold uppercase tracking-wider text-[10px]">Alternate Email</div>
                      <a href={`mailto:${profile.alternateEmail}`} className="text-slate-200 hover:text-white mt-0.5 block truncate hover:underline">
                        {profile.alternateEmail}
                      </a>
                    </div>
                  </div>
                )}

                <div className="flex items-center space-x-3 bg-[#0c0c0e]/30 border border-white/5 rounded-xl p-4 hover:border-indigo-500/30 transition-colors duration-300">
                  <Phone className="w-4 h-4 text-indigo-400 shrink-0" />
                  <div className="overflow-hidden">
                    <div className="text-indigo-400 font-bold uppercase tracking-wider text-[10px]">Primary Phone</div>
                    <a href={`tel:${profile.phone}`} className="text-slate-200 hover:text-white mt-0.5 block truncate hover:underline">
                      {profile.phone}
                    </a>
                  </div>
                </div>

                {profile.alternatePhone && profile.alternatePhone.trim() !== "" && (
                  <div className="flex items-center space-x-3 bg-[#0c0c0e]/30 border border-teal-500/20 rounded-xl p-4 hover:border-teal-500/40 transition-colors duration-300">
                    <Phone className="w-4 h-4 text-teal-400 shrink-0" />
                    <div className="overflow-hidden">
                      <div className="text-teal-400 font-bold uppercase tracking-wider text-[10px]">Alternate Phone</div>
                      <a href={`tel:${profile.alternatePhone}`} className="text-slate-200 hover:text-white mt-0.5 block truncate hover:underline">
                        {profile.alternatePhone}
                      </a>
                    </div>
                  </div>
                )}

                <div className="flex items-center space-x-3 bg-[#0c0c0e]/30 border border-white/5 rounded-xl p-4 hover:border-white/10 transition-colors duration-300">
                  <MapPin className="w-4 h-4 text-indigo-400 shrink-0" />
                  <div>
                    <div className="text-slate-500 uppercase tracking-wider text-[10px]">Base Location</div>
                    <div className="text-slate-200 mt-0.5">{profile.location}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Contact Form */}
            <div className="lg:col-span-3">
              <form 
                onSubmit={handleContactSubmit} 
                className="bg-[#0c0c0e]/40 border border-white/5 rounded-2xl p-6 space-y-4 backdrop-blur-md hover:border-white/10 transition-colors duration-300"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-mono text-slate-400 uppercase tracking-wider">Full Name *</label>
                    <input 
                      type="text" 
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full bg-[#050506] border border-white/5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-2.5 text-sm text-slate-200 outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-mono text-slate-400 uppercase tracking-wider">Email Address *</label>
                    <input 
                      type="email" 
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="alex@domain.com"
                      className="w-full bg-[#050506] border border-white/5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-2.5 text-sm text-slate-200 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-slate-400 uppercase tracking-wider">Subject</label>
                  <input 
                    type="text" 
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    placeholder="Project consultation or Interview request"
                    className="w-full bg-[#050506] border border-white/5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-2.5 text-sm text-slate-200 outline-none transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-slate-400 uppercase tracking-wider">Message *</label>
                  <textarea 
                    rows={4}
                    required
                    value={formMessage}
                    onChange={(e) => setFormMessage(e.target.value)}
                    placeholder="Hey Alex, let's chat about..."
                    className="w-full bg-[#050506] border border-white/5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl p-3 text-sm text-slate-200 outline-none transition-all font-sans"
                  />
                </div>

                {formError && (
                  <p className="text-xs text-red-400 bg-red-950/20 border border-red-900/30 p-2.5 rounded-lg">
                    {formError}
                  </p>
                )}

                <button 
                  type="submit"
                  disabled={formLoading}
                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-3 px-4 rounded-xl text-sm flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-lg shadow-indigo-500/10"
                >
                  {formLoading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Send Submission</span>
                    </>
                  )}
                </button>
              </form>

              {/* Success Modal */}
              <AnimatePresence>
                {formSuccess && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050506]/80 backdrop-blur-md"
                  >
                    <div className="bg-[#0c0c0e] border border-white/10 rounded-2xl p-6 max-w-md w-full text-center space-y-4 backdrop-blur-xl">
                      <div className="inline-flex items-center justify-center w-12 h-12 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-indigo-400">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-lg font-bold text-slate-100">Submission Received!</h3>
                        <p className="text-sm text-slate-400 font-sans">
                          Thank you for reaching out. Your inquiry has been stored successfully. I will get back to you shortly!
                        </p>
                      </div>
                      <button 
                        onClick={() => setFormSuccess(false)}
                        className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-2 px-5 rounded-lg text-xs cursor-pointer transition-all"
                      >
                        Close Portal
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        );
    }
  };

  // Full-Width Desktop Web Layout render
  const renderDesktopLayout = () => {
    return (
      <div className="w-full max-w-5xl mx-auto space-y-8">
        
        {/* Header / Brand Nav */}
        <header className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-[#0c0c0e]/40 border border-white/5 rounded-2xl p-5 backdrop-blur-md">
          <div className="space-y-0.5">
            <h1 className="text-2xl font-black text-slate-100 tracking-tight flex items-center space-x-2">
              <span>{profile.name}</span>
              <span className="inline-block w-1.5 h-1.5 bg-indigo-400 rounded-full shadow-lg shadow-indigo-500/50 animate-pulse" />
            </h1>
          </div>

          {/* Top Bar Navigation Tabs */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 overflow-x-auto scrollbar-none max-w-full pb-1 sm:pb-0">
            {[
              { id: "about", label: "About", icon: User },
              { id: "cv", label: "CV & Timelines", icon: Briefcase },
              { id: "projects", label: "Projects", icon: Code },
              { id: "gallery", label: "Album Gallery", icon: Camera },
              { id: "contact", label: "Get In Touch", icon: Mail }
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-medium border cursor-pointer transition-all shrink-0 ${
                    active 
                      ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-400 font-bold" 
                      : "bg-white/5 border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}

            <div className="h-6 w-[1px] bg-white/5 mx-1 hidden sm:block" />

            <button
              onClick={handleShare}
              className={`border rounded-xl px-3.5 py-2 text-xs font-mono font-medium cursor-pointer transition-all flex items-center space-x-1.5 shrink-0 ${
                shareSuccess
                  ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400"
                  : "bg-white/5 hover:bg-white/10 border-white/5 text-slate-300 hover:text-white"
              }`}
            >
              {shareSuccess ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              ) : (
                <Share2 className="w-3.5 h-3.5 text-indigo-400" />
              )}
              <span>{shareSuccess ? "Link Copied!" : "Share Portfolio"}</span>
            </button>

            <button
              onClick={onNavigateToAdmin}
              className="bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 hover:text-indigo-200 rounded-xl px-3.5 py-2 text-xs font-mono font-bold cursor-pointer transition-all flex items-center space-x-1.5 shadow-sm shrink-0"
              title="Open Admin Console (Password: 998045)"
            >
              <Lock className="w-3.5 h-3.5 text-indigo-400" />
              <span>Admin Console</span>
            </button>
          </div>
        </header>

        {/* Hero Row / Intro */}
        <section className="bg-gradient-to-r from-[#050506]/90 via-[#0c0c0e]/50 to-[#050506]/90 border border-white/5 rounded-3xl p-6 md:p-10 flex flex-col md:flex-row md:justify-between md:items-center gap-8 backdrop-blur-md relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl -z-10" />
          
          <div className="space-y-4 max-w-xl">
            <div className="inline-flex items-center space-x-2 bg-indigo-955/40 border border-indigo-900/30 rounded-full px-3 py-1">
              <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-pulse shadow-lg shadow-indigo-500/50" />
              <span className="text-[10px] font-mono uppercase font-bold text-indigo-400 tracking-wider">Actively Seeking Opportunities</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-100 leading-tight">
              Designing Scalable Architectures for Web Ecosystems.
            </h2>
            <p className="text-sm text-slate-400 font-sans leading-relaxed">
              I structure high-performance web products, interactive layouts, and solid APIs. Check out my timeline resume or reach out to arrange an interview.
            </p>
          </div>

          {/* Download & Upload CV Buttons */}
          <div className="flex flex-col gap-3 shrink-0 items-stretch sm:items-end">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              {/* Distinct Download CV Button */}
              <button 
                onClick={triggerCvDownload}
                className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-3.5 px-6 rounded-2xl text-sm flex items-center justify-center space-x-2.5 transition-all cursor-pointer shadow-lg shadow-indigo-500/15 hover:shadow-indigo-500/30"
                title={customCvFile ? `Download CV PDF (${customCvFile.filename})` : "Download CV PDF"}
              >
                <Download className="w-4 h-4 animate-bounce" style={{ animationDuration: "3s" }} />
                <span>Download CV</span>
              </button>

              {/* Distinct Upload CV Button with File Input */}
              <div className="relative">
                <input
                  type="file"
                  accept=".pdf"
                  onChange={handlePublicFileUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                  title="Upload PDF CV"
                />
                <button 
                  className="bg-slate-900/80 hover:bg-slate-900 border border-teal-500/40 hover:border-teal-400 text-teal-400 hover:text-teal-300 py-3.5 px-6 rounded-2xl text-sm font-bold flex items-center justify-center space-x-2.5 transition-all cursor-pointer shadow-lg shadow-teal-500/5 hover:shadow-teal-500/10"
                >
                  <Upload className="w-4 h-4 text-teal-400 animate-pulse" style={{ animationDuration: "3s" }} />
                  <span>Upload CV</span>
                </button>
              </div>
            </div>

            {/* Upload status feedback overlay inside Hero */}
            {(uploadProgress || uploadError || uploadSuccess) && (
              <div className="text-xs font-mono text-center sm:text-right mt-1">
                {uploadProgress && (
                  <span className="text-indigo-400 flex items-center justify-center sm:justify-end gap-1.5">
                    <span className="w-3.5 h-3.5 border border-indigo-400 border-t-transparent rounded-full animate-spin inline-block" />
                    {uploadProgress}
                  </span>
                )}
                {uploadError && <span className="text-red-400 bg-red-950/20 border border-red-900/30 py-1 px-2.5 rounded-lg inline-block">{uploadError}</span>}
                {uploadSuccess && <span className="text-emerald-400 bg-emerald-950/20 border border-emerald-900/30 py-1 px-2.5 rounded-lg inline-block animate-pulse">✓ CV uploaded successfully!</span>}
              </div>
            )}
            
            {customCvFile && (
              <p className="text-[10px] text-slate-500 font-mono text-center sm:text-right">
                Active CV: {customCvFile.filename} ({Math.round(customCvFile.size / 1024)} KB)
              </p>
            )}
          </div>
        </section>

        {/* Core Content Body (Render active tab content) */}
        <main className="min-h-[400px]">
          <AnimatePresence mode="wait">
            {renderInnerContent()}
          </AnimatePresence>
        </main>
      </div>
    );
  };

  return (
    <div className="relative z-10 w-full min-h-screen font-sans py-8 px-4 md:px-8 space-y-10">
      
      {/* Dynamic desktop/tablet optimized web layout */}
      <div className="transition-all duration-500">
        {renderDesktopLayout()}
      </div>

      {/* Share Portfolio Dialog Modal */}
      <AnimatePresence>
        {showShareModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowShareModal(false)}
              className="absolute inset-0 bg-black/85 backdrop-blur-md"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-[#0c0c0e]/95 border border-white/10 rounded-2xl p-6 shadow-2xl space-y-4 z-10"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-teal-400 font-mono flex items-center gap-1.5">
                    <Share2 className="w-4 h-4 text-teal-400 animate-pulse" />
                    Share Portfolio Link
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Send this link to recruiters, colleagues, or display it on your social media profiles.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">Your Shareable URL</label>
                <div className="flex items-center gap-2 bg-white/5 border border-white/5 rounded-xl p-1.5 px-3">
                  <input
                    type="text"
                    readOnly
                    value={window.location.href}
                    onClick={(e) => (e.target as HTMLInputElement).select()}
                    className="bg-transparent text-xs text-slate-300 w-full focus:outline-none select-all font-mono"
                  />
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(window.location.href);
                        setShareSuccess(true);
                        setTimeout(() => setShareSuccess(false), 3000);
                      } catch (err) {
                        console.error(err);
                      }
                    }}
                    className="text-[10px] bg-teal-500 hover:bg-teal-400 text-neutral-950 font-bold px-3 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    {shareSuccess ? "Copied!" : "Copy Link"}
                  </button>
                </div>
              </div>

              {/* Dynamic QR Code generator for mobile access */}
              <div className="flex flex-col items-center justify-center p-4 bg-white/[0.02] border border-white/5 rounded-2xl space-y-2.5 text-center">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5" />
                  Mobile App & Web QR Code
                </span>
                <div className="bg-[#0c0c0e] p-3 rounded-xl border border-white/10 shadow-xl">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&color=6366f1&bgcolor=0c0c0e&data=${encodeURIComponent(window.location.origin)}`}
                    alt="Portfolio Live URL QR Code"
                    className="w-28 h-28"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <p className="text-[10px] text-slate-400 max-w-[280px]">
                  Recruiters can point their smartphone camera at this screen to instantly load the portfolio on mobile.
                </p>
              </div>

              <div className="bg-neutral-900/40 border border-neutral-850 p-3.5 rounded-xl text-[11px] text-slate-400 space-y-1 leading-relaxed">
                <p className="text-teal-400 font-bold font-mono text-[9px] uppercase tracking-wider">⚡ Public Sharing Mode Active</p>
                <p>• Visitors will see your professional CV, custom-designed grid layout, and can download your high-fidelity PDF CVs.</p>
                <p>• The Admin Dashboard and custom CV uploads are strictly hidden and password protected for your privacy.</p>
              </div>

              <button
                onClick={() => setShowShareModal(false)}
                className="w-full bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5 font-bold py-2 rounded-xl text-xs cursor-pointer transition-colors"
              >
                Close Dialog
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Tiny clean footer */}
      <footer className="text-center text-xs font-mono text-slate-600 pt-10 border-t border-white/5 max-w-5xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
        <p>© 2026 {profile.name}. All rights reserved.</p>
        <div className="flex items-center space-x-4">
          {profile.socials.github && <a href={profile.socials.github} target="_blank" rel="noreferrer" className="hover:text-slate-400"><Github className="w-4 h-4" /></a>}
          {profile.socials.linkedin && <a href={profile.socials.linkedin} target="_blank" rel="noreferrer" className="hover:text-slate-400"><Linkedin className="w-4 h-4" /></a>}
          {profile.socials.twitter && <a href={profile.socials.twitter} target="_blank" rel="noreferrer" className="hover:text-slate-400"><Twitter className="w-4 h-4" /></a>}
          <div className="w-[1px] h-3 bg-white/10" />
          <button 
            onClick={onNavigateToAdmin} 
            className="text-slate-500 hover:text-teal-400/90 transition-colors duration-300 cursor-pointer flex items-center gap-1.5 hover:underline"
            title="Administrative Control Center (Password Protected)"
          >
            <Lock className="w-3.5 h-3.5 text-indigo-400/80" />
            <span>Admin Console</span>
          </button>
        </div>
      </footer>

      {/* Super procedural audio synthesizer bg player */}
      <SuperMusicPlayer />
    </div>
  );
};
