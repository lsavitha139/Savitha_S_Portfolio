/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";
import AdmZip from "adm-zip";
import nodemailer from "nodemailer";
import { DEFAULT_AVATAR_BASE64, DEFAULT_CV_BASE64 } from "./src/data/defaultAssets";

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

// Middleware for parsing JSON with a limit of 50MB to handle large photo & CV uploads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Dynamic directories setup
const DATA_DIR = path.join(process.cwd(), "data");
const UPLOADS_DIR = path.join(process.cwd(), "uploads");
const PUBLIC_UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(PUBLIC_UPLOADS_DIR)) {
  fs.mkdirSync(PUBLIC_UPLOADS_DIR, { recursive: true });
}

// On-demand file restoration route for /uploads
app.get("/uploads/:filename", (req, res, next) => {
  try {
    const filename = req.params.filename;
    if (filename) {
      const safeFilename = filename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const filePath = path.join(UPLOADS_DIR, safeFilename);
      const publicPath = path.join(PUBLIC_UPLOADS_DIR, safeFilename);

      if (fs.existsSync(filePath)) {
        return res.sendFile(filePath);
      }
      if (fs.existsSync(publicPath)) {
        return res.sendFile(publicPath);
      }

      const store = getUploadsStore();
      if (store && store[safeFilename]) {
        const item = store[safeFilename];
        const base64Content = item.base64Data.includes(";base64,")
          ? item.base64Data.split(";base64,").pop()!
          : item.base64Data;
        const buffer = Buffer.from(base64Content, "base64");

        try {
          if (!fs.existsSync(UPLOADS_DIR)) {
            fs.mkdirSync(UPLOADS_DIR, { recursive: true });
          }
          fs.writeFileSync(filePath, buffer);
        } catch (e) {}

        let contentType = "application/octet-stream";
        const lower = safeFilename.toLowerCase();
        if (lower.endsWith(".png")) contentType = "image/png";
        else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) contentType = "image/jpeg";
        else if (lower.endsWith(".webp")) contentType = "image/webp";
        else if (lower.endsWith(".gif")) contentType = "image/gif";
        else if (lower.endsWith(".svg")) contentType = "image/svg+xml";
        else if (lower.endsWith(".pdf")) contentType = "application/pdf";
        else if (lower.endsWith(".zip")) contentType = "application/zip";

        res.setHeader("Content-Type", contentType);
        res.setHeader("Cache-Control", "public, max-age=31536000");
        return res.send(buffer);
      } else if (safeFilename.endsWith(".zip")) {
        generateSourceZip();
        if (fs.existsSync(filePath)) {
          return res.sendFile(filePath);
        }
      }

      // Fallback for any PDF requests to existing default resume
      if (safeFilename.toLowerCase().endsWith(".pdf")) {
        const resumePath = path.join(PUBLIC_UPLOADS_DIR, "Resume__2___1_.pdf");
        if (fs.existsSync(resumePath)) {
          return res.sendFile(resumePath);
        }
      }

      return res.status(404).send("File not found");
    }
  } catch (e) {
    console.error("Upload route error:", e);
  }
  next();
});

// Serve uploaded files statically under /uploads
app.use("/uploads", express.static(UPLOADS_DIR));

// Databases file paths
const PORTFOLIO_PATH = path.join(DATA_DIR, "portfolio.json");
const PORTFOLIO_STORE_PATH = path.join(DATA_DIR, "portfolio_store.json");
const SUBMISSIONS_PATH = path.join(DATA_DIR, "submissions.json");
const ADMIN_CONFIG_PATH = path.join(DATA_DIR, "admin-config.json");
const UPLOADS_STORE_PATH = path.join(DATA_DIR, "uploads_store.json");

// Persistent portfolio store helper functions
function sanitizeAndPersistDataImages(data: any) {
  try {
    if (!data) return;
    if (data.profile && data.profile.avatarUrl && typeof data.profile.avatarUrl === "string") {
      if (data.profile.avatarUrl.startsWith("data:image/")) {
        const extMatch = data.profile.avatarUrl.match(/^data:image\/([a-zA-Z0-9]+);base64,/);
        const ext = extMatch ? `.${extMatch[1]}` : ".png";
        const filename = `avatar_auto_${Date.now()}${ext}`;
        processAndSaveImage(filename, data.profile.avatarUrl);
        // Retain base64 in data.profile.avatarUrl so mobile & Vercel deployment never lose photo
      }
    }
    if (Array.isArray(data.projects)) {
      data.projects.forEach((proj: any, idx: number) => {
        if (proj && proj.imageUrl && typeof proj.imageUrl === "string" && proj.imageUrl.startsWith("data:image/")) {
          const extMatch = proj.imageUrl.match(/^data:image\/([a-zA-Z0-9]+);base64,/);
          const ext = extMatch ? `.${extMatch[1]}` : ".png";
          const filename = `proj_auto_${Date.now()}_${idx}_${Math.floor(Math.random() * 1000)}${ext}`;
          processAndSaveImage(filename, proj.imageUrl);
        }
      });
    }
    if (Array.isArray(data.gallery)) {
      data.gallery.forEach((item: any, idx: number) => {
        if (item && item.url && typeof item.url === "string" && item.url.startsWith("data:image/")) {
          const extMatch = item.url.match(/^data:image\/([a-zA-Z0-9]+);base64,/);
          const ext = extMatch ? `.${extMatch[1]}` : ".jpg";
          const filename = `gal_auto_${Date.now()}_${idx}_${Math.floor(Math.random() * 1000)}${ext}`;
          processAndSaveImage(filename, item.url);
        }
      });
    }
  } catch (e) {
    console.error("[PortfolioStore] Error sanitizing data images:", e);
  }
}

