# SAVITHA S — Senior Full-Stack Research Engineer Portfolio

A full-stack, responsive portfolio website and interactive admin console built with **React**, **Vite**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, and an **Express.js** Node backend.

---

## 🚀 Features

- **Interactive Portfolio Header & Hero**: Live dynamic particle/bubble visual effects, floating badges, and smooth scroll navigation.
- **Dynamic Content Sections**: Experience timeline, interactive research projects showcase, technical skills matrix, education, and live stats.
- **Built-in Admin Console**: Secured route (`/admin`) to update bio, experience, projects, skills, and stats with live persistence.
- **RESTful API**: Node.js & Express server handling read/write persistence for portfolio data.

---

## 🛠️ Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide React, Framer Motion
- **Backend**: Node.js, Express.js
- **Build Tools**: Vite, esbuild, tsx
- **Icons**: Lucide React

---

## 💻 Local Development Setup

### 1. Prerequisites
Ensure you have **Node.js** (v18 or higher) and **npm** installed.

### 2. Installation
Clone the repository and install dependencies:

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY_NAME.git
cd YOUR_REPOSITORY_NAME
npm install
```

### 3. Environment Configuration
Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Define any required environment variables inside `.env`:
```env
PORT=3000
ADMIN_PASSWORD=your_admin_password
GEMINI_API_KEY=your_gemini_api_key
```

### 4. Run Development Server
Start the full-stack development server with hot reloading:

```bash
npm run dev
```

The application will be running at [http://localhost:3000](http://localhost:3000).

---

## 📦 Building for Production

To compile both the Vite frontend and bundle the Express server into `dist/server.cjs`:

```bash
npm run build
```

To run the production build locally:

```bash
npm start
```

---

## 📤 How to Push to GitHub

1. **Initialize Git Repository** (if not already initialized):
   ```bash
   git init
   ```

2. **Stage and Commit Files**:
   ```bash
   git add .
   git commit -m "Initial commit - Portfolio & Admin Console"
   ```

3. **Link to GitHub & Push**:
   Create a new repository on [GitHub](https://github.com/new) and run:
   ```bash
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
   git push -u origin main
   ```

---

## 🌐 Publishing / Deploying Live

Since this is a **Full-Stack Application** (Express API + React Frontend), the recommended platforms for deployment are **Render**, **Railway**, **Fly.io**, or **Docker**:

### Option 1: Render (Recommended for Free Hosting)
1. Sign up on [Render.com](https://render.com/).
2. Click **New +** -> **Web Service**.
3. Connect your GitHub repository.
4. Set the exact build and start settings:
   - **Runtime**: `Node`
   - **Build Command**: `npm run build`
   - **Start Command**: `npm start`
5. Under **Environment Variables** on Render, add:
   - `NODE_VERSION`: `20`
   - `NODE_ENV`: `production`
   - `ADMIN_PASSWORD`: *(Optional - set your password for the admin console)*
6. Click **Create Web Service**. Render will build and deploy your app live!

#### 🔧 Troubleshooting Render "Exited with status 1" Errors:
- **Build Command Error**: Ensure **Build Command** is set to `npm run build` (or `npm install && npm run build`). If it was set to empty or `npm install`, the frontend and server bundle won't be compiled.
- **Start Command Error**: Ensure **Start Command** is set to `npm start`. If Render attempts to run a default non-existent script, it will fail.
- **Node Version Error**: In Render's **Environment** tab, set `NODE_VERSION` to `20`.

### Option 2: Blueprint Deployment (render.yaml)
If you deploy using Render Blueprints, a `render.yaml` file is included in the project root with pre-configured build & start parameters.

### Option 2: Railway
1. Sign up on [Railway.app](https://railway.app/).
2. Click **New Project** -> **Deploy from GitHub repo**.
3. Select your repository.
4. Railway auto-detects `npm run build` and `npm start`.

---

## 📄 License

MIT License — free to use and customize.
