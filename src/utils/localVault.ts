import { LoadedExam, Question } from '../types/exam';

const DB_NAME = 'nbme_exam_vault_v1';
const DB_VERSION = 1;
const EXAMS_STORE = 'exams';
const IMAGES_STORE = 'images';

export interface StoredVaultExamRecord {
  storageKey: string; // `${scope}::${exam_id}`
  scope: string; // 'guest' or user UID
  exam_id: string;
  title: string;
  source: 'local';
  sections: number[];
  /** Questions with original relative image paths (e.g. images/nbme_26/fig1.png) */
  questions: Question[];
  savedAt: number;
}

export interface StoredVaultImageRecord {
  storageKey: string; // `${scope}::${exam_id}::${imageKey}`
  scope: string;
  exam_id: string;
  imageKey: string; // normalized relative path
  blob: Blob;
  mimeType: string;
  savedAt: number;
}

function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDBAvailable()) {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(EXAMS_STORE)) {
        const examStore = db.createObjectStore(EXAMS_STORE, {
          keyPath: 'storageKey',
        });
        examStore.createIndex('by_scope', 'scope', { unique: false });
      }
      if (!db.objectStoreNames.contains(IMAGES_STORE)) {
        const imgStore = db.createObjectStore(IMAGES_STORE, {
          keyPath: 'storageKey',
        });
        imgStore.createIndex('by_scope_exam', ['scope', 'exam_id'], {
          unique: false,
        });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB vault.'));
  });
}

export function makeVaultExamKey(scope: string, examId: string): string {
  return `${scope}::${examId}`;
}

export function makeVaultImageKey(
  scope: string,
  examId: string,
  imageKey: string
): string {
  return `${scope}::${examId}::${imageKey.toLowerCase()}`;
}

export async function saveExamToLocalVault(
  scope: string,
  rawExam: LoadedExam,
  imageBlobs: Map<string, Blob>
): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const db = await openVaultDB();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([EXAMS_STORE, IMAGES_STORE], 'readwrite');
    const examStore = tx.objectStore(EXAMS_STORE);
    const imgStore = tx.objectStore(IMAGES_STORE);
    const now = Date.now();

    const examRec: StoredVaultExamRecord = {
      storageKey: makeVaultExamKey(scope, rawExam.exam_id),
      scope,
      exam_id: rawExam.exam_id,
      title: rawExam.title,
      source: 'local',
      sections: rawExam.sections,
      questions: rawExam.questions,
      savedAt: now,
    };
    examStore.put(examRec);

    for (const [imageKey, blob] of imageBlobs.entries()) {
      const imgRec: StoredVaultImageRecord = {
        storageKey: makeVaultImageKey(scope, rawExam.exam_id, imageKey),
        scope,
        exam_id: rawExam.exam_id,
        imageKey,
        blob,
        mimeType: blob.type || 'image/png',
        savedAt: now,
      };
      imgStore.put(imgRec);
    }

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to write exam to IndexedDB vault.'));
    };
  });
}


export async function loadVaultExamsForScope(scope: string): Promise<{
  exams: LoadedExam[];
  rawExamRecords: StoredVaultExamRecord[];
  createdUrls: string[];
  imageBlobsByExam: Map<string, Map<string, Blob>>;
}> {
  if (!isIndexedDBAvailable()) {
    return {
      exams: [],
      rawExamRecords: [],
      createdUrls: [],
      imageBlobsByExam: new Map(),
    };
  }

  const db = await openVaultDB();

  const rawRecords = await new Promise<StoredVaultExamRecord[]>(
    (resolve, reject) => {
      const tx = db.transaction([EXAMS_STORE], 'readonly');
      const index = tx.objectStore(EXAMS_STORE).index('by_scope');
      const req = index.getAll(scope);
      req.onsuccess = () =>
        resolve((req.result as StoredVaultExamRecord[]) ?? []);
      req.onerror = () =>
        reject(req.error ?? new Error('Failed to read saved exams.'));
    }
  );

  const createdUrls: string[] = [];
  const hydratedExams: LoadedExam[] = [];
  const imageBlobsByExam = new Map<string, Map<string, Blob>>();

  for (const rec of rawRecords.sort((a, b) => a.savedAt - b.savedAt)) {
    const imgs = await new Promise<StoredVaultImageRecord[]>(
      (resolve, reject) => {
        const tx = db.transaction([IMAGES_STORE], 'readonly');
        const index = tx.objectStore(IMAGES_STORE).index('by_scope_exam');
        const req = index.getAll([scope, rec.exam_id]);
        req.onsuccess = () =>
          resolve((req.result as StoredVaultImageRecord[]) ?? []);
        req.onerror = () =>
          reject(req.error ?? new Error('Failed to read saved exam images.'));
      }
    );

    const urlByLowerKey = new Map<string, string>();
    const blobMap = new Map<string, Blob>();
    for (const imgRec of imgs) {
      const url = URL.createObjectURL(imgRec.blob);
      createdUrls.push(url);
      urlByLowerKey.set(imgRec.imageKey.toLowerCase(), url);
      blobMap.set(imgRec.imageKey, imgRec.blob);
    }
    imageBlobsByExam.set(rec.exam_id, blobMap);

    const hydratedQuestions: Question[] = rec.questions.map((q) => {
      if (!q.images || q.images.length === 0) return q;
      return {
        ...q,
        images: q.images.map((img) => {
          const clean = img.file.replace(/\\/g, '/').replace(/^\/+/, '');
          const matchedUrl = urlByLowerKey.get(clean.toLowerCase());
          return {
            ...img,
            file: matchedUrl ?? img.file,
          };
        }),
      };
    });

    hydratedExams.push({
      exam_id: rec.exam_id,
      title: rec.title,
      source: 'local',
      sections: rec.sections,
      questions: hydratedQuestions,
    });
  }

  db.close();
  return {
    exams: hydratedExams,
    rawExamRecords: rawRecords,
    createdUrls,
    imageBlobsByExam,
  };
}

export async function removeExamFromLocalVault(
  scope: string,
  examId: string
): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const db = await openVaultDB();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([EXAMS_STORE, IMAGES_STORE], 'readwrite');
    tx.objectStore(EXAMS_STORE).delete(makeVaultExamKey(scope, examId));

    const imgStore = tx.objectStore(IMAGES_STORE);
    const imgIndex = imgStore.index('by_scope_exam');
    const cursorReq = imgIndex.openKeyCursor(IDBKeyRange.only([scope, examId]));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        imgStore.delete(cursor.primaryKey);
        cursor.continue();
      }
    };

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to remove exam from IndexedDB.'));
    };
  });
}

