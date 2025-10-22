import { logger } from '@/lib/logger'
import { Firestore, collection, doc, getDocs, writeBatch } from 'firebase/firestore';
import type { Employee, ScheduleParameters } from '@/lib/types';

const mockEmployees: Omit<Employee, 'id'>[] = [
  // Kierownik
  { firstName: 'Beste', lastName: 'Gibas', role: 'Kierownik', skills: ['Nadzór', 'POS', 'Zarządzanie'], status: 'Aktywny', etat: 'Pełen' },
  // Zastępca Kierownika
  { firstName: 'Agnieszka', lastName: 'Merszałek', role: 'Z-ca kierownika', skills: ['Nadzór', 'POS', 'Zastępstwo'], status: 'Aktywny', etat: 'Pełen' },
  // Starszy Sprzedawca-Kasjer (osoby prowadzące zmianę)
  { firstName: 'Małgorzata', lastName: 'Korus', role: 'SSK', skills: ['POS', 'Obsługa klienta', 'Nadzór'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Anna', lastName: 'Przybysz', role: 'SSK', skills: ['POS', 'Obsługa klienta', 'Nadzór'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Martyna', lastName: 'Ziemińska', role: 'SSK', skills: ['POS', 'Obsługa klienta', 'Nadzór'], status: 'Aktywny', etat: 'Pełen' },
  // Sprzedawca-Kasjer
  { firstName: 'Klaudia', lastName: 'Borecka', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
  { firstName: 'Angelika', lastName: 'Chabowska', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
  { firstName: 'Anna', lastName: 'Frąckowska', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Paulina', lastName: 'Jakusz-Gostomska', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Agnieszka', lastName: 'Karczewska', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Karolina', lastName: 'Koseda', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
  { firstName: 'Sylwia', lastName: 'Panek', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
  { firstName: 'Bożena', lastName: 'Stosik', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
  { firstName: 'Magdalena', lastName: 'Talaska', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
  { firstName: 'Dorota', lastName: 'Zawadzka', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
];

const mockScheduleParameters: Omit<ScheduleParameters, 'id'> = {
  monday: {
    morning: { start: '08:00', end: '14:00', count: 2 },
    middle: { start: '14:00', end: '20:00', count: 2 },
    afternoon: { start: '20:00', end: '02:00', count: 1 },
  },
  tuesday: {
    morning: { start: '08:00', end: '14:00', count: 2 },
    middle: { start: '14:00', end: '20:00', count: 2 },
    afternoon: { start: '20:00', end: '02:00', count: 1 },
  },
  wednesday: {
    morning: { start: '08:00', end: '14:00', count: 2 },
    middle: { start: '14:00', end: '20:00', count: 2 },
    afternoon: { start: '20:00', end: '02:00', count: 1 },
  },
  thursday: {
    morning: { start: '08:00', end: '14:00', count: 2 },
    middle: { start: '14:00', end: '20:00', count: 2 },
    afternoon: { start: '20:00', end: '02:00', count: 1 },
  },
  friday: {
    morning: { start: '08:00', end: '14:00', count: 3 },
    middle: { start: '14:00', end: '20:00', count: 3 },
    afternoon: { start: '20:00', end: '02:00', count: 2 },
  },
  saturday: {
    morning: { start: '09:00', end: '15:00', count: 3 },
    middle: { start: '15:00', end: '21:00', count: 3 },
    afternoon: { start: '21:00', end: '03:00', count: 2 },
  },
  sunday: {
    morning: { start: '10:00', end: '16:00', count: 1 },
    middle: { start: '16:00', end: '22:00', count: 1 },
    afternoon: { start: '22:00', end: '00:00', count: 0 },
  },
};

export const seedInitialData = async (db: Firestore) => {
  try {
    // Disabled - seed data manually via script instead
    // This prevents duplicate entries when page reloads
    logger.debug('Seed initialization skipped (use add-employees-to-db.js script instead)')
  } catch (error) {
      console.error("Error seeding data:", error);
  }
};