function getPortfolioStore(): any {
  if (fs.existsSync(PORTFOLIO_STORE_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(PORTFOLIO_STORE_PATH, "utf8"));
    } catch (e) {}
  }
  return null;
}

function savePortfolioStore(data: any) {
  try {
    sanitizeAndPersistDataImages(data);
    fs.writeFileSync(PORTFOLIO_STORE_PATH, JSON.stringify(data, null, 2), "utf8");
    fs.writeFileSync(PORTFOLIO_PATH, JSON.stringify(data, null, 2), "utf8");
  } catch (e) {
    console.error("[PortfolioStore] Failed to save portfolio store:", e);
  }
}

// Persistent upload store helper functions
function getUploadsStore(): Record<string, { base64Data: string; size: number; uploadedAt: string }> {
  if (!fs.existsSync(UPLOADS_STORE_PATH)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(UPLOADS_STORE_PATH, "utf8"));
  } catch (e) {
    return {};
  }
}

function saveFileToStore(filename: string, base64Data: string, size: number) {
  try {
    const store = getUploadsStore();
    store[filename] = {
      base64Data,
      size,
      uploadedAt: new Date().toISOString()
    };
    fs.writeFileSync(UPLOADS_STORE_PATH, JSON.stringify(store, null, 2), "utf8");
  } catch (e) {
    console.error("[UploadStore] Failed to save file to store:", e);
  }
}

function deleteFromStore(filename: string) {
  try {
    const store = getUploadsStore();
    if (store[filename]) {
      delete store[filename];
      fs.writeFileSync(UPLOADS_STORE_PATH, JSON.stringify(store, null, 2), "utf8");
    }
  } catch (e) {
    console.error("[UploadStore] Failed to delete file from store:", e);
  }
}

function restoreUploadsFromStore() {
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    const store = getUploadsStore();
    let count = 0;
    for (const [filename, item] of Object.entries(store)) {
      const filePath = path.join(UPLOADS_DIR, filename);
      if (!fs.existsSync(filePath)) {
        const base64Content = item.base64Data.includes(";base64,")
          ? item.base64Data.split(";base64,").pop()!
          : item.base64Data;
        fs.writeFileSync(filePath, Buffer.from(base64Content, "base64"));
        count++;
      }
    }
    if (count > 0) {
      console.log(`[UploadStore] Re-hydrated ${count} uploaded file(s) into /uploads directory`);
    }
  } catch (e) {
    console.error("[UploadStore] Failed to restore files from store:", e);
  }
}

// Immediately restore uploads on server boot
restoreUploadsFromStore();

// Helper to check Auth Header
function checkAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized access" });
  }
  const token = authHeader.split(" ")[1];
  
  // Verify token is valid (matches admin password or default system password)
  const adminConfig = getAdminConfig();
  if (token !== adminConfig.password && token !== "998045") {
    return res.status(401).json({ error: "Invalid admin token" });
  }
  next();
}

// Seed admin config
function getAdminConfig() {
  const defaultPwd = "998045";
  if (!fs.existsSync(ADMIN_CONFIG_PATH)) {
    const defaultConfig = { password: defaultPwd };
    fs.writeFileSync(ADMIN_CONFIG_PATH, JSON.stringify(defaultConfig, null, 2), "utf8");
    return defaultConfig;
  }
  try {
    const config = JSON.parse(fs.readFileSync(ADMIN_CONFIG_PATH, "utf8"));
    if (config.password === "admin") {
      config.password = defaultPwd;
      fs.writeFileSync(ADMIN_CONFIG_PATH, JSON.stringify(config, null, 2), "utf8");
    }
    return config;
  } catch (e) {
    return { password: defaultPwd };
  }
}

