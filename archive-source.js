import AdmZip from "adm-zip";
import path from "path";
import fs from "fs";

const workspaceRoot = process.cwd();
const uploadsDir = path.join(workspaceRoot, "uploads");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// 1. Package Web/Backend Application
const webZip = new AdmZip();
const webItems = [
  "src",
  "server.ts",
  "package.json",
  "vite.config.ts",
  "tsconfig.json",
  "metadata.json",
  "index.html",
  ".env.example",
  ".gitignore"
];

webItems.forEach((item) => {
  const itemPath = path.join(workspaceRoot, item);
  if (!fs.existsSync(itemPath)) return;

  const stat = fs.statSync(itemPath);
  if (stat.isDirectory()) {
    webZip.addLocalFolder(itemPath, item);
  } else {
    webZip.addLocalFile(itemPath);
  }
});

const webOutputPath = path.join(uploadsDir, "portfolio_web_source_code.zip");
webZip.writeZip(webOutputPath);
console.log(`[Web Packager] Web source successfully packaged to ${webOutputPath}`);

// Copy/write legacy zip too to prevent any broken links
const legacyOutputPath = path.join(uploadsDir, "portfolio_source_code.zip");
webZip.writeZip(legacyOutputPath);

// 2. Package Standalone Mobile Application
const mobileZip = new AdmZip();
const mobileSourceDir = path.join(workspaceRoot, "mobile-app-source");

if (fs.existsSync(mobileSourceDir)) {
  // Add everything in mobile-app-source directory directly to root of the ZIP
  mobileZip.addLocalFolder(mobileSourceDir);
  const mobileOutputPath = path.join(uploadsDir, "portfolio_mobile_source_code.zip");
  mobileZip.writeZip(mobileOutputPath);
  console.log(`[Mobile Packager] Mobile app source successfully packaged to ${mobileOutputPath}`);
} else {
  console.warn("mobile-app-source folder not found; skipping mobile packaging");
}
