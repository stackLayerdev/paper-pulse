import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';
import { getFirebaseDb, getFirebaseStorage } from '@/lib/firebase/client';
import { generateResearchReportPdf } from '@/lib/documents/pdf';
import type {
  ChatMessage,
  ChatRecord,
  DocumentRecord,
  ResearchReport,
  TaskRecord,
} from '@/types/domain';

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function listUserChats(uid: string): Promise<ChatRecord[]> {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'users', uid, 'chats'),
    orderBy('updatedAt', 'desc'),
    limit(50)
  );
  const snap = await getDocs(q);
  const chats = snap.docs.map((d) => d.data() as ChatRecord);
  // Sort pinned first, then by updatedAt descending
  return chats.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

export async function createUserChat(
  uid: string,
  params?: {
    title?: string;
    agentId?: string;
    agentName?: string;
    agentHashtag?: string;
  }
): Promise<ChatRecord> {
  const db = getFirebaseDb();
  const chatRef = doc(collection(db, 'users', uid, 'chats'));
  const now = Date.now();
  const chat: ChatRecord = {
    id: chatRef.id,
    ownerId: uid,
    title: params?.title || 'New Research Chat',
    agentId: params?.agentId || 'research-agent-v1',
    agentName: params?.agentName || 'Research Agent',
    agentHashtag: params?.agentHashtag || 'research',
    pinned: false,
    lastMessagePreview: 'Start a conversation or type #research…',
    messageCount: 0,
    settings: {
      resultCount: 8,
      includeFoundational: true,
      autoSaveDocuments: true,
    },
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(chatRef, chat);
  return chat;
}

export async function updateUserChat(
  uid: string,
  chatId: string,
  patch: Partial<ChatRecord>
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, 'users', uid, 'chats', chatId), stripUndefined({
    ...patch,
    updatedAt: Date.now(),
  }));
}

export async function deleteUserChat(uid: string, chatId: string): Promise<void> {
  const db = getFirebaseDb();
  const msgSnap = await getDocs(
    collection(db, 'users', uid, 'chats', chatId, 'messages')
  );
  const batch = writeBatch(db);
  msgSnap.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'users', uid, 'chats', chatId));
  await batch.commit();
}

export async function listChatMessages(
  uid: string,
  chatId: string,
  maxMessages = 60
): Promise<ChatMessage[]> {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'users', uid, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(maxMessages)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as ChatMessage);
}

export async function saveChatMessage(
  uid: string,
  chatId: string,
  message: ChatMessage
): Promise<void> {
  const db = getFirebaseDb();
  await setDoc(
    doc(db, 'users', uid, 'chats', chatId, 'messages', message.id),
    stripUndefined(message)
  );
}

export async function saveUserTask(uid: string, task: TaskRecord): Promise<void> {
  const db = getFirebaseDb();
  await setDoc(doc(db, 'users', uid, 'tasks', task.id), stripUndefined(task));
}

export async function saveUserDocument(params: {
  uid: string;
  chatId: string;
  taskId: string;
  agentId: string;
  report: ResearchReport;
  markdownContent: string;
}): Promise<DocumentRecord> {
  const db = getFirebaseDb();
  const docRef = doc(collection(db, 'users', params.uid, 'documents'));
  const now = Date.now();
  const storagePath = `users/${params.uid}/documents/${docRef.id}.pdf`;

  const record: DocumentRecord = {
    id: docRef.id,
    ownerId: params.uid,
    chatId: params.chatId,
    taskId: params.taskId,
    agentId: params.agentId,
    title: params.report.title,
    format: 'markdown_pdf',
    storagePath,
    markdownContent: params.markdownContent,
    report: params.report,
    status: 'ready',
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(docRef, stripUndefined(record));

  // Optional upload of PDF binary to private Firebase Storage when Storage bucket is enabled
  if (process.env.NEXT_PUBLIC_ENABLE_FIREBASE_STORAGE === 'true') {
    try {
      const storage = getFirebaseStorage();
      const pdfBlob = generateResearchReportPdf(params.report);
      await uploadBytes(ref(storage, storagePath), pdfBlob, {
        contentType: 'application/pdf',
      });
    } catch {
      // Storage bucket not provisioned; Firestore record & client PDF export still work
    }
  }

  return record;
}

export async function listUserDocuments(uid: string): Promise<DocumentRecord[]> {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'users', uid, 'documents'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as DocumentRecord);
}

export async function getUserDocument(
  uid: string,
  documentId: string
): Promise<DocumentRecord | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, 'users', uid, 'documents', documentId));
  return snap.exists() ? (snap.data() as DocumentRecord) : null;
}

export async function deleteUserDocument(
  uid: string,
  documentId: string
): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, 'users', uid, 'documents', documentId));
}

export interface DriveIntegrationState {
  connected: boolean;
  scope: string;
  connectedAt: number;
  updatedAt: number;
}

export async function saveDriveIntegrationState(
  uid: string,
  connected: boolean
): Promise<void> {
  const db = getFirebaseDb();
  const now = Date.now();
  await setDoc(doc(db, 'users', uid, 'integrations', 'google_drive'), {
    connected,
    scope: 'https://www.googleapis.com/auth/drive.file',
    connectedAt: now,
    updatedAt: now,
  });
}

export async function getDriveIntegrationState(
  uid: string
): Promise<DriveIntegrationState | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, 'users', uid, 'integrations', 'google_drive'));
  return snap.exists() ? (snap.data() as DriveIntegrationState) : null;
}
