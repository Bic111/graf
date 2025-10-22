import type { Employee, Schedule, ScheduleParameters, Shift, ScheduleTemplate, LeaveRequest } from './types';

// This file contains mock data for demonstration purposes.
// In a real application, this data would be fetched from a database.

export const mockEmployees: Employee[] = [
  { id: '1', firstName: 'Alicja', lastName: 'Johnson', role: 'Kierownik', skills: ['Nadzór', 'POS'], status: 'Aktywny', etat: 'Pełen' },
  { id: '2', firstName: 'Bartosz', lastName: 'Williams', role: 'Kasjer', skills: ['POS', 'Obsługa klienta'], status: 'Aktywny', etat: 'Pełen' },
  { id: '3', firstName: 'Cezary', lastName: 'Brown', role: 'Kasjer', skills: ['Obsługa klienta'], status: 'Aktywny', etat: '0,75' },
];

export const mockScheduleParameters: ScheduleParameters = {
  id: 'default',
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


const createInitialSchedule = (): Schedule => {
    const schedule: Schedule = {};
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const shiftNames: { [key: string]: 'Poranna' | 'Popołudniowa' | 'Wieczorna' } = {
        morning: 'Poranna',
        afternoon: 'Popołudniowa',
        evening: 'Wieczorna'
    };
    days.forEach(day => {
        schedule[day] = {
            morning: { name: 'morning', assignedEmployeeIds: [] },
            middle: { name: 'middle', assignedEmployeeIds: [] },
            afternoon: { name: 'afternoon', assignedEmployeeIds: [] },
        };
    });
    return schedule;
}

export const initialSchedule: Schedule = createInitialSchedule();

export const mockTemplates: ScheduleTemplate[] = []
