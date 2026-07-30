/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Profile {
  name: string;
  title: string;
  bio: string;
  avatarUrl: string;
  email: string;
  alternateEmail?: string;
  phone: string;
  alternatePhone?: string;
  location: string;
  socials: {
    github?: string;
    linkedin?: string;
    twitter?: string;
    website?: string;
  };
}

export interface Experience {
  id: string;
  company: string;
  role: string;
  duration: string;
  description: string;
  skills: string[];
}

export interface Project {
  id: string;
  title: string;
  description: string;
  imageUrl?: string;
  liveUrl?: string;
  githubUrl?: string;
  technologies: string[];
}

export interface Skill {
  id: string;
  name: string;
  category: "Frontend" | "Backend" | "Tools" | "Soft Skills" | string;
  level: number; // 1-100 for visual bars
}

export interface Education {
  id: string;
  institution: string;
  degree: string;
  duration: string;
  description?: string;
}

export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
  status: "new" | "replied" | "archived";
}

export interface UploadedFile {
  filename: string;
  size: number;
  uploadedAt: string;
  url: string;
}

export interface StatBox {
  label: string;
  val: string;
}

export interface GalleryItem {
  id: string;
  url: string;
  title?: string;
  caption?: string;
  createdAt: string;
}

export interface PortfolioData {
  profile: Profile;
  experience: Experience[];
  projects: Project[];
  skills: Skill[];
  education: Education[];
  stats?: StatBox[];
  gallery?: GalleryItem[];
}