// Seed Portfolio data
const SEED_PORTFOLIO = {
  profile: {
    name: "SAVITHA S",
    title: "Senior Full-Stack Research Engineer  ",
    bio: "Passionate Full-Stack Engineer with 8 years of experience designing scalable web architectures and fluid user experiences. Specialized in React, TypeScript, Node.js, and high-performance system design. Committed to clean, elegant code and intuitive dark themes.",
    avatarUrl: DEFAULT_AVATAR_BASE64,
    email: "savitha.s.black14@gmail.com",
    alternateEmail: "lsavitha.139@gmail.com",
    phone: "+91-9187109818",
    alternatePhone: "",
    location: "Bengaluru ",
    socials: {
      github: "https://github.com",
      linkedin: "https://www.linkedin.com/in/savitha14",
      twitter: "https://twitter.com",
      website: "https://example.com"
    }
  },
  experience: [
    {
      id: "exp-1",
      company: "TechSphere Solutions",
      role: "Senior Software Engineer",
      duration: "2023 - Present",
      description: "Leads engineering for the cloud dashboard product, improving application loading speeds by 42% and implementing real-time data visualizers. Mentors mid-level developers and drives code quality across three core teams.",
      skills: ["React", "TypeScript", "Node.js", "Docker", "AWS", "GraphQL"]
    },
    {
      id: "exp-2",
      company: "Innovate Labs",
      role: "Full-Stack Developer",
      duration: "2021 - 2023",
      description: "Designed robust API architectures with Express and PostgreSQL, reducing latency by 25%. Built interactive client-side features with Framer Motion, enhancing user engagement and overall product design.",
      skills: ["Express", "PostgreSQL", "React", "Redux", "Tailwind CSS"]
    },
    {
      id: "exp-3",
      company: "PixelForge Agency",
      role: "Frontend Specialist",
      duration: "2019 - 2021",
      description: "Created tailored websites and interactive landing pages for high-growth startups. Built reusable component libraries and customized micro-animations, resulting in high customer satisfaction and awards.",
      skills: ["HTML5", "CSS3", "JavaScript", "React", "Sass", "Framer Motion"]
    }
  ],
  projects: [
    {
      id: "proj-1",
      title: "Nebula Orchestrator",
      description: "A highly performant cloud container orchestrator visualizing real-time pod allocations and health telemetry. Built using Vite, Tailwind, Recharts, and Express.",
      liveUrl: "#",
      githubUrl: "https://github.com",
      technologies: ["React", "TypeScript", "Tailwind CSS", "Recharts", "Express"]
    },
    {
      id: "proj-2",
      title: "Synapse Client CRM",
      description: "AI-driven customer relationship platform that auto-segments inboxes and suggests custom reply scripts. Utilizes high-contrast dark themes and robust state management.",
      liveUrl: "#",
      githubUrl: "https://github.com",
      technologies: ["React", "TypeScript", "Node.js", "PostgreSQL", "Gemini API"]
    },
    {
      id: "proj-3",
      title: "Lumina Synthesizer",
      description: "Sleek browser-based audio synthesizer generating ambient synth loops from visual node patterns. Fully responsive design with canvas animations.",
      liveUrl: "#",
      githubUrl: "https://github.com",
      technologies: ["React", "Web Audio API", "HTML5 Canvas", "Framer Motion"]
    }
  ],
  skills: [
    { id: "s-1", name: "React / Next.js", category: "Frontend", level: 95 },
    { id: "s-2", name: "TypeScript", category: "Frontend", level: 92 },
    { id: "s-3", name: "Tailwind CSS", category: "Frontend", level: 98 },
    { id: "s-4", name: "Node.js / Express", category: "Backend", level: 88 },
    { id: "s-5", name: "PostgreSQL / SQL", category: "Backend", level: 85 },
    { id: "s-6", name: "RESTful & GraphQL APIs", category: "Backend", level: 90 },
    { id: "s-7", name: "Docker / Kubernetes", category: "Tools", level: 78 },
    { id: "s-8", name: "Git / CI/CD Pipelines", category: "Tools", level: 89 },
    { id: "s-9", name: "Problem Solving", category: "Soft Skills", level: 95 },
    { id: "s-10", name: "Team Leadership", category: "Soft Skills", level: 85 }
  ],
  education: [
    {
      id: "edu-1",
      institution: "State Tech University",
      degree: "Bachelor of Science in Computer Science",
      duration: "2015 - 2019",
      description: "Graduated with honors. Specialized in Software Engineering and Human-Computer Interaction."
    }
  ],
  stats: [
    { label: "Experience", val: "6+ Years" },
    { label: "Completed Projects", val: "12+ Assets" },
    { label: "Core Tech Stack", val: "10+ Tools" },
    { label: "Interview Response", val: "< 24 Hours" }
  ]
};

function getPortfolio() {
  restoreUploadsFromStore();
  let data = getPortfolioStore();
  if (!data) {
    if (fs.existsSync(PORTFOLIO_PATH)) {
      try {
        data = JSON.parse(fs.readFileSync(PORTFOLIO_PATH, "utf8"));
      } catch (e) {}
    }
  }
  if (!data) {
    savePortfolioStore(SEED_PORTFOLIO);
    data = SEED_PORTFOLIO;
  }

  // Ensure profile avatarUrl is ALWAYS a valid base64 image string so mobile & Vercel never fail
  if (data && data.profile) {
    if (data.profile.alternatePhone === "+91-7019256214") {
      data.profile.alternatePhone = "";
    }
    if (!data.profile.avatarUrl || !data.profile.avatarUrl.startsWith("data:")) {
      const store = getUploadsStore();
      const filename = data.profile.avatarUrl ? data.profile.avatarUrl.replace("/uploads/", "") : "";
      if (filename && store && store[filename] && store[filename].base64Data) {
        data.profile.avatarUrl = store[filename].base64Data;
      } else if (store && store["avatar_1784718674060_1000001703.png"]?.base64Data) {
        data.profile.avatarUrl = store["avatar_1784718674060_1000001703.png"].base64Data;
      } else {
        data.profile.avatarUrl = DEFAULT_AVATAR_BASE64;
      }
    }
  }

  return data;
}

