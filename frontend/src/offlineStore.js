const DB_NAME = "proficms-offline-v1";
const DB_VERSION = 1;
const SNAPSHOT_STORE = "snapshots";
const QUEUE_STORE = "queuedDrafts";

function openDatabase() {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available in this browser."));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(SNAPSHOT_STORE)) {
        database.createObjectStore(SNAPSHOT_STORE, { keyPath: "key" });
      }
      if (!database.objectStoreNames.contains(QUEUE_STORE)) {
        const queue = database.createObjectStore(QUEUE_STORE, { keyPath: "id" });
        queue.createIndex("localId", "localId", { unique: true });
        queue.createIndex("createdAt", "createdAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Unable to open offline storage."));
    request.onblocked = () => reject(new Error("Offline storage upgrade is blocked by another open tab."));
  });
}

async function withStore(storeName, mode, operation) {
  const database = await openDatabase();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const store = transaction.objectStore(storeName);
      let result;

      try {
        result = operation(store);
      } catch (error) {
        transaction.abort();
        reject(error);
        return;
      }

      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error || new Error("Offline storage transaction failed."));
      transaction.onabort = () => reject(transaction.error || new Error("Offline storage transaction was cancelled."));
    });
  } finally {
    database.close();
  }
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed."));
  });
}

export async function saveOfflineSnapshot(key, data) {
  return withStore(SNAPSHOT_STORE, "readwrite", (store) => {
    store.put({ key, data, updatedAt: new Date().toISOString() });
  });
}

export async function getOfflineSnapshot(key) {
  return withStore(SNAPSHOT_STORE, "readonly", (store) => requestResult(store.get(key)))
    .then((record) => record?.data ?? null);
}

export async function deleteOfflineSnapshot(key) {
  return withStore(SNAPSHOT_STORE, "readwrite", (store) => {
    store.delete(key);
  });
}

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function enqueueOfflineDraft(kind, payload) {
  if (!(["section", "project"].includes(kind))) {
    throw new Error("Unsupported offline draft type.");
  }

  const localId = `offline-${kind}-${makeId()}`;
  const record = {
    id: makeId(),
    localId,
    kind,
    payload,
    createdAt: new Date().toISOString(),
    lastError: "",
  };

  await withStore(QUEUE_STORE, "readwrite", (store) => store.add(record));
  return record;
}

export async function listOfflineDrafts() {
  return withStore(QUEUE_STORE, "readonly", (store) => requestResult(store.getAll()))
    .then((records) => records.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))));
}

export async function removeOfflineDraft(localId) {
  const records = await listOfflineDrafts();
  const record = records.find((item) => item.localId === localId);
  if (!record) return false;

  await withStore(QUEUE_STORE, "readwrite", (store) => store.delete(record.id));
  return true;
}

export async function syncOfflineDraftQueue(sendDraft) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { synced: 0, remaining: await listOfflineDrafts(), errors: [] };
  }

  const records = await listOfflineDrafts();
  let synced = 0;
  const errors = [];

  for (const record of records) {
    try {
      await sendDraft(record);
      await withStore(QUEUE_STORE, "readwrite", (store) => store.delete(record.id));
      synced += 1;
    } catch (error) {
      const message = error?.message || "Synchronization failed.";
      errors.push({ localId: record.localId, message });
      await withStore(QUEUE_STORE, "readwrite", (store) => {
        store.put({ ...record, lastError: message, lastAttemptAt: new Date().toISOString() });
      });

      // Authentication/CSRF problems apply to the whole queue; avoid repeated requests.
      if (/401|419|not authenticated|security token|csrf/i.test(message)) break;
    }
  }

  return { synced, remaining: await listOfflineDrafts(), errors };
}
