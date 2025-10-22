import type { AIGuideline } from './types';

export const BUILTIN_GUIDELINES: AIGuideline[] = [
  {
    id: 'builtin-night-shift-rest',
    text: 'ZASADA NOCNYCH ZMIAN: Jeśli pracownik kończy zmianę między 00:00-06:00 (noc z dnia X na dzień X+1), MUSI mieć wolne w dniu X+1 i może wrócić do pracy najwcześniej w dniu X+2. Przykład: Zmiana niedziela 23:00 - poniedziałek 02:00 → wolne w poniedziałek, praca od wtorku.',
    priority: 'wysoki',
    isBuiltIn: true,
  },
  {
    id: 'builtin-shift-leader-roles',
    text: 'PROWADZĄCY ZMIANĘ: Na każdej zmianie wymagany jest Prowadzący zmianę. Tylko pracownicy z rolą Kierownik, Z-ca kierownika lub SSK mogą pełnić tę funkcję.',
    priority: 'wysoki',
    isBuiltIn: true,
  },
  {
    id: 'builtin-leave-respect',
    text: 'URLOPY I ZWOLNIENIA: Nigdy nie przypisuj pracowników do zmian w dniach, w których są na urlopie lub zwolnieniu lekarskim. Sprawdzaj dostępność przed przypisaniem.',
    priority: 'wysoki',
    isBuiltIn: true,
  },
];

const STORAGE_KEY = 'ai_guidelines_v2';

export function loadGuidelines(): AIGuideline[] {
  if (typeof window === 'undefined') return BUILTIN_GUIDELINES;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      // Initialize with builtins
      saveGuidelines(BUILTIN_GUIDELINES);
      return BUILTIN_GUIDELINES;
    }
    const parsed = JSON.parse(stored) as AIGuideline[];
    // Ensure builtins are always present
    const builtinIds = new Set(BUILTIN_GUIDELINES.map(g => g.id));
    const hasAllBuiltins = BUILTIN_GUIDELINES.every(bg => parsed.some(p => p.id === bg.id));
    if (!hasAllBuiltins) {
      // Merge builtins with user guidelines
      const userGuides = parsed.filter(p => !p.isBuiltIn);
      const merged = [...BUILTIN_GUIDELINES, ...userGuides];
      saveGuidelines(merged);
      return merged;
    }
    return parsed;
  } catch {
    return BUILTIN_GUIDELINES;
  }
}

export function saveGuidelines(guidelines: AIGuideline[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(guidelines));
}

export function addGuideline(text: string, priority: 'wysoki' | 'sredni' | 'niski'): AIGuideline {
  const guideline: AIGuideline = {
    id: `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    text,
    priority,
    isBuiltIn: false,
  };
  const current = loadGuidelines();
  saveGuidelines([...current, guideline]);
  return guideline;
}

export function deleteGuideline(id: string): void {
  const current = loadGuidelines();
  const builtin = BUILTIN_GUIDELINES.find(g => g.id === id);
  if (builtin) {
    throw new Error('Nie można usunąć wbudowanej zasady. Edytuj tekst jeśli potrzebujesz zmian.');
  }
  saveGuidelines(current.filter(g => g.id !== id));
}

export function updateGuideline(id: string, text: string, priority: 'wysoki' | 'sredni' | 'niski'): void {
  const current = loadGuidelines();
  const updated = current.map(g =>
    g.id === id ? { ...g, text, priority } : g
  );
  saveGuidelines(updated);
}

export function getGuidelinesAsPrompt(): string {
  const guidelines = loadGuidelines();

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
