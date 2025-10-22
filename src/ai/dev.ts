import { config } from 'dotenv';
config();

// First, import the central Genkit configuration
import '@/ai/genkit';

// Then, load the flows
import '@/ai/flows/ai-schedule-generation.ts';
import '@/ai/flows/ai-optimization-suggestions.ts';
import '@/ai/flows/scheduleRAG.ts';