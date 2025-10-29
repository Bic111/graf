import type { AIGuideline } from './types';
import { db } from '@/firebase/admin';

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
export async function initializeBuiltinGuidelines() {
  const guidelinesCollection = db.collection(GUIDELINES_COLLECTION);
  const querySnapshot = await guidelinesCollection.where('isBuiltIn', '==', true).get();
  const existingBuiltinTexts = new Set(querySnapshot.docs.map(d => d.data().text));

  const batch = db.batch();
  let hasNewGuidelines = false;

  BUILTIN_GUIDELINES.forEach(guideline => {
    if (!existingBuiltinTexts.has(guideline.text)) {
      const newDocRef = guidelinesCollection.doc();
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
export async function loadGuidelines(): Promise<AIGuideline[]> {
  await initializeBuiltinGuidelines(); // Upewnij się, że wbudowane zasady istnieją
  const guidelinesCollection = db.collection(GUIDELINES_COLLECTION);
  const querySnapshot = await guidelinesCollection.get();
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AIGuideline));
}

/**
 * Zapisuje klucz API Gemini w Firestore.
 */
export async function saveApiKey(apiKey: string) {
    const configRef = db.collection('config').doc(AI_CONFIG_DOC);
    await configRef.set({ apiKey }, { merge: true });
}

/**
 * Ładuje klucz API Gemini z Firestore.
 */
export async function loadApiKey(): Promise<string | null> {
    const configRef = db.collection('config').doc(AI_CONFIG_DOC);
    const docSnap = await configRef.get();
    if (docSnap.exists) {
        const data = docSnap.data();
        return data?.apiKey || null;
    }
    return null;
}


/**
 * Dodaje nową zasadę użytkownika do Firestore.
 */
export async function addGuideline(text: string, priority: 'wysoki' | 'sredni' | 'niski'): Promise<AIGuideline> {
  const newGuideline: Omit<AIGuideline, 'id'> = {
    text,
    priority,
    isBuiltIn: false,
  };
  const guidelinesCollection = db.collection(GUIDELINES_COLLECTION);
  const newDocRef = guidelinesCollection.doc();
  await newDocRef.set(newGuideline);
  return { id: newDocRef.id, ...newGuideline };
}

/**
 * Usuwa zasadę użytkownika z Firestore.
 */
export async function deleteGuideline(id: string): Promise<void> {
  const guidelineRef = db.collection(GUIDELINES_COLLECTION).doc(id);
  const docSnap = await guidelineRef.get();
  if (docSnap.exists && docSnap.data()?.isBuiltIn) {
    throw new Error('Nie można usunąć wbudowanej zasady.');
  }
  await guidelineRef.delete();
}

/**
 * Aktualizuje istniejącą zasadę w Firestore.
 */
export async function updateGuideline(id: string, text: string, priority: 'wysoki' | 'sredni' | 'niski'): Promise<void> {
  const guidelineRef = db.collection(GUIDELINES_COLLECTION).doc(id);
  await guidelineRef.set({ text, priority }, { merge: true });
}

/**
 * Formatuje zasady jako tekstowy prompt dla AI.
 */
export async function getGuidelinesAsPrompt(): Promise<string> {
  const guidelines = await loadGuidelines();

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
