import type { AIGuideline } from '@/lib/types';
import { collection, doc, getDocs, getDoc, setDoc, addDoc, deleteDoc, query, where, writeBatch, Firestore } from 'firebase/firestore';
import { logger } from '@/lib/logger';

const GUIDELINES_COLLECTION = 'ai_guidelines';
const AI_CONFIG_DOC = 'ai_config';

export const BUILTIN_GUIDELINES: Omit<AIGuideline, 'id'>[] = [
  {
    text: 'ZASADA NOCNYCH ZMIAN: Jeśli pracownik kończy zmianę między 00:00-06:00 (noc z dnia X na dzień X+1), MUSI mieć wolne w dniu X+1 i może wrócić do pracy najwcześniej w dniu X+2. Przykład: Zmiana niedziela 23:00 - poniedziałek 02:00 → wolne w poniedziałek, praca od wtorku.',
    priority: 'wysoki',
    isBuiltIn: true,
  },
  {
    text: 'PROWADZĄCY ZMIANĘ: Na każdej zmianie wymagany jest Prowadzący zmianę. Tylko pracownicy z rolą Kierownik, Z-ca kierownika lub SSK mogą pełnić tę funkcję.',
    priority: 'wysoki',
    isBuiltIn: true,
  },
  {
    text: 'URLOPY I ZWOLNIENIA: Nigdy nie przypisuj pracowników do zmian w dniach, w których są na urlopie lub zwolnieniu lekarskim. Sprawdzaj dostępność przed przypisaniem.',
    priority: 'wysoki',
    isBuiltIn: true,
  },
];

/**
 * Inicjalizuje wbudowane zasady w Firestore, jeśli jeszcze nie istnieją.
 */
export async function initializeBuiltinGuidelines(db: Firestore | null) {
  const firestore = db;
  if (!firestore) {
    logger.error('[AIGuidelines:initializeBuiltinGuidelines] Firestore niedostępny');
    return [];
  }

  const guidelinesCollection = collection(firestore, GUIDELINES_COLLECTION);
  const q = query(guidelinesCollection, where('isBuiltIn', '==', true));
  const querySnapshot = await getDocs(q);
  const existingBuiltinTexts = new Set(querySnapshot.docs.map(d => d.data().text));

  const batch = writeBatch(firestore);
  let hasNewGuidelines = false;

  BUILTIN_GUIDELINES.forEach(guideline => {
    if (!existingBuiltinTexts.has(guideline.text)) {
      const newDocRef = doc(guidelinesCollection);
      batch.set(newDocRef, guideline);
      hasNewGuidelines = true;
    }
  });

  if (hasNewGuidelines) {
    await batch.commit();
  }
}

/**
 * Ładuje wszystkie zasady (wbudowane i użytkownika) z Firestore.
 */
export async function loadGuidelines(db: Firestore | null): Promise<AIGuideline[]> {
  await initializeBuiltinGuidelines(db); // Przekazanie db
  const firestore = db;
  if (!firestore) {
    logger.error('[AIGuidelines:loadGuidelines] Firestore niedostępny');
    return [];
  }

  const guidelinesCollection = collection(firestore, GUIDELINES_COLLECTION);
  const querySnapshot = await getDocs(guidelinesCollection);
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AIGuideline));
}

/**
 * Zapisuje klucz API Gemini w Firestore.
 */
export async function saveApiKey(db: Firestore | null, apiKey: string) {
  const firestore = db;
  if (!firestore) {
    logger.error('[AIGuidelines:saveApiKey] Firestore niedostępny');
    return;
  }

  const configRef = doc(collection(firestore, 'config'), AI_CONFIG_DOC);
  await setDoc(configRef, { apiKey }, { merge: true });
}

/**
 * Ładuje klucz API Gemini z Firestore.
 */
export async function loadApiKey(db: Firestore | null): Promise<string | null> {
  const firestore = db;
  if (!firestore) {
    logger.error('[AIGuidelines:loadApiKey] Firestore niedostępny');
    return null;
  }

  const configRef = doc(collection(firestore, 'config'), AI_CONFIG_DOC);
  const docSnap = await getDoc(configRef);
  if (docSnap.exists()) {
    const data = docSnap.data();
    return data?.apiKey || null;
  }
  return null;
}

/**
 * Dodaje nową zasadę użytkownika do Firestore.
 */
export async function addGuideline(db: Firestore | null, text: string, priority: 'wysoki' | 'sredni' | 'niski'): Promise<AIGuideline> {
  const newGuideline: Omit<AIGuideline, 'id'> = {
    text,
    priority,
    isBuiltIn: false,
  };
  
  const firestore = db;
  if (!firestore) {
    throw new Error('Firestore not available');
  }

  const guidelinesCollection = collection(firestore, GUIDELINES_COLLECTION);
  const newDocRef = await addDoc(guidelinesCollection, newGuideline);
  return { id: newDocRef.id, ...newGuideline };
}

/**
 * Usuwa zasadę użytkownika z Firestore.
 */
export async function deleteGuideline(db: Firestore | null, id: string): Promise<void> {
  const firestore = db;
  if (!firestore) {
    throw new Error('Firestore not available');
  }

  const guidelineRef = doc(collection(firestore, GUIDELINES_COLLECTION), id);
  const docSnap = await getDoc(guidelineRef);
  if (docSnap.exists() && docSnap.data()?.isBuiltIn) {
    throw new Error('Nie można usunąć wbudowanej zasady.');
  }
  await deleteDoc(guidelineRef);
}

/**
 * Aktualizuje istniejącą zasadę w Firestore.
 */
export async function updateGuideline(db: Firestore | null, id: string, text: string, priority: 'wysoki' | 'sredni' | 'niski'): Promise<void> {
  const firestore = db;
  if (!firestore) {
    throw new Error('Firestore not available');
  }

  const guidelineRef = doc(collection(firestore, GUIDELINES_COLLECTION), id);
  await setDoc(guidelineRef, { text, priority }, { merge: true });
}

/**
 * Formatuje zasady jako tekstowy prompt dla AI.
 */
export async function getGuidelinesAsPrompt(db: Firestore | null): Promise<string> {
  const guidelines = await loadGuidelines(db);

  const groupedByPriority = {
    wysoki: guidelines.filter(g => g.priority === 'wysoki'),
    sredni: guidelines.filter(g => g.priority === 'sredni'),
    niski: guidelines.filter(g => g.priority === 'niski'),
  };

  let prompt = '';

  if (groupedByPriority.wysoki.length > 0) {
    prompt += 'ZASADY WYSOKIEGO PRIORYTETU (WYMAGANE):\n';
    groupedByPriority.wysoki.forEach(g => {
      prompt += `- ${g.text}\n`;
    });
    prompt += '\n';
  }

  if (groupedByPriority.sredni.length > 0) {
    prompt += 'ZASADY ŚREDNIEGO PRIORYTETU (ZALECANE):\n';
    groupedByPriority.sredni.forEach(g => {
      prompt += `- ${g.text}\n`;
    });
    prompt += '\n';
  }

  if (groupedByPriority.niski.length > 0) {
    prompt += 'ZASADY NISKIEGO PRIORYTETU (OPCJONALNE):\n';
    groupedByPriority.niski.forEach(g => {
      prompt += `- ${g.text}\n`;
    });
    prompt += '\n';
  }

  return prompt;
}