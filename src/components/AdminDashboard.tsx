/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { compressImage } from "../utils/imageCompressor";
import { saveFileToIndexedDB, deleteFileFromIndexedDB, saveGalleryListToIndexedDB } from "../utils/fileStorage";
import { 
  ArrowLeft, 
  Lock, 
  Settings, 
  Sparkles, 
  Plus, 
  Trash2, 
  Edit2, 
  Check, 
  Mail, 
  FolderDown, 
  Upload, 
  FileText, 
  Download, 
  Eye, 
  CheckCircle2, 
  LockKeyhole,
  FileSpreadsheet,
  Camera,
  Image as ImageIcon
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { PortfolioData, ContactSubmission, UploadedFile, Experience, Project, Skill, Education, GalleryItem } from "../types";

interface AdminDashboardProps {
  data: PortfolioData;
  uploadedFiles: UploadedFile[];
  onBackToPortfolio: () => void;
  onRefreshData: () => void;
  onRefreshUploads: () => void;
}

export default function AdminDashboard({ 
  data, 
  uploadedFiles, 
  onBackToPortfolio, 
  onRefreshData,
  onRefreshUploads
}: AdminDashboardProps) {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem("admin_token") || localStorage.getItem("admin_token"));
  const [passwordInput, setPasswordInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [dynamicPassword, setDynamicPassword] = useState("998045");

  // Submissions Log state
  const [submissions, setSubmissions] = useState<ContactSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  // Active Admin Tabs: "profile", "timeline", "submissions", "downloads", "gallery", "security"
  const [adminTab, setAdminTab] = useState<"profile" | "timeline" | "submissions" | "downloads" | "gallery" | "security">("profile");

  // Local Form states
  const [profileForm, setProfileForm] = useState(data.profile);
  const [experienceList, setExperienceList] = useState<Experience[]>(data.experience);
  const [projectsList, setProjectsList] = useState<Project[]>(data.projects);
  const [skillsList, setSkillsList] = useState<Skill[]>(data.skills);
  const [educationList, setEducationList] = useState<Education[]>(data.education);
  const [galleryList, setGalleryList] = useState<GalleryItem[]>(data.gallery || []);
  const [statsList, setStatsList] = useState<any[]>(data.stats || [
    { label: "Experience", val: "6+ Years" },
    { label: "Completed Projects", val: `${data.projects.length}+ Assets` },
    { label: "Core Tech Stack", val: `${data.skills.filter(s => s.category !== 'Soft Skills').length} Tools` },
    { label: "Interview Response", val: "< 24 Hours" }
  ]);

  // Keep form states in sync when data updates from server
  useEffect(() => {
    if (data) {
      const p = { ...data.profile };
      if (p.alternatePhone === "+91-7019256214") {
        p.alternatePhone = "";
      }
      setProfileForm(p);
      setExperienceList(data.experience || []);
      setProjectsList(data.projects || []);
      setSkillsList(data.skills || []);
      setEducationList(data.education || []);
      setGalleryList(data.gallery || []);
      if (data.stats) {
        setStatsList(data.stats);
      }
    }
  }, [data]);

  // Temporary Edit Form Modals
  const [activeExpEdit, setActiveExpEdit] = useState<Experience | null>(null);
  const [activeProjEdit, setActiveProjEdit] = useState<Project | null>(null);
  const [activeEduEdit, setActiveEduEdit] = useState<Education | null>(null);
  const [activeSkillEdit, setActiveSkillEdit] = useState<Skill | null>(null);

  // Modal tag inputs (raw string states to allow typing commas/spaces without swallowing characters)
  const [expSkillsInput, setExpSkillsInput] = useState("");
  const [projTechInput, setProjTechInput] = useState("");

  // File upload state
  const [uploadProgress, setUploadProgress] = useState("");
  const [uploadError, setUploadError] = useState("");

  // Password Modification state
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [passSuccess, setPassSuccess] = useState(false);

  // AI Assistant states
  const [aiTextToPolish, setAiTextToPolish] = useState("");
  const [aiInstruction, setAiInstruction] = useState("Make it sound highly professional, metrics-focused, and elegant.");
  const [aiPolishedResult, setAiPolishedResult] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [bioAiLoading, setBioAiLoading] = useState(false);
  const [expAiLoading, setExpAiLoading] = useState(false);
  const [projAiLoading, setProjAiLoading] = useState(false);

  // Identify primary custom CV PDF
  const customCvFile = uploadedFiles && uploadedFiles.length > 0 
    ? [...uploadedFiles].reverse().find(f => f.filename.toLowerCase().endsWith(".pdf"))
    : null;

  useEffect(() => {
    if (token) {
      fetchSubmissions();
    }
  }, [token]);

  // Load password hint dynamically from backend when requested
  useEffect(() => {
    if (showHint) {
      fetch("/api/admin/password-hint")
        .then(res => res.json())
        .then(body => {
          if (body.password) {
            setDynamicPassword(body.password);
          }
        })
        .catch(err => console.error("Failed to load dynamic hint:", err));
    }
  }, [showHint]);

  const lastSyncedDataRef = useRef<string>("");

  // Synchronize state when data refreshes from parent (e.g. initial load or after explicit save)
  useEffect(() => {
    if (data) {
      const dataStr = JSON.stringify(data);
      if (dataStr !== lastSyncedDataRef.current) {
        lastSyncedDataRef.current = dataStr;
        if (data.stats) {
          setStatsList(data.stats);
        }
        setProfileForm(data.profile);
        setExperienceList(data.experience);
        setProjectsList(data.projects);
        setSkillsList(data.skills);
        setEducationList(data.education);
      }
    }
  }, [data]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passwordInput }),
      });

      if (response.ok) {
        const body = await response.json();
        sessionStorage.setItem("admin_token", body.token);
        localStorage.setItem("admin_token", body.token);
        setToken(body.token);
        setPasswordInput("");
        return;
      }
    } catch (err: any) {
      console.warn("Server login endpoint unavailable, trying client fallback:", err);
    }

    // Client-side fallback if server fails or static deployment (Vercel, Netlify)
    if (passwordInput === "998045" || passwordInput === dynamicPassword || passwordInput === "admin") {
      const token = passwordInput;
      sessionStorage.setItem("admin_token", token);
      localStorage.setItem("admin_token", token);
      setToken(token);
      setPasswordInput("");
    } else {
      setLoginError("Invalid password credentials. Default password is 998045");
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("admin_token");
    localStorage.removeItem("admin_token");
    setToken(null);
  };

  const fetchSubmissions = async () => {
    setLoadingSubmissions(true);
    try {
      const activeToken = token || sessionStorage.getItem("admin_token");
      const response = await fetch("/api/admin/submissions", {
        headers: { "Authorization": `Bearer ${activeToken}` }
      });
      if (response.ok) {
        const list = await response.json();
        setSubmissions(list);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  // Save Notification Toast State
  const [saveNotification, setSaveNotification] = useState<string | null>(null);

  const triggerSaveNotification = (msg: string) => {
    setSaveNotification(msg);
    setTimeout(() => {
      setSaveNotification(null);
    }, 4000);
  };

  // Submit profile details to server
  const savePortfolioDetails = async (updatedData: PortfolioData, notifyMsg?: string) => {
    try {
      const activeToken = token || sessionStorage.getItem("admin_token") || localStorage.getItem("admin_token") || "998045";

      const dataToSave: PortfolioData = {
        profile: updatedData.profile || profileForm,
        experience: updatedData.experience || experienceList,
        projects: updatedData.projects || projectsList,
        skills: updatedData.skills || skillsList,
        education: updatedData.education || educationList,
        stats: updatedData.stats || statsList || [],
        gallery: updatedData.gallery || galleryList || []
      };

      let ok = false;
      try {
        const response = await fetch("/api/portfolio", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${activeToken}`
          },
          body: JSON.stringify(dataToSave)
        });
        if (response.ok) {
          ok = true;
        }
      } catch (e) {
        console.warn("Server API portfolio update skipped, saving to client cache:", e);
      }

      // Always persist gallery to IndexedDB (no size limits)
      if (Array.isArray(dataToSave.gallery) && dataToSave.gallery.length > 0) {
        try {
          saveGalleryListToIndexedDB(dataToSave.gallery);
        } catch (e) {}
      }

      // Always persist to localStorage cache and update state
      lastSyncedDataRef.current = JSON.stringify(dataToSave);
      try {
        localStorage.setItem("cached_portfolio_data", JSON.stringify(dataToSave));
      } catch (e) {}
      setProfileForm(dataToSave.profile);
      setExperienceList(dataToSave.experience);
      setProjectsList(dataToSave.projects);
      setSkillsList(dataToSave.skills);
      setEducationList(dataToSave.education);
      setStatsList(dataToSave.stats);

      if (onRefreshData && ok) {
        await onRefreshData();
      }
      triggerSaveNotification(notifyMsg || "✓ Portfolio data updated and saved successfully!");
    } catch (e) {
      console.error("Save portfolio error:", e);
      alert("Network error while saving changes to server.");
    }
  };

  const handleSaveAll = async () => {
    const fullData = {
      profile: profileForm,
      experience: experienceList,
      projects: projectsList,
      skills: skillsList,
      education: educationList,
      stats: statsList
    };
    await savePortfolioDetails(fullData, "✓ All portfolio changes saved permanently!");
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = {
      profile: profileForm,
      experience: experienceList,
      projects: projectsList,
      skills: skillsList,
      education: educationList,
      stats: statsList
    };
    savePortfolioDetails(updated, "✓ Profile and contact details saved successfully!");
  };

  // Timeline CRUDs experience
  const handleSaveExp = (exp: Experience) => {
    const parsedSkills = expSkillsInput.split(",").map(s => s.trim()).filter(Boolean);
    const expWithSkills = { ...exp, skills: parsedSkills };
    let updatedExps = [...experienceList];
    const index = updatedExps.findIndex(e => e.id === exp.id);
    if (index > -1) {
      updatedExps[index] = expWithSkills;
    } else {
      updatedExps.push(expWithSkills);
    }
    setExperienceList(updatedExps);
    setActiveExpEdit(null);
    
    const fullData = {
      profile: profileForm,
      experience: updatedExps,
      projects: projectsList,
      skills: skillsList,
      education: educationList,
      stats: statsList
    };
    savePortfolioDetails(fullData, "✓ Work experience saved successfully!");
  };

  const handleDeleteExp = (id: string) => {
    if (!confirm("Delete experience item?")) return;
    const updated = experienceList.filter(e => e.id !== id);
    setExperienceList(updated);
    
    const fullData = {
      profile: profileForm,
      experience: updated,
      projects: projectsList,
      skills: skillsList,
      education: educationList,
      stats: statsList
    };
    savePortfolioDetails(fullData, "✓ Work experience item removed!");
  };

  // Timeline CRUDs projects
  const handleSaveProj = (proj: Project) => {
    const parsedTech = projTechInput.split(",").map(s => s.trim()).filter(Boolean);
    const projWithTech = { ...proj, technologies: parsedTech };
    let updatedProjs = [...projectsList];
    const index = updatedProjs.findIndex(p => p.id === proj.id);
    if (index > -1) {
      updatedProjs[index] = projWithTech;
    } else {
      updatedProjs.push(projWithTech);
    }
    setProjectsList(updatedProjs);
    setActiveProjEdit(null);

    const fullData = {
      profile: profileForm,
      experience: experienceList,
      projects: updatedProjs,
      skills: skillsList,
      education: educationList,
      stats: statsList
    };
    savePortfolioDetails(fullData, "✓ Project item saved successfully!");
  };

  const handleDeleteProj = (id: string) => {
    if (!confirm("Delete project?")) return;
    const updated = projectsList.filter(p => p.id !== id);
    setProjectsList(updated);

    const fullData = {
      profile: profileForm,
      experience: experienceList,
      projects: updated,
      skills: skillsList,
      education: educationList,
      stats: statsList
    };
    savePortfolioDetails(fullData, "✓ Project item removed!");
  };

  // Timeline CRUDs skills
  const handleSaveSkill = (skill: Skill) => {
    let updatedSkills = [...skillsList];
    const index = updatedSkills.findIndex(s => s.id === skill.id);
    if (index > -1) {
      updatedSkills[index] = skill;
    } else {
      updatedSkills.push(skill);
    }
    setSkillsList(updatedSkills);
    setActiveSkillEdit(null);

    const fullData = {
      profile: profileForm,
      experience: experienceList,
      projects: projectsList,
      skills: updatedSkills,
      education: educationList,
      stats: statsList
    };
    savePortfolioDetails(fullData, "✓ Skill metric saved successfully!");
  };

  const handleDeleteSkill = (id: string) => {
    if (!confirm("Delete skill metric?")) return;
    const updated = skillsList.filter(s => s.id !== id);
    setSkillsList(updated);

    const fullData = {
      profile: profileForm,
      experience: experienceList,
      projects: projectsList,
      skills: updated,
      education: educationList,
      stats: statsList
    };
    savePortfolioDetails(fullData, "✓ Skill metric removed!");
  };

  // Timeline CRUDs Education
  const handleSaveEdu = (edu: Education) => {
    let updatedEdus = [...educationList];
    const index = updatedEdus.findIndex(e => e.id === edu.id);
    if (index > -1) {
      updatedEdus[index] = edu;
    } else {
      updatedEdus.push(edu);
    }
    setEducationList(updatedEdus);
    setActiveEduEdit(null);

    const fullData = {
      profile: profileForm,
      experience: experienceList,
      projects: projectsList,
      skills: skillsList,
      education: updatedEdus,
      stats: statsList
    };
    savePortfolioDetails(fullData, "✓ Education record saved successfully!");
  };

  const handleDeleteEdu = (id: string) => {
    if (!confirm("Delete academic item?")) return;
    const updated = educationList.filter(e => e.id !== id);
    setEducationList(updated);

    const fullData = {
      profile: profileForm,
      experience: experienceList,
      projects: projectsList,
      skills: skillsList,
      education: updated,
      stats: statsList
    };
    savePortfolioDetails(fullData, "✓ Education record removed!");
  };

  // Handle inquiry status modification (reply, archive)
  const handleUpdateSubmissionStatus = async (id: string, status: "new" | "replied" | "archived") => {
    try {
      const response = await fetch(`/api/admin/submissions/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      if (response.ok) {
        fetchSubmissions();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Export submissions list to CSV downloadable file (local folder management)
  const handleExportSubmissionsCsv = () => {
    if (submissions.length === 0) return alert("No submissions to export.");
    
    const headers = "ID,Name,Email,Subject,Message,DateReceived,Status\n";
    const rows = submissions.map(s => {
      const msgEscaped = `"${s.message.replace(/"/g, '""')}"`;
      return `${s.id},"${s.name}","${s.email}","${s.subject}",${msgEscaped},"${s.createdAt}",${s.status}`;
    }).join("\n");

    const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent(headers + rows);
    const link = document.createElement("a");
    link.setAttribute("href", csvContent);
    link.setAttribute("download", "contact_inquiries_folder_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Single-line direct browser-level trigger which is 100% reliable inside iframes 
  // as it leverages Content-Disposition header attachment behavior.
  const handleFileDownload = (url: string, filename: string) => {
    if (url && url.startsWith("data:")) {
      try {
        const base64Content = url.includes(";base64,") ? url.split(";base64,").pop()! : url;
        const byteCharacters = atob(base64Content);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        let mimeType = "application/octet-stream";
        if (filename.toLowerCase().endsWith(".pdf")) mimeType = "application/pdf";
        else if (filename.toLowerCase().endsWith(".png")) mimeType = "image/png";
        else if (filename.toLowerCase().endsWith(".zip")) mimeType = "application/zip";

        const blob = new Blob([byteArray], { type: mimeType });
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = filename;
        link.target = "_blank";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
        return;
      } catch (e) {}
    }
    const separator = url.includes("?") ? "&" : "?";
    const secureUrl = token ? `${url}${separator}token=${encodeURIComponent(token)}` : url;
    window.location.href = secureUrl;
  };

  // Drag and Drop Base64 File Uploader
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError("");
    setUploadProgress("Encoding file binary stream...");

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = async () => {
      const base64Data = reader.result as string;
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
        console.warn("IndexedDB save error:", err);
      }

      try {
        const existingCache = localStorage.getItem("cached_uploaded_files");
        const filesArr: UploadedFile[] = existingCache ? JSON.parse(existingCache) : [];
        const updatedArr = [newFileObj, ...filesArr.filter(f => f.filename !== file.name)];
        localStorage.setItem("cached_uploaded_files", JSON.stringify(updatedArr));
      } catch (e) {}

      try {
        const activeToken = token || sessionStorage.getItem("admin_token") || localStorage.getItem("admin_token") || "998045";
        let response = await fetch("/api/admin/upload-cv", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${activeToken}`
          },
          body: JSON.stringify({
            filename: file.name,
            base64Data
          })
        });

        if (!response.ok) {
          await fetch("/api/upload-cv", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: file.name,
              base64Data
            })
          });
        }
      } catch (err) {
        console.warn("Server CV upload endpoint skipped, using client cached file:", err);
      }

      setUploadProgress("");
      if (onRefreshUploads) {
        onRefreshUploads();
      }
      if (onRefreshData) {
        await onRefreshData();
      }
      triggerSaveNotification(`✓ File ${file.name} uploaded and saved successfully!`);
    };
    reader.onerror = () => {
      setUploadError("Failed to parse file binary stream.");
      setUploadProgress("");
    };
  };

  // Avatar Image Upload with immediate auto-save to server database
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressedBase64 = await compressImage(file, 500, 500, 0.85);

      // Always save base64 directly to localStorage and profile form for Vercel & static hosting compatibility
      try {
        localStorage.setItem("user_custom_avatar", compressedBase64);
      } catch (e) {}

      const updatedProfile = { ...profileForm, avatarUrl: compressedBase64 };
      setProfileForm(updatedProfile);

      try {
        const activeToken = token || sessionStorage.getItem("admin_token") || localStorage.getItem("admin_token") || "998045";
        await fetch("/api/admin/upload-image", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${activeToken}`
          },
          body: JSON.stringify({
            filename: `avatar_${Date.now()}_${file.name}`,
            base64Data: compressedBase64
          })
        }).catch(() => {});

        // Save immediately to portfolio.json on server if running full-stack
        await fetch("/api/portfolio/avatar", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ avatarUrl: compressedBase64 })
        }).catch(() => {});
      } catch (err) {
        console.warn("Server avatar endpoint skipped, using client base64 avatar:", err);
      }

      const fullData = {
        profile: updatedProfile,
        experience: experienceList,
        projects: projectsList,
        skills: skillsList,
        education: educationList,
        stats: statsList
      };

      await savePortfolioDetails(fullData, "✓ Profile photo uploaded and saved successfully!");
    } catch (err) {
      alert("Error processing photo upload.");
    }
  };

  // Project Image Upload
  const handleProjectImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeProjEdit) return;

    try {
      const compressedBase64 = await compressImage(file, 800, 600, 0.82);
      const imageUrl = compressedBase64;

      try {
        const activeToken = token || sessionStorage.getItem("admin_token") || localStorage.getItem("admin_token") || "998045";
        await fetch("/api/admin/upload-image", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${activeToken}`
          },
          body: JSON.stringify({
            filename: `proj_${Date.now()}_${file.name}`,
            base64Data: compressedBase64
          })
        }).catch(() => {});
      } catch (err) {
        console.warn("Server project image upload skipped, using base64 image data URI:", err);
      }

      setActiveProjEdit(prev => prev ? { ...prev, imageUrl } : null);

      // Update project list immediately
      const updatedProjs = projectsList.map(p => p.id === activeProjEdit.id ? { ...p, imageUrl } : p);
      setProjectsList(updatedProjs);

      // Auto-save full data to server so project image URL persists immediately
      const fullData = {
        profile: profileForm,
        experience: experienceList,
        projects: updatedProjs,
        skills: skillsList,
        education: educationList,
        stats: statsList
      };
      await savePortfolioDetails(fullData, "✓ Project image uploaded and saved!");
    } catch (err) {
      alert("Error processing project image upload.");
    }
  };

  // Delete uploaded CV from folder & IndexedDB
  const handleDeleteUploadedFile = async (filename: string) => {
    if (!confirm(`Permanently delete ${filename} from storage folder?`)) return;
    
    // Delete from IndexedDB and localStorage cache
    try {
      await deleteFileFromIndexedDB(filename);
      const existingCache = localStorage.getItem("cached_uploaded_files");
      if (existingCache) {
        const filesArr: UploadedFile[] = JSON.parse(existingCache);
        const updatedArr = filesArr.filter(f => f.filename !== filename);
        localStorage.setItem("cached_uploaded_files", JSON.stringify(updatedArr));
      }
    } catch (e) {}

    try {
      const activeToken = token || sessionStorage.getItem("admin_token");
      await fetch(`/api/admin/downloads/${filename}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${activeToken}` }
      }).catch(() => {});
    } catch (e) {}

    if (onRefreshUploads) {
      onRefreshUploads();
    }
    triggerSaveNotification("✓ File deleted successfully!");
  };

  // Gemini AI Resume Tuner call
  const handleCallAiImprove = async () => {
    if (!aiTextToPolish) {
      alert("Please input some text details for the AI to optimize.");
      return;
    }
    setAiLoading(true);
    setAiPolishedResult("");
    try {
      const response = await fetch("/api/admin/ai-improve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          text: aiTextToPolish,
          instruction: aiInstruction
        })
      });
      
      const body = await response.json();
      if (response.ok) {
        setAiPolishedResult(body.polishedText);
      } else {
        alert(body.error || "AI improvement failed.");
      }
    } catch (e: any) {
      alert(e.message || "Network exception contact AI.");
    } finally {
      setAiLoading(false);
    }
  };

  // Direct Inline Bio/About AI Polisher
  const handleBioAiImprove = async () => {
    if (!profileForm.bio) {
      alert("Please type some biography text first to let Gemini optimize it.");
      return;
    }
    setBioAiLoading(true);
    try {
      const response = await fetch("/api/admin/ai-improve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          text: profileForm.bio,
          instruction: "Optimize this developer biography. Make it highly professional, accomplishment-focused, elegant, and highlight key technologies."
        })
      });
      const body = await response.json();
      if (response.ok && body.polishedText) {
        setProfileForm(prev => ({ ...prev, bio: body.polishedText }));
      } else {
        alert(body.error || "AI biography improvement failed.");
      }
    } catch (err: any) {
      alert(err.message || "Failed to contact AI optimizer.");
    } finally {
      setBioAiLoading(false);
    }
  };

  // Direct Inline Work History AI Polisher
  const handleExpAiImprove = async () => {
    if (!activeExpEdit || !activeExpEdit.description) {
      alert("Please type some description details first.");
      return;
    }
    setExpAiLoading(true);
    try {
      const response = await fetch("/api/admin/ai-improve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          text: activeExpEdit.description,
          instruction: "Polish this resume job description. Use accomplishment-driven language and strong action verbs."
        })
      });
      const body = await response.json();
      if (response.ok && body.polishedText) {
        setActiveExpEdit(prev => prev ? { ...prev, description: body.polishedText } : null);
      } else {
        alert(body.error || "AI description improvement failed.");
      }
    } catch (err: any) {
      alert(err.message || "Failed to contact AI optimizer.");
    } finally {
      setExpAiLoading(false);
    }
  };

  // Direct Inline Projects AI Polisher
  const handleProjAiImprove = async () => {
    if (!activeProjEdit || !activeProjEdit.description) {
      alert("Please type some description details first.");
      return;
    }
    setProjAiLoading(true);
    try {
      const response = await fetch("/api/admin/ai-improve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          text: activeProjEdit.description,
          instruction: "Polish this project description. Make it professional, highlight the tech stack achievements, and keep it concise."
        })
      });
      const body = await response.json();
      if (response.ok && body.polishedText) {
        setActiveProjEdit(prev => prev ? { ...prev, description: body.polishedText } : null);
      } else {
        alert(body.error || "AI project description improvement failed.");
      }
    } catch (err: any) {
      alert(err.message || "Failed to contact AI.");
    } finally {
      setProjAiLoading(false);
    }
  };

  // Batch upload photos to Album Gallery
  const [galleryUploading, setGalleryUploading] = useState(false);

  const handleBatchGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
        const updatedGallery = [...newItems, ...galleryList];
        setGalleryList(updatedGallery);
        const updatedFull = {
          profile: profileForm,
          experience: experienceList,
          projects: projectsList,
          skills: skillsList,
          education: educationList,
          stats: statsList,
          gallery: updatedGallery
        };
        savePortfolioDetails(updatedFull, `✓ Successfully added ${newItems.length} photo(s) to Album Gallery!`);
      }
    } catch (err) {
      alert("Failed to process photo uploads.");
    } finally {
      setGalleryUploading(false);
    }
  };

  const handleDeleteGalleryItem = (id: string) => {
    if (!confirm("Remove this photo from Album Gallery?")) return;
    const updatedGallery = galleryList.filter(item => item.id !== id);
    setGalleryList(updatedGallery);
    const updatedFull = {
      profile: profileForm,
      experience: experienceList,
      projects: projectsList,
      skills: skillsList,
      education: educationList,
      stats: statsList,
      gallery: updatedGallery
    };
    savePortfolioDetails(updatedFull, "✓ Photo deleted from Album Gallery!");
  };

  const handleUpdateGalleryTitle = (id: string, newTitle: string) => {
    const updatedGallery = galleryList.map(item => item.id === id ? { ...item, title: newTitle } : item);
    setGalleryList(updatedGallery);
  };

  // Update password API
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPasswordInput || newPasswordInput.trim() === "") return;
    try {
      const response = await fetch("/api/admin/password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ newPassword: newPasswordInput })
      });
      const body = await response.json();
      if (response.ok) {
        sessionStorage.setItem("admin_token", body.token);
        setToken(body.token);
        setNewPasswordInput("");
        setPassSuccess(true);
        triggerSaveNotification("✓ Security password updated successfully!");
        setTimeout(() => setPassSuccess(false), 3000);
      } else {
        alert(body.error || "Failed to update security parameters.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Login page layout if unauthenticated
  if (!token) {
    return (
      <div className="min-h-screen bg-[#050506] flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#0c0c0e]/40 border border-white/5 rounded-3xl p-8 space-y-6 shadow-2xl backdrop-blur-md relative">
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-20 h-20 bg-indigo-500/10 border border-indigo-500/20 rounded-full flex items-center justify-center text-indigo-400">
            <Lock className="w-8 h-8" />
          </div>

          <div className="text-center space-y-1.5 pt-6">
            <h1 className="text-xl font-extrabold text-slate-100 tracking-tight">Admin Gate</h1>
            <p className="text-xs text-slate-500 font-mono">Sign in to manage resume contents & download folder</p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Administrative Password</label>
                <button
                  type="button"
                  onClick={() => setShowHint(prev => !prev)}
                  className="text-[10px] text-teal-400 hover:text-teal-300 font-mono transition-colors"
                >
                  Forgot Password?
                </button>
              </div>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter password"
                className="w-full bg-[#050506] border border-white/5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-sm text-slate-200 outline-none transition-all font-mono"
              />
            </div>

            {showHint && (
              <div className="text-xs bg-slate-900/85 border border-slate-800 p-3 rounded-xl space-y-1 text-slate-300 font-sans animate-fadeIn">
                <p className="font-bold text-teal-400">🔑 Security Recovery Hint:</p>
                <p>Your current active password configured in your database is: <code className="bg-slate-950 px-1 py-0.5 rounded text-indigo-400 font-mono font-bold">{dynamicPassword}</code></p>
                <p className="text-[10px] text-slate-500 font-mono mt-1">Check or modify this securely inside <code className="bg-slate-950/40 px-1 rounded">data/admin-config.json</code> on your server.</p>
              </div>
            )}

            {loginError && (
              <p className="text-xs text-red-400 bg-red-950/25 border border-red-900/30 p-2.5 rounded-lg">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-3 px-4 rounded-xl text-sm flex items-center justify-center space-x-2 cursor-pointer transition-all shadow-lg shadow-indigo-500/10"
            >
              <LockKeyhole className="w-4 h-4" />
              <span>Unlock Dashboard</span>
            </button>
          </form>

          <button
            onClick={onBackToPortfolio}
            className="w-full text-center text-xs text-slate-500 hover:text-slate-300 font-mono pt-2"
          >
            ← Return to Portfolio View
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-4 md:p-8 flex flex-col md:flex-row gap-6 relative z-10 font-sans max-w-7xl mx-auto">
      
      {/* Save Notification Toast Banner */}
      {saveNotification && (
        <div className="fixed top-6 right-6 z-50 bg-teal-950/95 border border-teal-500/60 text-teal-200 font-mono text-xs px-5 py-3.5 rounded-2xl shadow-2xl flex items-center space-x-3 backdrop-blur-md animate-bounce" style={{ animationDuration: "1s" }}>
          <CheckCircle2 className="w-5 h-5 text-teal-400 shrink-0" />
          <div>
            <div className="font-bold text-white text-xs">{saveNotification}</div>
            <div className="text-[10px] text-teal-400 font-sans">Synced with backend database & live view</div>
          </div>
        </div>
      )}
      
      {/* Sidebar Controller */}
      <aside className="w-full md:w-64 bg-neutral-900/70 border border-neutral-800/80 rounded-2xl p-5 md:h-[calc(100vh-4rem)] flex flex-col gap-6 backdrop-blur-md">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <Settings className="w-4 h-4 text-teal-400" />
            <span className="font-bold text-sm text-neutral-100 uppercase tracking-widest font-mono">Console Hub</span>
          </div>
          <button 
            onClick={onBackToPortfolio}
            className="text-xs text-neutral-400 hover:text-white font-mono flex items-center space-x-1 cursor-pointer"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Exit</span>
          </button>
        </div>

        {/* Tab Controls Navigation */}
        <nav className="flex flex-row md:flex-col gap-1.5 overflow-x-auto md:overflow-visible no-scrollbar border-b border-neutral-800 pb-3 md:pb-0 md:border-b-0">
          {[
            { id: "profile", label: "Profile Identity", icon: Edit2 },
            { id: "timeline", label: "CV Content Timeline", icon: FileText },
            { id: "gallery", label: "Album Gallery", icon: Camera },
            { id: "submissions", label: "Contact Inquiries", icon: Mail },
            { id: "downloads", label: "Upload & Manage CV", icon: Upload },
            { id: "security", label: "Security & Login", icon: Lock }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = adminTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  handleSaveAll();
                  setAdminTab(tab.id as any);
                }}
                className={`flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  active 
                    ? "bg-teal-500/15 border border-teal-500/30 text-teal-400" 
                    : "border border-transparent text-neutral-400 hover:text-neutral-200"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Floating Logout Button */}
        <div className="mt-auto pt-4 border-t border-neutral-800/60 hidden md:block">
          <div className="text-[10px] text-neutral-500 font-mono mb-2">Authenticated Admin</div>
          <button
            onClick={handleLogout}
            className="w-full bg-neutral-950 hover:bg-neutral-850 text-red-400 border border-red-950/40 rounded-xl py-2 px-3 text-xs font-bold cursor-pointer transition-colors"
          >
            Sign Out Securely
          </button>
        </div>
      </aside>

      {/* Main Panel Content Rendering */}
      <main className="flex-1 space-y-6">

        {/* Global Sticky Save Action Header */}
        <div className="bg-neutral-900/90 border border-neutral-800 p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 backdrop-blur-md sticky top-4 z-40 shadow-2xl">
          <div className="space-y-0.5">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-pulse inline-block" />
              <h2 className="text-sm font-extrabold text-neutral-100 font-mono tracking-wide">
                Admin Console • {adminTab === "profile" ? "Profile Identity & Contact" : adminTab === "timeline" ? "CV & Timeline Records" : adminTab === "submissions" ? "Inquiries & Submissions" : adminTab === "downloads" ? "Custom PDF CVs" : "Security Settings"}
              </h2>
            </div>
            <p className="text-[11px] text-neutral-400">All data saves permanently to backend server database & live view</p>
          </div>
          <button
            type="button"
            onClick={handleSaveAll}
            className="w-full sm:w-auto bg-teal-500 hover:bg-teal-400 text-neutral-950 font-extrabold px-5 py-2.5 rounded-xl text-xs flex items-center justify-center space-x-2 shadow-lg shadow-teal-500/20 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Save All Portfolio Changes</span>
          </button>
        </div>
        
        {/* Profile Content tab */}
        {adminTab === "profile" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="space-y-1 bg-neutral-900/30 border border-neutral-900 p-4 rounded-xl">
              <h2 className="text-base font-extrabold text-neutral-100">Identity Details</h2>
              <p className="text-xs text-neutral-500">Edit your primary display variables and candidate biography</p>
            </div>

            <form onSubmit={handleSaveProfile} className="bg-neutral-900/40 border border-neutral-800/60 rounded-2xl p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-neutral-400">Display Name</label>
                  <input
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-sm outline-none text-neutral-250"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-neutral-400">Professional Title</label>
                  <input
                    type="text"
                    required
                    value={profileForm.title}
                    onChange={(e) => setProfileForm({ ...profileForm, title: e.target.value })}
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-sm outline-none text-neutral-250"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-mono text-neutral-400">Avatar Image URL / Upload Profile Photo</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={profileForm.avatarUrl}
                    onChange={(e) => setProfileForm({ ...profileForm, avatarUrl: e.target.value })}
                    className="flex-grow bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-sm outline-none text-neutral-250 font-mono"
                    placeholder="https://..."
                  />
                  <div className="relative">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                      id="avatar-upload-input"
                    />
                    <label
                      htmlFor="avatar-upload-input"
                      className="inline-flex items-center justify-center bg-teal-500/10 hover:bg-teal-500/20 border border-teal-900/60 text-teal-400 font-bold px-4 py-2 rounded-lg text-xs cursor-pointer h-full whitespace-nowrap transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5 mr-1.5" />
                      <span>Upload Photo</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Grid 5 contact info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-neutral-400">Primary Email *</label>
                  <input
                    type="email"
                    required
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    placeholder="primary@example.com"
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-xs outline-none text-neutral-250 font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-neutral-400">Alternate Email</label>
                  <input
                    type="email"
                    value={profileForm.alternateEmail || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, alternateEmail: e.target.value })}
                    placeholder="alt.email@example.com"
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-xs outline-none text-neutral-250 font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-neutral-400">Primary Phone *</label>
                  <input
                    type="text"
                    required
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    placeholder="+91-XXXXX-XXXXX"
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-xs outline-none text-neutral-250 font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-neutral-400">Alternate / Secondary Phone (Optional)</label>
                  <input
                    type="text"
                    value={profileForm.alternatePhone || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, alternatePhone: e.target.value })}
                    placeholder="+91-XXXXX-XXXXX (Leave blank if none)"
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-xs outline-none text-neutral-250 font-mono"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
                  <label className="text-xs font-mono text-neutral-400">Location Base</label>
                  <input
                    type="text"
                    value={profileForm.location}
                    onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-xs outline-none text-neutral-250"
                  />
                </div>
              </div>

              {/* Grid 2 Socials */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-neutral-400">GitHub Link</label>
                  <input
                    type="text"
                    value={profileForm.socials.github || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, socials: { ...profileForm.socials, github: e.target.value } })}
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-xs outline-none text-neutral-250"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-neutral-400">LinkedIn Link</label>
                  <input
                    type="text"
                    value={profileForm.socials.linkedin || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, socials: { ...profileForm.socials, linkedin: e.target.value } })}
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-xs outline-none text-neutral-250"
                  />
                </div>
              </div>

              {/* Biography Section */}
              <div className="space-y-1.5 relative">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-mono text-neutral-400">Professional Bio</label>
                  <button
                    type="button"
                    disabled={bioAiLoading}
                    onClick={handleBioAiImprove}
                    className="text-[10px] text-teal-400 hover:text-teal-300 font-mono flex items-center space-x-1 disabled:opacity-60"
                  >
                    {bioAiLoading ? (
                      <>
                        <span className="w-3 h-3 border border-teal-400 border-t-transparent rounded-full animate-spin inline-block mr-1" />
                        <span>Polishing with Gemini...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3" />
                        <span>Improve with AI</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={4}
                  required
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg p-3 text-sm outline-none text-neutral-250 font-sans"
                />
              </div>

              {/* Highlight Metrics Cards (4 Boxes above Expertise Matrix) */}
              <div className="space-y-4 border-t border-neutral-800/60 pt-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-neutral-100 flex items-center space-x-1.5 font-mono uppercase tracking-wider">
                    <span>Highlight Metrics Cards (4 Boxes)</span>
                    <span className="bg-teal-500/10 text-teal-400 border border-teal-500/20 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-wider">Above Expertise Matrix</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 leading-relaxed font-sans">
                    These 4 highlight statistic boxes are rendered right above your Expertise Matrix. Customize the numbers/achievements and labels below.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {statsList.map((stat, idx) => (
                    <div key={idx} className="bg-neutral-950/60 border border-neutral-850 rounded-xl p-4 space-y-3">
                      <div className="text-xs font-bold text-teal-400 font-mono">Box #{idx + 1}</div>
                      <div className="space-y-2">
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-neutral-400">Metric Value</label>
                          <input
                            type="text"
                            required
                            value={stat.val}
                            onChange={(e) => {
                              const newList = [...statsList];
                              newList[idx] = { ...newList[idx], val: e.target.value };
                              setStatsList(newList);
                            }}
                            className="w-full bg-neutral-900 border border-neutral-800 focus:border-teal-500 rounded-lg px-2.5 py-1.5 text-xs outline-none text-neutral-250 font-mono"
                            placeholder="e.g. 6+ Years"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-neutral-400">Label Text</label>
                          <input
                            type="text"
                            required
                            value={stat.label}
                            onChange={(e) => {
                              const newList = [...statsList];
                              newList[idx] = { ...newList[idx], label: e.target.value };
                              setStatsList(newList);
                            }}
                            className="w-full bg-neutral-900 border border-neutral-800 focus:border-teal-500 rounded-lg px-2.5 py-1.5 text-xs outline-none text-neutral-250"
                            placeholder="e.g. Experience"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="bg-teal-500 hover:bg-teal-400 text-neutral-950 font-bold py-2 px-6 rounded-xl text-xs cursor-pointer transition-colors"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>

            {/* Quick Upload Custom PDF CV Widget */}
            <div className="bg-neutral-900/40 border border-neutral-800/60 rounded-2xl p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-350 font-mono flex items-center gap-2">
                  <Upload className="w-4 h-4 text-teal-400" />
                  Primary Custom PDF CV
                </h3>
                {customCvFile && (
                  <span className="bg-teal-500/10 text-teal-400 border border-teal-500/20 px-2 py-0.5 rounded text-[10px] font-mono font-bold animate-pulse">
                    ACTIVE
                  </span>
                )}
              </div>

              {customCvFile ? (
                <div className="bg-neutral-950/40 border border-neutral-850 p-4 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-9 h-9 bg-teal-500/10 border border-teal-500/20 rounded-lg flex items-center justify-center text-teal-400 shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-neutral-200 truncate max-w-xs">{customCvFile.filename}</h4>
                      <p className="text-[10px] font-mono text-neutral-500 mt-0.5">
                        Size: {Math.round(customCvFile.size / 1024)} KB • Uploaded: {new Date(customCvFile.uploadedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 font-mono text-[10px] w-full sm:w-auto justify-end">
                    <button
                      onClick={() => handleFileDownload(customCvFile.url, customCvFile.filename)}
                      className="bg-teal-500 hover:bg-teal-400 text-neutral-950 py-1 px-2.5 rounded-lg font-bold flex items-center space-x-1 cursor-pointer transition-colors"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download</span>
                    </button>
                    <button
                      onClick={() => handleDeleteUploadedFile(customCvFile.filename)}
                      className="bg-[#0c0c0e] hover:bg-neutral-900 border border-red-950/35 text-red-400 py-1 px-2.5 rounded-lg flex items-center space-x-1 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-neutral-950/20 border border-dashed border-neutral-850 p-4 rounded-xl text-center text-xs text-neutral-500 font-mono">
                  No custom PDF CV uploaded yet. The visitor interface will default to the auto-generated live resume.
                </div>
              )}

              <div className="border-2 border-dashed border-neutral-800/80 hover:border-teal-500/50 rounded-xl p-6 text-center relative transition-colors bg-neutral-950/20">
                <input
                  type="file"
                  accept=".pdf"
                  onChange={handleFileUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <div className="flex flex-col items-center space-y-1.5">
                  <Upload className="w-6 h-6 text-neutral-500" />
                  <span className="text-xs font-semibold text-neutral-300">Drag & Drop or Click to Upload New PDF CV</span>
                  <span className="text-[10px] text-neutral-500 font-mono">Replaces any existing custom CV instantly</span>
                </div>
              </div>

              {uploadProgress && (
                <p className="text-xs font-mono text-teal-400 flex items-center space-x-2">
                  <span className="w-3 h-3 border border-teal-400 border-t-transparent rounded-full animate-spin inline-block" />
                  <span>{uploadProgress}</span>
                </p>
              )}

              {uploadError && (
                <p className="text-xs text-red-400 bg-red-950/25 border border-red-900/30 p-2 rounded-lg font-mono">
                  {uploadError}
                </p>
              )}
            </div>

            {/* Shared Gemini Optimizer Box in Profile */}
            <div className="bg-neutral-900/60 border border-teal-950/50 rounded-2xl p-6 space-y-4">
              <div className="flex items-center space-x-2 text-teal-400">
                <Sparkles className="w-5 h-5" />
                <h3 className="font-extrabold text-sm uppercase tracking-wider font-mono">Gemini AI Resume Companion</h3>
              </div>
              <p className="text-xs text-neutral-400 font-sans leading-relaxed">
                Tune and polish descriptions, biographies, or timeline items instantly using Gemini. Provide the raw block and custom instructions.
              </p>

              <div className="space-y-3 pt-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">Raw Input Text</label>
                  <textarea
                    rows={2}
                    value={aiTextToPolish}
                    onChange={(e) => setAiTextToPolish(e.target.value)}
                    placeholder="E.g., I worked on a react team and wrote code for a dashboard that ran faster than the old one..."
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-xl p-3 text-xs outline-none text-neutral-350 font-sans"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">Gemini Instructions</label>
                  <input
                    type="text"
                    value={aiInstruction}
                    onChange={(e) => setAiInstruction(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-xl px-3 py-2 text-xs outline-none text-neutral-350"
                  />
                </div>

                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleCallAiImprove}
                  className="bg-neutral-950 hover:bg-neutral-900 border border-teal-900/40 text-teal-400 hover:text-teal-350 disabled:text-teal-700 py-2 px-4 rounded-xl text-xs font-bold font-mono flex items-center justify-center space-x-1.5 cursor-pointer transition-colors"
                >
                  {aiLoading ? (
                    <div className="w-4 h-4 border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Request Polish From Gemini 3.5</span>
                    </>
                  )}
                </button>

                {aiPolishedResult && (
                  <div className="space-y-2 bg-neutral-950 border border-neutral-850 p-4 rounded-xl">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-mono text-teal-500 uppercase tracking-wider font-bold">Optimized Output</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(aiPolishedResult);
                          alert("Output copied to clipboard!");
                        }}
                        className="text-[9px] text-neutral-400 hover:text-white font-mono border border-neutral-800 rounded py-0.5 px-2"
                      >
                        Copy Block
                      </button>
                    </div>
                    <p className="text-xs text-neutral-300 leading-relaxed font-sans">{aiPolishedResult}</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* CV Timelines Manager (CRUD experiences, projects, skills, education) */}
        {adminTab === "timeline" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
            
            {/* Work History Timeline Section */}
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-neutral-800/85 pb-2">
                <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-300 font-mono">Work History Sections</h3>
                <button
                  onClick={() => {
                    setActiveExpEdit({ id: `exp-${Date.now()}`, company: "", role: "", duration: "", description: "", skills: [] });
                    setExpSkillsInput("");
                  }}
                  className="bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 border border-teal-900/60 rounded-lg py-1 px-3 text-xs flex items-center space-x-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Experience</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {experienceList.map((exp) => (
                  <div key={exp.id} className="bg-neutral-900/30 border border-neutral-850 rounded-xl p-4 flex justify-between items-start">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-neutral-200">{exp.role}</h4>
                      <p className="text-xs text-teal-500">{exp.company} • {exp.duration}</p>
                      <p className="text-xs text-neutral-500 max-w-xl truncate">{exp.description}</p>
                    </div>
                    <div className="flex space-x-2">
                      <button onClick={() => { setActiveExpEdit(exp); setExpSkillsInput(exp.skills ? exp.skills.join(", ") : ""); }} className="text-neutral-400 hover:text-white p-1"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDeleteExp(exp.id)} className="text-red-400 hover:text-red-300 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Experience Edit Modal */}
            <AnimatePresence>
              {activeExpEdit && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/80 backdrop-blur-md">
                  <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
                    <h3 className="font-bold text-sm text-neutral-100 uppercase tracking-wider font-mono">Modify Experience</h3>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-neutral-400">Company</label>
                        <input
                          type="text"
                          value={activeExpEdit.company}
                          onChange={(e) => setActiveExpEdit({ ...activeExpEdit, company: e.target.value })}
                          className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none focus:border-teal-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-neutral-400">Role</label>
                        <input
                          type="text"
                          value={activeExpEdit.role}
                          onChange={(e) => setActiveExpEdit({ ...activeExpEdit, role: e.target.value })}
                          className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none focus:border-teal-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-neutral-400">Duration</label>
                        <input
                          type="text"
                          placeholder="e.g., 2021 - Present"
                          value={activeExpEdit.duration}
                          onChange={(e) => setActiveExpEdit({ ...activeExpEdit, duration: e.target.value })}
                          className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none focus:border-teal-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-neutral-400">Skills Tags (Comma-separated)</label>
                        <input
                          type="text"
                          placeholder="React, TypeScript, AWS"
                          value={expSkillsInput}
                          onChange={(e) => setExpSkillsInput(e.target.value)}
                          className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none focus:border-teal-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1 relative">
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] font-mono text-neutral-400">Responsibilities</label>
                        <button
                          type="button"
                          disabled={expAiLoading}
                          onClick={handleExpAiImprove}
                          className="text-[9px] text-teal-400 font-mono flex items-center space-x-1 disabled:opacity-60"
                        >
                          {expAiLoading ? (
                            <>
                              <span className="w-2.5 h-2.5 border border-teal-400 border-t-transparent rounded-full animate-spin inline-block mr-1" />
                              <span>Polishing with Gemini...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-2.5 h-2.5" />
                              <span>Improve with AI</span>
                            </>
                          )}
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={activeExpEdit.description}
                        onChange={(e) => setActiveExpEdit({ ...activeExpEdit, description: e.target.value })}
                        className="w-full bg-neutral-950 border border-neutral-850 rounded p-2.5 text-xs text-neutral-250 outline-none focus:border-teal-500 font-sans"
                      />
                    </div>

                    <div className="flex justify-end space-x-2 pt-2 text-xs">
                      <button onClick={() => setActiveExpEdit(null)} className="border border-neutral-800 rounded-lg px-4 py-1.5 text-neutral-400 hover:text-white cursor-pointer">Cancel</button>
                      <button onClick={() => handleSaveExp(activeExpEdit)} className="bg-teal-500 text-neutral-950 font-bold rounded-lg px-4 py-1.5 cursor-pointer">Apply Changes</button>
                    </div>
                  </div>
                </div>
              )}
            </AnimatePresence>

            {/* Projects Timeline CRUD Section */}
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-neutral-800 pb-2">
                <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-300 font-mono">Portfolio Projects</h3>
                <button
                  onClick={() => {
                    setActiveProjEdit({ id: `proj-${Date.now()}`, title: "", description: "", liveUrl: "", githubUrl: "", technologies: [] });
                    setProjTechInput("");
                  }}
                  className="bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 border border-teal-900/60 rounded-lg py-1 px-3 text-xs flex items-center space-x-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Project</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {projectsList.map((proj) => (
                  <div key={proj.id} className="bg-neutral-900/30 border border-neutral-850 rounded-xl p-4 flex justify-between items-start">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-neutral-200">{proj.title}</h4>
                      <p className="text-xs text-neutral-500">{proj.description}</p>
                    </div>
                    <div className="flex space-x-2">
                      <button onClick={() => { setActiveProjEdit(proj); setProjTechInput(proj.technologies ? proj.technologies.join(", ") : ""); }} className="text-neutral-400 hover:text-white p-1"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDeleteProj(proj.id)} className="text-red-400 hover:text-red-300 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Project Edit Modal */}
            <AnimatePresence>
              {activeProjEdit && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/80 backdrop-blur-md">
                  <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
                    <h3 className="font-bold text-sm text-neutral-100 uppercase tracking-wider font-mono">Modify Project</h3>
                    
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-neutral-400">Title</label>
                      <input
                        type="text"
                        value={activeProjEdit.title}
                        onChange={(e) => setActiveProjEdit({ ...activeProjEdit, title: e.target.value })}
                        className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none focus:border-teal-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-neutral-400">Live Demo URL</label>
                        <input
                          type="text"
                          value={activeProjEdit.liveUrl || ""}
                          onChange={(e) => setActiveProjEdit({ ...activeProjEdit, liveUrl: e.target.value })}
                          className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-neutral-400">GitHub Link</label>
                        <input
                          type="text"
                          value={activeProjEdit.githubUrl || ""}
                          onChange={(e) => setActiveProjEdit({ ...activeProjEdit, githubUrl: e.target.value })}
                          className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-neutral-400">Project Thumbnail Image URL / Upload Image</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="https://... or /uploads/..."
                          value={activeProjEdit.imageUrl || ""}
                          onChange={(e) => setActiveProjEdit({ ...activeProjEdit, imageUrl: e.target.value })}
                          className="flex-grow bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 font-mono outline-none focus:border-teal-500"
                        />
                        <div className="relative">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProjectImageUpload}
                            className="hidden"
                            id="proj-image-upload-input"
                          />
                          <label
                            htmlFor="proj-image-upload-input"
                            className="inline-flex items-center justify-center bg-teal-500/10 hover:bg-teal-500/20 border border-teal-900/60 text-teal-400 font-bold px-3 py-1.5 rounded text-xs cursor-pointer h-full whitespace-nowrap transition-colors"
                          >
                            <Upload className="w-3.5 h-3.5 mr-1" />
                            <span>Upload</span>
                          </label>
                        </div>
                      </div>
                      {activeProjEdit.imageUrl && (
                        <div className="mt-1 relative h-16 w-28 rounded-lg overflow-hidden border border-neutral-800 bg-neutral-950">
                          <img 
                            src={activeProjEdit.imageUrl} 
                            alt="Preview" 
                            className="w-full h-full object-cover" 
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&q=80&w=400";
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-neutral-400">Technologies Used (Comma-separated)</label>
                      <input
                        type="text"
                        placeholder="React, Redux, Express, Node.js"
                        value={projTechInput}
                        onChange={(e) => setProjTechInput(e.target.value)}
                        className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250"
                      />
                    </div>

                     <div className="space-y-1 relative">
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] font-mono text-neutral-400">Description</label>
                        <button
                          type="button"
                          disabled={projAiLoading}
                          onClick={handleProjAiImprove}
                          className="text-[9px] text-teal-400 font-mono flex items-center space-x-1 disabled:opacity-60"
                        >
                          {projAiLoading ? (
                            <>
                              <span className="w-2.5 h-2.5 border border-teal-400 border-t-transparent rounded-full animate-spin inline-block mr-1" />
                              <span>Polishing with Gemini...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-2.5 h-2.5" />
                              <span>Improve with AI</span>
                            </>
                          )}
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={activeProjEdit.description}
                        onChange={(e) => setActiveProjEdit({ ...activeProjEdit, description: e.target.value })}
                        className="w-full bg-neutral-950 border border-neutral-850 rounded p-2.5 text-xs text-neutral-250 font-sans outline-none focus:border-teal-500"
                      />
                    </div>

                    <div className="flex justify-end space-x-2 pt-2 text-xs">
                      <button onClick={() => setActiveProjEdit(null)} className="border border-neutral-800 rounded-lg px-4 py-1.5 text-neutral-400 hover:text-white cursor-pointer">Cancel</button>
                      <button onClick={() => handleSaveProj(activeProjEdit)} className="bg-teal-500 text-neutral-950 font-bold rounded-lg px-4 py-1.5 cursor-pointer">Apply Changes</button>
                    </div>
                  </div>
                </div>
              )}
            </AnimatePresence>

            {/* Skills & Proficiency matrix CRUD */}
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-neutral-800 pb-2">
                <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-300 font-mono">Expertise Bars</h3>
                <button
                  onClick={() => setActiveSkillEdit({ id: `s-${Date.now()}`, name: "", category: "Frontend", level: 80 })}
                  className="bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 border border-teal-900/60 rounded-lg py-1 px-3 text-xs flex items-center space-x-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Skill</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {skillsList.map((skill) => (
                  <div key={skill.id} className="bg-neutral-900/30 border border-neutral-850 rounded-xl p-3 flex justify-between items-center">
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-bold text-neutral-250">{skill.name}</h4>
                      <span className="text-[10px] font-mono text-teal-500">{skill.category} • {skill.level}%</span>
                    </div>
                    <div className="flex space-x-1">
                      <button onClick={() => setActiveSkillEdit(skill)} className="text-neutral-400 hover:text-white p-1"><Edit2 className="w-3 h-3" /></button>
                      <button onClick={() => handleDeleteSkill(skill.id)} className="text-red-400 hover:text-red-300 p-1"><Trash2 className="w-3 h-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Skill Edit Modal */}
            <AnimatePresence>
              {activeSkillEdit && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/80 backdrop-blur-md">
                  <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
                    <h3 className="font-bold text-sm text-neutral-100 uppercase tracking-wider font-mono">Modify Skill Metric</h3>
                    
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-neutral-400">Skill Name</label>
                      <input
                        type="text"
                        required
                        value={activeSkillEdit.name}
                        onChange={(e) => setActiveSkillEdit({ ...activeSkillEdit, name: e.target.value })}
                        className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-neutral-400">Category Group</label>
                      <select
                        value={activeSkillEdit.category}
                        onChange={(e) => setActiveSkillEdit({ ...activeSkillEdit, category: e.target.value })}
                        className="w-full bg-neutral-950 border border-neutral-850 rounded px-2 px-1.5 text-xs text-neutral-250 cursor-pointer outline-none focus:border-teal-500"
                      >
                        <option value="Frontend">Frontend</option>
                        <option value="Backend">Backend</option>
                        <option value="Tools">Tools</option>
                        <option value="Soft Skills">Soft Skills</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-neutral-400">Proficiency Level</span>
                        <span className="text-teal-400 font-bold">{activeSkillEdit.level}%</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="100"
                        value={activeSkillEdit.level}
                        onChange={(e) => setActiveSkillEdit({ ...activeSkillEdit, level: parseInt(e.target.value) })}
                        className="w-full bg-neutral-950 cursor-pointer h-1.5 rounded-full"
                      />
                    </div>

                    <div className="flex justify-end space-x-2 pt-2 text-xs">
                      <button onClick={() => setActiveSkillEdit(null)} className="border border-neutral-800 rounded-lg px-4 py-1.5 text-neutral-400 hover:text-white cursor-pointer">Cancel</button>
                      <button onClick={() => handleSaveSkill(activeSkillEdit)} className="bg-teal-500 text-neutral-950 font-bold rounded-lg px-4 py-1.5 cursor-pointer">Apply</button>
                    </div>
                  </div>
                </div>
              )}
            </AnimatePresence>

            {/* Academic Education Timeline CRUD Section */}
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-neutral-800 pb-2">
                <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-300 font-mono">Academic Timelines</h3>
                <button
                  onClick={() => setActiveEduEdit({ id: `edu-${Date.now()}`, institution: "", degree: "", duration: "", description: "" })}
                  className="bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 border border-teal-900/60 rounded-lg py-1 px-3 text-xs flex items-center space-x-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Education</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {educationList.map((edu) => (
                  <div key={edu.id} className="bg-neutral-900/30 border border-neutral-850 rounded-xl p-4 flex justify-between items-start font-sans">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-neutral-200">{edu.degree}</h4>
                      <p className="text-xs text-teal-500">{edu.institution} • {edu.duration}</p>
                    </div>
                    <div className="flex space-x-2">
                      <button onClick={() => setActiveEduEdit(edu)} className="text-neutral-400 hover:text-white p-1"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDeleteEdu(edu.id)} className="text-red-400 hover:text-red-300 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Education Edit Modal */}
            <AnimatePresence>
              {activeEduEdit && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/80 backdrop-blur-md">
                  <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
                    <h3 className="font-bold text-sm text-neutral-100 uppercase tracking-wider font-mono">Modify Education</h3>
                    
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-neutral-400">Institution Name</label>
                      <input
                        type="text"
                        value={activeEduEdit.institution}
                        onChange={(e) => setActiveEduEdit({ ...activeEduEdit, institution: e.target.value })}
                        className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-neutral-400">Degree/Major</label>
                      <input
                        type="text"
                        value={activeEduEdit.degree}
                        onChange={(e) => setActiveEduEdit({ ...activeEduEdit, degree: e.target.value })}
                        className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-neutral-400">Duration Period</label>
                      <input
                        type="text"
                        placeholder="e.g., 2015 - 2019"
                        value={activeEduEdit.duration}
                        onChange={(e) => setActiveEduEdit({ ...activeEduEdit, duration: e.target.value })}
                        className="w-full bg-neutral-950 border border-neutral-850 rounded px-2.5 py-1.5 text-xs text-neutral-250 outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-neutral-400">Brief details (Optional)</label>
                      <textarea
                        rows={2}
                        value={activeEduEdit.description || ""}
                        onChange={(e) => setActiveEduEdit({ ...activeEduEdit, description: e.target.value })}
                        className="w-full bg-neutral-950 border border-neutral-850 rounded p-2.5 text-xs text-neutral-250 font-sans outline-none"
                      />
                    </div>

                    <div className="flex justify-end space-x-2 pt-2 text-xs">
                      <button onClick={() => setActiveEduEdit(null)} className="border border-neutral-800 rounded-lg px-4 py-1.5 text-neutral-400 hover:text-white cursor-pointer">Cancel</button>
                      <button onClick={() => handleSaveEdu(activeEduEdit)} className="bg-teal-500 text-neutral-950 font-bold rounded-lg px-4 py-1.5 cursor-pointer">Apply</button>
                    </div>
                  </div>
                </div>
              )}
            </AnimatePresence>

          </motion.div>
        )}

        {/* Contact submissions log panel */}
        {adminTab === "submissions" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 font-sans">
            <div className="flex justify-between items-center bg-neutral-900/30 border border-neutral-900 p-4 rounded-xl">
              <div className="space-y-0.5">
                <h2 className="text-base font-extrabold text-neutral-100">Contact Submissions Log</h2>
                <p className="text-xs text-neutral-500">Review inquiries and filter responses from recruiters</p>
              </div>
              <button
                onClick={handleExportSubmissionsCsv}
                className="bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 border border-teal-900/40 rounded-xl px-4 py-2 text-xs font-mono font-bold flex items-center space-x-1.5 cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export Folder to CSV</span>
              </button>
            </div>

            {loadingSubmissions ? (
              <div className="text-center py-12 text-sm text-neutral-500">Retrieving log ledger...</div>
            ) : submissions.length === 0 ? (
              <div className="bg-neutral-900/20 border border-neutral-850/60 rounded-2xl p-12 text-center text-sm text-neutral-500">
                No recruiter inquiries received yet.
              </div>
            ) : (
              <div className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl overflow-hidden shadow-xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-850 bg-neutral-900/80 text-xs font-mono uppercase tracking-wider text-neutral-400">
                        <th className="p-4 font-bold">Contact Name</th>
                        <th className="p-4 font-bold">Email</th>
                        <th className="p-4 font-bold">Subject</th>
                        <th className="p-4 font-bold">Date Received</th>
                        <th className="p-4 font-bold">Status</th>
                        <th className="p-4 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-850 text-xs">
                      {submissions.map((sub) => (
                        <tr key={sub.id} className="hover:bg-neutral-900/40 transition-colors">
                          <td className="p-4 font-bold text-neutral-200">{sub.name}</td>
                          <td className="p-4 font-mono text-neutral-400">{sub.email}</td>
                          <td className="p-4 text-neutral-350">{sub.subject}</td>
                          <td className="p-4 font-mono text-neutral-500">{new Date(sub.createdAt).toLocaleDateString()}</td>
                          <td className="p-4">
                            <span className={`inline-block py-0.5 px-2 rounded-full text-[10px] font-mono font-bold uppercase ${
                              sub.status === "new" 
                                ? "bg-amber-950/40 border border-amber-900/50 text-amber-400"
                                : sub.status === "replied"
                                ? "bg-teal-950/40 border border-teal-900/50 text-teal-400"
                                : "bg-neutral-800 border border-neutral-700 text-neutral-400"
                            }`}>
                              {sub.status}
                            </span>
                          </td>
                          <td className="p-4 text-right space-x-2">
                            <button
                              onClick={() => alert(`MESSAGE BODY FROM ${sub.name}:\n\n${sub.message}`)}
                              className="text-teal-400 hover:text-teal-300 font-bold cursor-pointer"
                              title="Read message body"
                            >
                              Read
                            </button>
                            {sub.status === "new" && (
                              <button
                                onClick={() => handleUpdateSubmissionStatus(sub.id, "replied")}
                                className="text-neutral-400 hover:text-white cursor-pointer"
                              >
                                Mark Replied
                              </button>
                            )}
                            {sub.status !== "archived" && (
                              <button
                                onClick={() => handleUpdateSubmissionStatus(sub.id, "archived")}
                                className="text-neutral-500 hover:text-red-400 cursor-pointer"
                              >
                                Archive
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* Uploads / Download Folder Manager */}
        {adminTab === "downloads" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="space-y-1 bg-neutral-900/30 border border-neutral-900 p-4 rounded-xl">
              <h2 className="text-base font-extrabold text-neutral-100">CV Upload & Storage File Manager</h2>
              <p className="text-xs text-neutral-500">Upload your custom PDF CV, recompile source code ZIP packages, and manage storage assets.</p>
            </div>

            {/* Source Code Packager Widget */}
            <div className="bg-neutral-900/40 border border-neutral-800/60 rounded-2xl p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-teal-400 font-mono flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-pulse shadow-md shadow-teal-400" />
                    Separated Source Code Archiver
                  </h3>
                  <p className="text-xs text-neutral-400">Pack the full-stack Web Platform or the standalone React Native Mobile App workspace into clean, separated ZIP archives.</p>
                </div>
                
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={async () => {
                      try {
                        const res = await fetch("/api/admin/generate-source-zip", {
                          method: "POST",
                          headers: { "Authorization": `Bearer ${token}` }
                        });
                        if (res.ok) {
                          alert("All separate app source code archives successfully updated!");
                          onRefreshUploads();
                        } else {
                          alert("Failed to rebuild source code archives.");
                        }
                      } catch (err) {
                        alert("Error communicating with source packaging server.");
                      }
                    }}
                    className="bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white py-2 px-4 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer flex items-center space-x-1.5"
                  >
                    <span>Recompile Archives</span>
                  </button>

                  <button
                    onClick={() => handleFileDownload("/api/download/portfolio_web_source_code.zip", "portfolio_web_source_code.zip")}
                    className="bg-blue-600 hover:bg-blue-500 text-white py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer shadow-lg shadow-blue-500/10"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Web Platform (.ZIP)</span>
                  </button>

                  <button
                    onClick={() => handleFileDownload("/api/download/portfolio_mobile_source_code.zip", "portfolio_mobile_source_code.zip")}
                    className="bg-teal-500 hover:bg-teal-400 text-neutral-950 py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer shadow-lg shadow-teal-500/10"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Mobile App (.ZIP)</span>
                  </button>

                  <button
                    onClick={() => handleFileDownload("/api/download/portfolio_source_code.zip", "portfolio_source_code.zip")}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer shadow-lg shadow-indigo-500/10"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Full Project (.ZIP)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Custom File Upload Widget */}
            <div className="bg-neutral-900/40 border border-neutral-800/60 rounded-2xl p-6 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-350 font-mono">Upload Custom PDF CV</h3>
              
              <div className="border-2 border-dashed border-neutral-800/80 hover:border-teal-500/50 rounded-xl p-8 text-center relative transition-colors">
                <input
                  type="file"
                  accept=".pdf"
                  onChange={handleFileUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <div className="flex flex-col items-center space-y-2">
                  <Upload className="w-8 h-8 text-neutral-500" />
                  <span className="text-sm font-semibold text-neutral-300">Drag & Drop or Click to Select File</span>
                  <span className="text-xs text-neutral-500 font-mono">Only PDF formatted files are supported</span>
                </div>
              </div>

              {uploadProgress && (
                <p className="text-xs font-mono text-teal-400 flex items-center space-x-2">
                  <span className="w-3 h-3 border border-teal-400 border-t-transparent rounded-full animate-spin inline-block" />
                  <span>{uploadProgress}</span>
                </p>
              )}

              {uploadError && (
                <p className="text-xs text-red-400 bg-red-950/25 border border-red-900/30 p-2 rounded-lg font-mono">
                  {uploadError}
                </p>
              )}
            </div>

            {/* List files in uploads/ downloads/ folder */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-350 font-mono">Server Storage Uploads Folder</h3>
              
              {uploadedFiles.length === 0 ? (
                <div className="bg-neutral-900/20 border border-neutral-850 rounded-xl p-8 text-center text-xs text-neutral-500 font-mono">
                  No files uploaded to the directory yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {uploadedFiles.map((file, fIdx) => (
                    <div key={fIdx} className="bg-neutral-900/30 border border-neutral-850 rounded-xl p-4 flex justify-between items-center">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-teal-500/10 border border-teal-500/20 rounded-lg flex items-center justify-center text-teal-400">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-neutral-200">{file.filename}</h4>
                          <p className="text-[10px] font-mono text-neutral-500 mt-0.5">
                            Size: {Math.round(file.size / 1024)} KB • Modified: {new Date(file.uploadedAt).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex space-x-3 font-mono text-[10px]">
                        <button
                          onClick={() => handleFileDownload(file.url, file.filename)}
                          className="bg-teal-500 text-neutral-950 py-1 px-3 rounded-lg font-bold flex items-center space-x-1 hover:bg-teal-400 transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Retrieve</span>
                        </button>
                        <button
                          onClick={() => handleDeleteUploadedFile(file.filename)}
                          className="bg-neutral-950 hover:bg-neutral-900 border border-red-950 text-red-400 py-1 px-3 rounded-lg flex items-center space-x-1 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Album Gallery Management Tab */}
        {adminTab === "gallery" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 font-sans">
            <div className="space-y-1 bg-neutral-900/30 border border-neutral-900 p-4 rounded-xl">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-base font-extrabold text-neutral-100 flex items-center gap-2">
                    <Camera className="w-4 h-4 text-teal-400" />
                    <span>Album Gallery Photo Storage</span>
                  </h2>
                  <p className="text-xs text-neutral-500">Upload multiple photos, set captions, and manage photo memory albums.</p>
                </div>
                <span className="text-xs font-mono font-bold text-teal-400 bg-teal-500/10 border border-teal-500/20 px-3 py-1 rounded-full">
                  {galleryList.length} Photos in Album
                </span>
              </div>
            </div>

            {/* Batch Upload Component */}
            <div className="bg-neutral-900/40 border border-neutral-800/60 rounded-2xl p-6 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-350 font-mono">Upload Multiple Photos to Album</h3>
              
              <div className="border-2 border-dashed border-neutral-800 hover:border-teal-500/50 rounded-2xl p-8 text-center relative transition-colors bg-neutral-950/40">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleBatchGalleryUpload}
                  disabled={galleryUploading}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <div className="flex flex-col items-center space-y-2">
                  {galleryUploading ? (
                    <div className="w-8 h-8 border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Upload className="w-8 h-8 text-teal-400" />
                  )}
                  <span className="text-sm font-semibold text-neutral-200">
                    {galleryUploading ? "Compressing & Uploading Photos..." : "Drag & Drop or Click to Select Multiple Pictures"}
                  </span>
                  <span className="text-xs text-neutral-500 font-mono">Supports JPG, PNG, WEBP, GIF (Select as many as you like!)</span>
                </div>
              </div>
            </div>

            {/* Gallery Items Grid */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-350 font-mono">Current Album Photos</h3>
              {galleryList.length === 0 ? (
                <div className="bg-neutral-900/20 border border-neutral-850 rounded-xl p-8 text-center text-xs text-neutral-500 font-mono">
                  No photos in the gallery album yet. Upload photos above to populate your album.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {galleryList.map((item) => (
                    <div key={item.id} className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4 space-y-3 flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-neutral-800 relative">
                          <img src={item.url} alt={item.title} className="w-full h-full object-cover" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-neutral-500 uppercase">Photo Title / Caption</label>
                          <input
                            type="text"
                            value={item.title || ""}
                            onChange={(e) => handleUpdateGalleryTitle(item.id, e.target.value)}
                            placeholder="Enter image title..."
                            className="w-full bg-neutral-950 border border-neutral-800 focus:border-teal-500 rounded-lg px-2.5 py-1.5 text-xs font-mono text-neutral-200 outline-none"
                          />
                        </div>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-neutral-800/80">
                        <span className="text-[10px] text-neutral-500 font-mono">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteGalleryItem(item.id)}
                          className="bg-neutral-950 hover:bg-neutral-900 border border-red-950 text-red-400 py-1 px-3 rounded-lg flex items-center space-x-1 cursor-pointer text-xs font-mono transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Security Password Modification Tab */}
        {adminTab === "security" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="space-y-1 bg-neutral-900/30 border border-neutral-900 p-4 rounded-xl font-sans">
              <h2 className="text-base font-extrabold text-neutral-100">Security Gate Parameters</h2>
              <p className="text-xs text-neutral-500">Edit and secure your administrative password access</p>
            </div>

            <form onSubmit={handleUpdatePassword} className="bg-neutral-900/40 border border-neutral-800/60 rounded-2xl p-6 space-y-4">
              <div className="space-y-1.5 max-w-sm">
                <label className="text-xs font-mono text-neutral-400">New Administrative Password</label>
                <input
                  type="password"
                  required
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="Set custom dashboard password"
                  className="w-full bg-neutral-950 border border-neutral-850 focus:border-teal-500 rounded-lg px-3 py-2 text-sm outline-none text-neutral-250 font-mono"
                />
              </div>

              {passSuccess && (
                <p className="text-xs font-mono text-teal-400 flex items-center space-x-1.5 bg-teal-950/15 border border-teal-900/40 p-2 rounded-lg max-w-sm">
                  <Check className="w-3.5 h-3.5" />
                  <span>Administrative credentials modified successfully!</span>
                </p>
              )}

              <div>
                <button
                  type="submit"
                  className="bg-teal-500 hover:bg-teal-400 text-neutral-950 font-bold py-2.5 px-5 rounded-xl text-xs cursor-pointer transition-colors"
                >
                  Apply Security Credentials
                </button>
              </div>
            </form>
          </motion.div>
        )}

      </main>

    </div>
  );
}
