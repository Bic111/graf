import { config } from 'dotenv';
import path from 'path';

// Załaduj .env.local (priorytet) i .env (fallback)
config({ path: path.resolve(process.cwd(), '.env.local') });
config({ path: path.resolve(process.cwd(), '.env') });

// First, import the central Genkit configuration
import '@/ai/genkit';

// Then, load the flows
import '@/ai/flows/ai-schedule-generation.ts';
import '@/ai/flows/ai-optimization-suggestions.ts';
import '@/ai/flows/scheduleRAG.ts';