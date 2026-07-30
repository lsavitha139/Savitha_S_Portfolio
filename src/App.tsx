/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, lazy, Suspense } from "react";
import PortfolioView from "./components/PortfolioView";
import BubbleBackground from "./components/BubbleBackground";
import { PortfolioData, UploadedFile, GalleryItem } from "./types";
import { DEFAULT_PORTFOLIO_DATA } from "./data/defaultPortfolio";
import { DEFAULT_CV_BASE64 } from "./data/defaultAssets";
import { getFilesFromIndexedDB, getGalleryFromIndexedDB, saveGalleryListToIndexedDB } from "./utils/fileStorage";

const AdminDashboard = lazy(() => import("./components/AdminDashboard"));
const PrintResume = lazy(() => import("./components/PrintResume"));

export default function App() {
  const [view, setView] = useState<"portfolio" | "admin">("portfolio");
  const [portfolioData, setPortfolioData] = useState<PortfolioData>(() => {
    const customAvatar = localStorage.getItem("user_custom_avatar");
    try {
      const cached = localStorage.getItem("cached_portfolio_data");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (customAvatar) {
          parsed.profile = { ...parsed.profile, avatarUrl: customAvatar };
        }
        return parsed;
      }
    } catch (e) {}

    const initial = { ...DEFAULT_PORTFOLIO_DATA };
    if (customAvatar) {
      initial.profile = { ...initial.profile, avatarUrl: customAvatar };
    }
    return initial;
  });
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);

  const fetchPortfolioData = async () => {
    try {
      const idbGallery = await getGalleryFromIndexedDB();
      const res = await fetch("/api/portfolio");
      if (res.ok) {
        const data: PortfolioData = await res.json();
        const customAvatar = localStorage.getItem("user_custom_avatar");
        if (customAvatar && (!data.profile.avatarUrl || data.profile.avatarUrl.includes("avatar_1784718674060"))) {
          data.profile = { ...data.profile, avatarUrl: customAvatar };
          // Sync custom avatar to server if server still had default
          fetch("/api/portfolio/avatar", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ avatarUrl: customAvatar })
          }).catch(() => {});
        }

        // Merge gallery items from server, IndexedDB, and localStorage so photos never disappear
        const serverGallery = data.gallery || [];
        const mergedGalleryMap = new Map<string, GalleryItem>();
        for (const item of serverGallery) {
          mergedGalleryMap.set(item.id, item);
        }
        for (const item of idbGallery) {
          mergedGalleryMap.set(item.id, item);
        }
        try {
          const cachedStr = localStorage.getItem("cached_portfolio_data");
          if (cachedStr) {
            const cachedObj = JSON.parse(cachedStr);
            if (Array.isArray(cachedObj.gallery)) {
              for (const item of cachedObj.gallery) {
                mergedGalleryMap.set(item.id, item);
              }
            }
          }
        } catch (e) {}

        const mergedGallery = Array.from(mergedGalleryMap.values());
        data.gallery = mergedGallery;

        if (mergedGallery.length > 0) {
          saveGalleryListToIndexedDB(mergedGallery);
          if (mergedGallery.length > serverGallery.length) {
            fetch("/api/portfolio/gallery", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ gallery: mergedGallery })
            }).catch(() => {});
          }
        }

        setPortfolioData(data);
        try {
          localStorage.setItem("cached_portfolio_data", JSON.stringify(data));
        } catch (e) {}
      }
    } catch (err) {
      console.warn("Background portfolio sync skipped:", err);
    }
  };

  const fetchUploadedFiles = async () => {
    let localFiles: UploadedFile[] = [];
    try {
      const idbFiles = await getFilesFromIndexedDB();
      if (idbFiles && idbFiles.length > 0) {
        localFiles = idbFiles;
      } else {
        const cached = localStorage.getItem("cached_uploaded_files");
        if (cached) {
          localFiles = JSON.parse(cached);
        }
      }
    } catch (e) {}

    // Ensure default CV PDF is always present in fallback list
    if (!localFiles.some(f => f.filename.toLowerCase().endsWith(".pdf"))) {
      localFiles.push({
        filename: "Resume_Savitha_S.pdf",
        size: 72861,
        uploadedAt: new Date().toISOString(),
        url: DEFAULT_CV_BASE64
      });
    }

    try {
      const res = await fetch("/api/downloads");
      if (res.ok) {
        const serverFiles: UploadedFile[] = await res.json();
        const merged = [...localFiles];
        for (const sf of serverFiles) {
          if (!merged.some(f => f.filename === sf.filename)) {
            merged.push(sf);
          }
        }

        // Auto-sync any local CV PDF to server if server doesn't have it yet
        for (const lf of localFiles) {
          if (lf.filename.toLowerCase().endsWith(".pdf") && lf.url && lf.url.startsWith("data:") && !serverFiles.some(sf => sf.filename === lf.filename)) {
            fetch("/api/upload-cv", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ filename: lf.filename, base64Data: lf.url })
            }).catch(() => {});
          }
        }

        setUploadedFiles(merged);
        return;
      }
    } catch (err) {
      console.warn("Background downloads list sync skipped:", err);
    }

    setUploadedFiles(localFiles);
  };

  useEffect(() => {
    // Non-blocking background fetch
    fetchPortfolioData();
    fetchUploadedFiles();

    // Support direct URL routing to Admin panel on load (e.g., /#admin or ?admin=true)
    if (window.location.hash === "#admin" || window.location.search.includes("admin")) {
      setView("admin");
    }

    // Secure hidden keyboard backdoor to navigate to Admin panel (Alt + A or Ctrl + Shift + A)
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.altKey && e.key === "a") || (e.ctrlKey && e.shiftKey && e.key === "A")) {
        e.preventDefault();
        setView("admin");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleTriggerPrint = () => {
    window.print();
  };

  return (
    <div className="relative min-h-screen text-neutral-200">
      {/* Dynamic bubbles background & ambient glows */}
      <div className="print:hidden">
        <BubbleBackground />
        <div className="fixed top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none -z-10 animate-pulse" style={{ animationDuration: '8s' }} />
        <div className="fixed bottom-1/3 right-1/4 translate-x-1/2 translate-y-1/2 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[150px] pointer-events-none -z-10 animate-pulse" style={{ animationDuration: '12s' }} />
      </div>

      {/* Printable template */}
      <Suspense fallback={null}>
        <PrintResume data={portfolioData} />
      </Suspense>

      {/* Main app container */}
      <div className="print:hidden">
        {view === "portfolio" ? (
          <PortfolioView
            data={portfolioData}
            activeUploadedFiles={uploadedFiles}
            onTriggerPrint={handleTriggerPrint}
            onNavigateToAdmin={() => setView("admin")}
            onRefreshUploads={fetchUploadedFiles}
            onRefreshData={fetchPortfolioData}
          />
        ) : (
          <Suspense
            fallback={
              <div className="min-h-screen bg-[#050506] flex items-center justify-center text-teal-400 font-mono">
                <div className="space-y-4 text-center">
                  <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-semibold animate-pulse">Loading Admin Workspace...</p>
                </div>
              </div>
            }
          >
            <AdminDashboard
              data={portfolioData}
              uploadedFiles={uploadedFiles}
              onBackToPortfolio={() => setView("portfolio")}
              onRefreshData={fetchPortfolioData}
              onRefreshUploads={fetchUploadedFiles}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
