# Standalone Portfolio Mobile App (Expo / React Native)

This is the standalone, native mobile application version of your professional portfolio folder. Built using **React Native** and **Expo Go**, it runs smoothly on both iOS and Android.

## Features

- **Mobile Native Navigation**: Sleek, gesture-friendly tabbed layout specifically tuned for smartphone screens.
- **Biometric Slate Dark Design**: Tailored around the modern, high-contrast Cosmic Slate dark color scheme.
- **Dynamic Content Binding**: Read directly from your live server's resume data or operate fully standalone.
- **Native Forms**: Fully functional Contact Submission portal linking back to your admin server!

---

## Quick Start Guide

### 1. Prerequisite Checklist
Make sure you have Node.js (v18+) installed on your machine.

### 2. Install Expo CLI & Dependencies
Run the following commands in this directory:
```bash
# Install the project dependencies
npm install

# Install Expo globally (if you haven't already)
npm install -g expo-cli
```

### 3. Run the Development Server
```bash
# Start Expo development server
npm start
```
This will start the bundler and display a **QR Code** in your terminal.

### 4. Launch on Your Phone
- **iOS**: Download **Expo Go** from the Apple App Store, open your Camera, and scan the QR Code.
- **Android**: Download **Expo Go** from the Google Play Store, open the app, and scan the QR Code.

---

## Configuration & API Connection

Inside `App.tsx`, you can change the `BACKEND_URL` to point to your deployed backend:
```typescript
const BACKEND_URL = "https://your-deployed-web-app-url.run.app";
```
When running on local computers during testing, use your machine's local IP address (e.g., `http://192.168.1.XX:3000`) instead of `localhost` so your physical smartphone can route to the API.

---

## Build for Production
To build a standalone `.apk` or `.ipa` app package for Google Play Store or Apple App Store, configure and run **EAS Build**:
```bash
# Sign in to your Expo account
npx eas login

# Build for Android
npx eas build --platform android

# Build for iOS
npx eas build --platform ios
```
