/**
 * IndexedDB helper for storing uploaded files (CVs, PDFs, images)
 * permanently in browser storage without size limits (bypassing 5MB localStorage limit).
 */

const DB_NAME = "PortfolioFileStorage";
const STORE_NAME = "uploaded_files";
const GALLERY_STORE_NAME = "gallery_items";
const DB_VERSION = 2;

export interface StoredFile {
  filename: string;
  size: number;
  uploadedAt: string;
  url: string;
}

export interface StoredGalleryItem {
  id: string;
  url: string;
  title?: string;
  caption?: string;
  createdAt: string;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "filename" });
      }
      if (!db.objectStoreNames.contains(GALLERY_STORE_NAME)) {
        db.createObjectStore(GALLERY_STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveFileToIndexedDB(fileObj: StoredFile): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(fileObj);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn("IndexedDB save warning:", err);
  }
}

export async function getFilesFromIndexedDB(): Promise<StoredFile[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn("IndexedDB read warning:", err);
    return [];
  }
}

export async function deleteFileFromIndexedDB(filename: string): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(filename);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn("IndexedDB delete warning:", err);
  }
}

export async function saveGalleryItemToIndexedDB(item: StoredGalleryItem): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE_NAME, "readwrite");
      const store = tx.objectStore(GALLERY_STORE_NAME);
      const req = store.put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn("IndexedDB gallery save warning:", err);
  }
}

export async function saveGalleryListToIndexedDB(items: StoredGalleryItem[]): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(GALLERY_STORE_NAME, "readwrite");
    const store = tx.objectStore(GALLERY_STORE_NAME);
    for (const item of items) {
      store.put(item);
    }
  } catch (err) {
    console.warn("IndexedDB gallery batch save warning:", err);
  }
}

export async function getGalleryFromIndexedDB(): Promise<StoredGalleryItem[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE_NAME, "readonly");
      const store = tx.objectStore(GALLERY_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn("IndexedDB gallery read warning:", err);
    return [];
  }
}

export async function deleteGalleryItemFromIndexedDB(id: string): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE_NAME, "readwrite");
      const store = tx.objectStore(GALLERY_STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn("IndexedDB gallery delete warning:", err);
  }
}