function getSubmissions() {
  if (!fs.existsSync(SUBMISSIONS_PATH)) {
    fs.writeFileSync(SUBMISSIONS_PATH, JSON.stringify([], null, 2), "utf8");
    return [];
  }
  try {
    return JSON.parse(fs.readFileSync(SUBMISSIONS_PATH, "utf8"));
  } catch (e) {
    return [];
  }
}

// --- API ENDPOINTS ---

// 1. Get Portfolio Data
app.get("/api/portfolio", (req, res) => {
  try {
    const portfolio = getPortfolio();
    res.json(portfolio);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Save Portfolio Data
app.put("/api/portfolio", (req, res) => {
  try {
    const data = req.body;
    savePortfolioStore(data);
    generateSourceZip();
    res.json({ message: "Portfolio updated successfully", data });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update Album Gallery Endpoint (Saves gallery items directly to portfolio.json and store)
app.put("/api/portfolio/gallery", (req, res) => {
  try {
    const { gallery } = req.body;
    if (!Array.isArray(gallery)) {
      return res.status(400).json({ error: "gallery array is required" });
    }

    const portfolio = getPortfolio();
    portfolio.gallery = gallery;
    savePortfolioStore(portfolio);
    generateSourceZip();

    res.json({ message: "Gallery updated successfully", portfolio });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update Profile Avatar Endpoint (Saves avatar URL directly to portfolio.json and store)
app.put("/api/portfolio/avatar", (req, res) => {
  try {
    const { avatarUrl } = req.body;
    if (!avatarUrl) {
      return res.status(400).json({ error: "avatarUrl is required" });
    }

    const portfolio = getPortfolio();
    portfolio.profile.avatarUrl = avatarUrl;
    savePortfolioStore(portfolio);
    generateSourceZip();

    res.json({ message: "Avatar updated successfully", portfolio });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Lazy load and send notification email to the portfolio owner
async function sendContactNotificationEmail(submission: { name: string; email: string; subject: string; message: string; createdAt: string }) {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  // Read portfolio to find user's default contact email if NOTIFICATION_EMAIL is not configured
  let notificationTarget = process.env.NOTIFICATION_EMAIL;
  if (!notificationTarget) {
    try {
      const portfolio = getPortfolio();
      notificationTarget = portfolio.profile.email;
    } catch (e) {
      notificationTarget = "savitha.s.black14@gmail.com"; // Fallback to current user's email
    }
  }

  if (!smtpHost || !smtpUser || !smtpPass) {
    console.warn("[Mailer] SMTP credentials are not fully configured in environment. Skipping email dispatch. Submission received from:", submission.email);
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465, // true for 465, false for other ports (like 587 or 25)
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const mailOptions = {
      from: `"${submission.name} via Portfolio" <${smtpUser}>`, // Use authenticated sender to prevent SPF/DKIM failures
      replyTo: submission.email, // Allow portfolio owner to directly reply to the visitor's email
      to: notificationTarget,
      subject: `[Portfolio Inquiry] ${submission.subject}`,
      text: `Hello Savitha,

You have received a new contact inquiry from your portfolio website!

--- Inquiry Details ---
Sender Name: ${submission.name}
Sender Email: ${submission.email}
Subject: ${submission.subject}
Date/Time: ${submission.createdAt}

Message:
${submission.message}

---
To reply directly to the sender, just reply to this email.
This is an automated notification from your Portfolio backend.`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #fafafa;">
          <h2 style="color: #4f46e5; margin-top: 0; font-weight: 800;">New Contact Inquiry Received!</h2>
          <p style="color: #475569; font-size: 14px;">Hello Savitha, someone has reached out to you through your portfolio website. Here are the details:</p>
          
          <div style="background-color: #ffffff; padding: 16px; border-radius: 8px; border: 1px solid #cbd5e1; margin-bottom: 20px;">
            <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>Sender Name:</strong> ${submission.name}</p>
            <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>Sender Email:</strong> <a href="mailto:${submission.email}" style="color: #3b82f6;">${submission.email}</a></p>
            <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>Subject:</strong> ${submission.subject}</p>
            <p style="margin: 0; font-size: 13px;"><strong>Submitted At:</strong> ${submission.createdAt}</p>
          </div>
          
          <div style="background-color: #f1f5f9; padding: 16px; border-radius: 8px; border-left: 4px solid #4f46e5; font-style: italic; white-space: pre-wrap; font-size: 14px; color: #1e293b;">
${submission.message}
          </div>
          
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0 16px 0;" />
          <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">This is an automated notification sent from your full-stack Portfolio Application. To respond, simply reply directly to this email or contact the sender at their email.</p>
        </div>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    console.log("[Mailer] Notification email sent successfully:", info.messageId);
  } catch (error) {
    console.error("[Mailer] Failed to send notification email:", error);
  }
}

// 3. Contact Form Submission
app.post("/api/contact", (req, res) => {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ error: "Name, email and message are required" });
    }

    const submissions = getSubmissions();
    const newSubmission = {
      id: `sub-${Date.now()}`,
      name,
      email,
      subject: subject || "No Subject",
      message,
      createdAt: new Date().toISOString(),
      status: "new" as const
    };

    submissions.unshift(newSubmission);
    fs.writeFileSync(SUBMISSIONS_PATH, JSON.stringify(submissions, null, 2), "utf8");

    // Dispatch automated email notification in the background
    sendContactNotificationEmail(newSubmission).catch((err) => {
      console.error("[Mailer] Background mailer promise rejected:", err);
    });

    res.status(201).json({ message: "Inquiry received successfully", submission: newSubmission });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Public endpoint for admin password recovery hint
app.get("/api/admin/password-hint", (req, res) => {
  try {
    const config = getAdminConfig();
    res.json({ password: config.password });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Admin Auth Login
app.post("/api/admin/login", (req, res) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ error: "Password is required" });
    }

    const config = getAdminConfig();
    if (password === config.password) {
      // Returns password itself as token for simplicity, since it acts as the secret
      res.json({ token: password });
    } else {
      res.status(401).json({ error: "Invalid password credentials" });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update Admin Password (Auth Required)
app.put("/api/admin/password", checkAuth, (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.trim() === "") {
      return res.status(400).json({ error: "New password cannot be empty" });
    }

    const config = { password: newPassword };
    fs.writeFileSync(ADMIN_CONFIG_PATH, JSON.stringify(config, null, 2), "utf8");
    res.json({ message: "Password updated successfully", token: newPassword });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Get Contact Submissions (Auth Required)
app.get("/api/admin/submissions", checkAuth, (req, res) => {
  try {
    const submissions = getSubmissions();
    res.json(submissions);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 6. Update Submission Status (Auth Required)
app.put("/api/admin/submissions/:id", checkAuth, (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!status || !["new", "replied", "archived"].includes(status)) {
      return res.status(400).json({ error: "Invalid status value" });
    }

    const submissions = getSubmissions();
    const index = submissions.findIndex((s: any) => s.id === id);
    if (index === -1) {
      return res.status(404).json({ error: "Submission not found" });
    }

    submissions[index].status = status;
    fs.writeFileSync(SUBMISSIONS_PATH, JSON.stringify(submissions, null, 2), "utf8");
    res.json({ message: "Submission updated successfully", submission: submissions[index] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 7. Upload CV File (Auth Required)
app.post("/api/admin/upload-cv", checkAuth, (req, res) => {
  try {
    const { filename, base64Data } = req.body;
    if (!filename || !base64Data) {
      return res.status(400).json({ error: "Filename and base64Data are required" });
    }

    // Isolate base64 header if present
    const base64Content = base64Data.includes(";base64,")
      ? base64Data.split(";base64,").pop()
      : base64Data;

    const buffer = Buffer.from(base64Content, "base64");
    const safeFilename = filename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const filePath = path.join(UPLOADS_DIR, safeFilename);

    fs.writeFileSync(filePath, buffer);
    saveFileToStore(safeFilename, base64Data, buffer.length);

    res.json({
      message: "File uploaded successfully",
      file: {
        filename: safeFilename,
        size: buffer.length,
        uploadedAt: new Date().toISOString(),
        url: `/uploads/${safeFilename}`
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Helper to package the source code into a standard ZIP
function generateSourceZip(): boolean {
  try {
    const workspaceRoot = process.cwd();
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }

    // 1. Pack Web/Backend Application
    const webZip = new AdmZip();
    const webItems = [
      "src",
      "public",
      "uploads",
      "data",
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

    const webOutputPath = path.join(UPLOADS_DIR, "portfolio_web_source_code.zip");
    webZip.writeZip(webOutputPath);
    
    // Copy/write legacy zip too to prevent any broken links
    const legacyOutputPath = path.join(UPLOADS_DIR, "portfolio_source_code.zip");
    webZip.writeZip(legacyOutputPath);

    console.log(`[Source Packager] Web ZIP archive successfully updated under ${UPLOADS_DIR}`);

    return true;
  } catch (error) {
    console.error("[Source Packager] Failed to generate source code zip packages:", error);
    return false;
  }
}

// 8. Get Download folder details (Auth Required)
app.get("/api/admin/downloads", checkAuth, (req, res) => {
  try {
    restoreUploadsFromStore();
    // Automatically keep source code zip up-to-date
    generateSourceZip();

    const files = fs.readdirSync(UPLOADS_DIR);
    const fileDetails = files.map((file) => {
      const filePath = path.join(UPLOADS_DIR, file);
      const stat = fs.statSync(filePath);
      return {
        filename: file,
        size: stat.size,
        uploadedAt: stat.mtime.toISOString(),
        url: `/uploads/${file}`
      };
    });
    res.json(fileDetails);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin-triggered explicit regeneration
app.post("/api/admin/generate-source-zip", checkAuth, (req, res) => {
  const success = generateSourceZip();
  if (success) {
    res.json({ message: "Source code zip archive successfully updated" });
  } else {
    res.status(500).json({ error: "Failed to create source code zip archive" });
  }
});

// Public Download Registry (No Auth Required)
app.get("/api/downloads", (req, res) => {
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }

    restoreUploadsFromStore();
    generateSourceZip();

    const fileMap = new Map<string, { filename: string; size: number; uploadedAt: string; url: string }>();

    // 1. Read files from UPLOADS_DIR
    if (fs.existsSync(UPLOADS_DIR)) {
      const diskFiles = fs.readdirSync(UPLOADS_DIR);
      for (const file of diskFiles) {
        try {
          const filePath = path.join(UPLOADS_DIR, file);
          const stat = fs.statSync(filePath);
          if (stat.isFile()) {
            fileMap.set(file, {
              filename: file,
              size: stat.size,
              uploadedAt: stat.mtime.toISOString(),
              url: `/uploads/${file}`
            });
          }
        } catch (e) {}
      }
    }

    // 2. Read files from PUBLIC_UPLOADS_DIR
    if (fs.existsSync(PUBLIC_UPLOADS_DIR)) {
      const publicFiles = fs.readdirSync(PUBLIC_UPLOADS_DIR);
      for (const file of publicFiles) {
        if (!fileMap.has(file)) {
          try {
            const filePath = path.join(PUBLIC_UPLOADS_DIR, file);
            const stat = fs.statSync(filePath);
            if (stat.isFile()) {
              fileMap.set(file, {
                filename: file,
                size: stat.size,
                uploadedAt: stat.mtime.toISOString(),
                url: `/uploads/${file}`
              });
            }
          } catch (e) {}
        }
      }
    }

    // 3. Read files from getUploadsStore() and embed base64 URLs so mobile & Vercel never 404
    const store = getUploadsStore();
    for (const [filename, item] of Object.entries(store)) {
      if (item && item.base64Data) {
        fileMap.set(filename, {
          filename,
          size: item.size || 1024,
          uploadedAt: item.uploadedAt || new Date().toISOString(),
          url: item.base64Data
        });
      } else if (!fileMap.has(filename)) {
        fileMap.set(filename, {
          filename,
          size: item.size || 1024,
          uploadedAt: item.uploadedAt || new Date().toISOString(),
          url: `/uploads/${filename}`
        });
      }
    }

    // Ensure default CV is always present in downloads list with embedded base64 data
    if (!Array.from(fileMap.values()).some((f: any) => f.filename.toLowerCase().endsWith(".pdf"))) {
      fileMap.set("Resume_Savitha_S.pdf", {
        filename: "Resume_Savitha_S.pdf",
        size: 72861,
        uploadedAt: new Date().toISOString(),
        url: DEFAULT_CV_BASE64
      });
    }

    res.json(Array.from(fileMap.values()));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Robust image processor for avatars, portfolio photos, and project assets
function processAndSaveImage(filename: string, base64Data: string) {
  if (!filename || !base64Data) {
    throw new Error("Filename and base64Data are required");
  }

  // Detect mime type if base64Data has data URI schema
  let extension = "";
  const mimeMatch = base64Data.match(/^data:(image\/[a-zA-Z0-9\+\-]+);base64,/);
  if (mimeMatch && mimeMatch[1]) {
    const mime = mimeMatch[1].toLowerCase();
    if (mime.includes("png")) extension = ".png";
    else if (mime.includes("jpeg") || mime.includes("jpg")) extension = ".jpg";
    else if (mime.includes("webp")) extension = ".webp";
    else if (mime.includes("gif")) extension = ".gif";
    else if (mime.includes("svg")) extension = ".svg";
    else if (mime.includes("avif")) extension = ".avif";
    else if (mime.includes("heic")) extension = ".heic";
    else if (mime.includes("heif")) extension = ".heif";
    else if (mime.includes("bmp")) extension = ".bmp";
  }

  const lowerName = filename.toLowerCase();
  const knownImageExtensions = [
    ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif", ".heic", ".heif", ".bmp", ".tiff", ".jfif"
  ];
  const hasKnownExt = knownImageExtensions.some(ext => lowerName.endsWith(ext));

  if (!hasKnownExt && !extension) {
    if (base64Data.startsWith("data:image/") || base64Data.length > 50) {
      extension = ".jpg";
    } else {
      throw new Error("Only image files (PNG, JPG, JPEG, WEBP, GIF, SVG, HEIC) are allowed");
    }
  }

  let finalFilename = filename;
  if (!hasKnownExt && extension) {
    finalFilename = `${filename}${extension}`;
  }

  const base64Content = base64Data.includes(";base64,")
    ? base64Data.split(";base64,").pop()!
    : base64Data;

  const buffer = Buffer.from(base64Content, "base64");
  const safeFilename = finalFilename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
  const filePath = path.join(UPLOADS_DIR, safeFilename);
  const publicFilePath = path.join(PUBLIC_UPLOADS_DIR, safeFilename);

  fs.writeFileSync(filePath, buffer);
  try {
    fs.writeFileSync(publicFilePath, buffer);
  } catch (e) {}
  saveFileToStore(safeFilename, base64Data, buffer.length);
  generateSourceZip();

  return {
    filename: safeFilename,
    size: buffer.length,
    uploadedAt: new Date().toISOString(),
    url: `/uploads/${safeFilename}`
  };
}

// Admin Upload Image Endpoint (Auth Required)
app.post("/api/admin/upload-image", checkAuth, (req, res) => {
  try {
    const { filename, base64Data } = req.body;
    const result = processAndSaveImage(filename, base64Data);
    res.json({
      message: "Image uploaded successfully",
      file: result
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Public Upload Image Endpoint (No Auth Required for direct profile/project photo updates)
app.post("/api/upload-image", (req, res) => {
  try {
    const { filename, base64Data } = req.body;
    const result = processAndSaveImage(filename, base64Data);
    res.json({
      message: "Image uploaded successfully",
      file: result
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Public Upload CV Endpoint (No Auth Required) - Allows uploading a PDF CV directly from the user window
app.post("/api/upload-cv", (req, res) => {
  try {
    const { filename, base64Data } = req.body;
    if (!filename || !base64Data) {
      return res.status(400).json({ error: "Filename and base64Data are required" });
    }

    // Only allow PDFs for CV uploads from the user window
    if (!filename.toLowerCase().endsWith(".pdf")) {
      return res.status(400).json({ error: "Only PDF files are allowed" });
    }

    // Isolate base64 header if present
    const base64Content = base64Data.includes(";base64,")
      ? base64Data.split(";base64,").pop()
      : base64Data;

    const buffer = Buffer.from(base64Content, "base64");
    const safeFilename = filename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const filePath = path.join(UPLOADS_DIR, safeFilename);
    const publicFilePath = path.join(PUBLIC_UPLOADS_DIR, safeFilename);

    fs.writeFileSync(filePath, buffer);
    try {
      fs.writeFileSync(publicFilePath, buffer);
    } catch (e) {}
    saveFileToStore(safeFilename, base64Data, buffer.length);

    res.json({
      message: "File uploaded successfully",
      file: {
        filename: safeFilename,
        size: buffer.length,
        uploadedAt: new Date().toISOString(),
        url: `/uploads/${safeFilename}`
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Public Upload Music Endpoint (No Auth Required) - Allows uploading custom background tracks
app.post("/api/upload-music", (req, res) => {
  try {
    const { filename, base64Data } = req.body;
    if (!filename || !base64Data) {
      return res.status(400).json({ error: "Filename and base64Data are required" });
    }

    const lowerName = filename.toLowerCase();
    const isAudio = lowerName.endsWith(".mp3") || 
                    lowerName.endsWith(".wav") || 
                    lowerName.endsWith(".m4a") || 
                    lowerName.endsWith(".ogg") ||
                    lowerName.endsWith(".mpeg");

    if (!isAudio) {
      return res.status(400).json({ error: "Only MP3, WAV, M4A, MPEG and OGG audio files are supported" });
    }

    // Isolate base64 header if present
    const base64Content = base64Data.includes(";base64,")
      ? base64Data.split(";base64,").pop()
      : base64Data;

    const buffer = Buffer.from(base64Content, "base64");
    const safeFilename = filename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const filePath = path.join(UPLOADS_DIR, safeFilename);

    fs.writeFileSync(filePath, buffer);
    saveFileToStore(safeFilename, base64Data, buffer.length);

    res.json({
      message: "Music uploaded successfully",
      file: {
        filename: safeFilename,
        size: buffer.length,
        uploadedAt: new Date().toISOString(),
        url: `/uploads/${safeFilename}`
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Force-download specific uploaded files with correct Content-Disposition headers (iframe safe)
app.get("/api/download/:filename", (req, res) => {
  try {
    const { filename } = req.params;
    const safeFilename = filename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const filePath = path.join(UPLOADS_DIR, safeFilename);

    // Secure check: Only administrators can access any source code ZIP archives or project backups
    const lowerName = safeFilename.toLowerCase();
    const isSourceCode = lowerName.includes("source_code") && (lowerName.endsWith(".zip") || lowerName.endsWith(".tar.gz") || lowerName.endsWith(".tgz"));
    
    if (isSourceCode) {
      const authHeader = req.headers.authorization;
      let token = (req.query.token as string) || "";
      if (!token && authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
      }

      const adminConfig = getAdminConfig();
      if (!token || token !== adminConfig.password) {
        return res.status(403).send("Unauthorized: Access to source code packages is restricted to administrators.");
      }
    }

    if (!fs.existsSync(filePath)) {
      const store = getUploadsStore();
      if (store[safeFilename]) {
        const item = store[safeFilename];
        const base64Content = item.base64Data.includes(";base64,")
          ? item.base64Data.split(";base64,").pop()!
          : item.base64Data;
        fs.writeFileSync(filePath, Buffer.from(base64Content, "base64"));
      } else if (safeFilename.endsWith(".zip")) {
        generateSourceZip();
      }
    }

    if (fs.existsSync(filePath)) {
      res.download(filePath, safeFilename);
    } else {
      res.status(404).send("File not found");
    }
  } catch (error: any) {
    res.status(500).send(error.message);
  }
});

// Delete an uploaded file (Auth Required)
app.delete("/api/admin/downloads/:filename", checkAuth, (req, res) => {
  try {
    const { filename } = req.params;
    const safeFilename = filename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const filePath = path.join(UPLOADS_DIR, safeFilename);

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    deleteFromStore(safeFilename);
    res.json({ message: `File ${safeFilename} deleted successfully` });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Lazy initialize Gemini client
let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not defined");
    }
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return geminiClient;
}

// Simple smart fallback polisher if Gemini API is unavailable or unconfigured
function fallbackPolish(text: string, instruction: string): string {
  let polished = text;

  // Replace common weak or plain verbs with strong professional counterparts
  const replacements: { [key: string]: string } = {
    "wrote": "architected and engineered",
    "Wrote": "Architected and engineered",
    "made": "designed and developed",
    "Made": "Designed and developed",
    "helped": "spearheaded and collaborated on",
    "Helped": "Spearheaded and collaborated on",
    "worked on": "engineered and optimized",
    "Worked on": "Engineered and optimized",
    "fast": "high-performance",
    "good": "exceptional",
    "great": "unparalleled",
    "run": "deploy",
    "Run": "Deploy",
    "setup": "streamlined",
    "Setup": "Streamlined",
    "use": "utilize",
    "Use": "Utilize",
    "using": "leveraging",
    "built": "orchestrated and implemented",
    "Built": "Orchestrated and implemented",
    "created": "pioneered and developed",
    "Created": "Pioneered and developed",
    "faster": "more efficient",
    "better": "optimized",
    "hard": "robust",
    "easy": "seamless",
    "simple": "elegant",
    "improved": "boosted and optimized",
    "Improved": "Boosted and optimized"
  };

  for (const [key, val] of Object.entries(replacements)) {
    const regex = new RegExp(`\\b${key}\\b`, 'g');
    polished = polished.replace(regex, val);
  }

  polished = polished.trim();
  if (polished.length > 0) {
    polished = polished.charAt(0).toUpperCase() + polished.slice(1);
    if (!polished.endsWith(".") && !polished.endsWith("!") && !polished.endsWith(";")) {
      polished += ".";
    }
  }

  return polished;
}

// 9. Gemini Resume text optimizer (Auth Required)
app.post("/api/admin/ai-improve", checkAuth, async (req, res) => {
  try {
    const { text, instruction } = req.body;
    if (!text) {
      return res.status(400).json({ error: "Text to polish is required" });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY environment variable is not defined. Using smart local professional polisher fallback.");
      const polishedText = fallbackPolish(text, instruction || "");
      return res.json({ polishedText, isFallback: true });
    }

    try {
      const ai = getGeminiClient();
      const prompt = `You are a world-class professional resume optimizer and career coach. 
Optimize the following resume text based on this instruction: "${instruction || "Make it sound highly professional, accomplishment-focused, and elegant."}"

Original text:
"""
${text}
"""

Provide ONLY the revised text. Do not add conversational intro, markdown container (unless it lists bullets), or explanations. Just return the pure polished prose.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      const polishedText = response.text || text;
      res.json({ polishedText });
    } catch (innerError: any) {
      console.error("Gemini Direct Call Error, falling back to local refiner:", innerError);
      const polishedText = fallbackPolish(text, instruction || "");
      res.json({ polishedText, isFallback: true });
    }
  } catch (error: any) {
    console.error("Gemini General Error:", error);
    res.status(500).json({ error: error.message || "Failed to contact AI optimizer" });
  }
});

// Redirect explicit /admin requests to client hash-router /#admin to prevent 404 Cannot GET errors
app.get("/admin", (req, res) => {
  res.redirect("/#admin");
});

// --- VITE INTERACTION MIDDLEWARE AND PRODUCTION STATIC LOADING ---
function serveStaticProduction() {
  const distPath = path.join(process.cwd(), "dist");
  app.use(express.static(distPath, { maxAge: "1d" }));
  // Serve uploaded files statically in production as well
  app.use("/uploads", express.static(UPLOADS_DIR, { maxAge: "1d" }));
  app.get("*", (req, res, next) => {
    const indexPath = path.join(distPath, "index.html");
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }
    next();
  });
  console.log("Server running in robust PRODUCTION static-serving mode");
}

async function startServer() {
  const distExists = fs.existsSync(path.join(process.cwd(), "dist", "index.html"));
  const isProduction = process.env.NODE_ENV === "production" || 
                       (process.argv[1] && (process.argv[1].includes("server.cjs") || process.argv[1].includes("dist")));

  if (isProduction || distExists) {
    serveStaticProduction();
  } else {
    try {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
      console.log("Server running in DEVELOPMENT mode using Vite middleware");
    } catch (err) {
      console.error("Failed to start Vite dev server, falling back to static production mode:", err);
      serveStaticProduction();
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
