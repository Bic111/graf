import { describe, it, expect, jest, beforeEach } from '@jest/globals';
// DEPRECATED: Testing legacy workflow chain
import { runScheduleWorkflowChain } from '../_DEPRECATED_schedule-workflow-chain';
import { validateSchedule } from '../../validation/validator';
import { autoFixSchedule } from '../../validation/auto-fix';
import { generateSchedule } from '../../../ai/flows/ai-schedule-generation';
import { convertAIOutputV2ToSchedule } from '../../ai-input-builder';
import type { Schedule, Shift } from '../../types';
import type { ValidationRule } from '../../validation/types';

// Mock dependencies
jest.mock('../../validation/validator');
jest.mock('../../validation/auto-fix');
jest.mock('../../../ai/flows/ai-schedule-generation');
jest.mock('../../ai-input-builder');

const mockValidateSchedule = validateSchedule as jest.MockedFunction<typeof validateSchedule>;
const mockAutoFixSchedule = autoFixSchedule as jest.MockedFunction<typeof autoFixSchedule>;
const mockGenerateSchedule = generateSchedule as jest.MockedFunction<typeof generateSchedule>;
const mockConvertAIOutputV2ToSchedule = convertAIOutputV2ToSchedule as jest.MockedFunction<typeof convertAIOutputV2ToSchedule>;

const mockShift: Shift = {
  name: 'morning',
  assignedEmployeeIds: ['emp1']
};

const mockSchedule: Schedule = {
  "1": {
    "morning": mockShift,
  }
};

const fixedShift: Shift = {
  name: 'morning',
  assignedEmployeeIds: ['emp2']
};

const fixedSchedule: Schedule = {
  "1": {
    "morning": fixedShift,
  }
};

describe('Schedule Workflow Chain', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return valid schedule without auto-fix if validation passes on first try', async () => {
    const aiInput = { month: '1', year: '2025', aiInputV2: '{}' };
    const validationConfig = { restBetweenShifts: 11, weeklyRestPeriod: 35, enableOvertimeWarnings: false, enableSundayWorkChecks: false };
    
    mockGenerateSchedule.mockResolvedValueOnce({ schedule: JSON.stringify(mockSchedule), optimizationSuggestions: 'Test suggestions' });
    mockConvertAIOutputV2ToSchedule.mockReturnValueOnce(mockSchedule);
    mockValidateSchedule.mockReturnValueOnce({ isValid: true, criticalErrors: [], warnings: [], compliantCount: 1, totalChecks: 1 });

    const result = await runScheduleWorkflowChain(aiInput, validationConfig, {}, [], 1, 2025, [], 3, false);
    
    expect(result.schedule).toBeDefined();
    expect(result.autoFixApplied).toBe(false);
    expect(mockValidateSchedule).toHaveBeenCalledTimes(1);
    expect(mockAutoFixSchedule).not.toHaveBeenCalled();
  });

  it('should attempt auto-fix and return fixed schedule if successful', async () => {
    const aiInput = { month: '1', year: '2025', aiInputV2: '{}' };
    const validationConfig = { restBetweenShifts: 11, weeklyRestPeriod: 35, enableOvertimeWarnings: false, enableSundayWorkChecks: false };
    
    const criticalError: ValidationRule = {
      id: 'e1',
      type: 'rest_period',
      severity: 'critical',
      employeeId: 'emp1',
      date: new Date(),
      description: 'Błąd odpoczynku'
    };
    
    mockGenerateSchedule.mockResolvedValue({ schedule: JSON.stringify(mockSchedule), optimizationSuggestions: 'Test suggestions' });
    mockConvertAIOutputV2ToSchedule.mockReturnValueOnce(mockSchedule);
    mockValidateSchedule
      .mockReturnValueOnce({ isValid: false, criticalErrors: [criticalError], warnings: [], compliantCount: 0, totalChecks: 1 })
      .mockReturnValueOnce({ isValid: true, criticalErrors: [], warnings: [], compliantCount: 1, totalChecks: 1 });

    mockAutoFixSchedule.mockReturnValueOnce({ schedule: fixedSchedule, fixedCount: 1, unfixableErrors: [] });

    const result = await runScheduleWorkflowChain(aiInput, validationConfig, {}, [], 1, 2025, [], 3, false);
    
    expect(result.schedule).toBeDefined();
    expect(result.autoFixApplied).toBe(true);
    expect(mockValidateSchedule).toHaveBeenCalledTimes(2);
    expect(mockAutoFixSchedule).toHaveBeenCalledTimes(1);
  });

  it('should stop after max retries even if validation still fails', async () => {
    const aiInput = { month: '1', year: '2025', aiInputV2: '{}' };
    const validationConfig = { restBetweenShifts: 11, weeklyRestPeriod: 35, enableOvertimeWarnings: false, enableSundayWorkChecks: false };
    
    const criticalError: ValidationRule = {
      id: 'e1',
      type: 'rest_period',
      severity: 'critical',
      employeeId: 'emp1',
      date: new Date(),
      description: 'Błąd odpoczynku'
    };
    
    mockGenerateSchedule.mockResolvedValue({ schedule: JSON.stringify(mockSchedule), optimizationSuggestions: 'Test suggestions' });
    mockConvertAIOutputV2ToSchedule.mockReturnValue(mockSchedule);
    mockValidateSchedule.mockReturnValue({ isValid: false, criticalErrors: [criticalError], warnings: [], compliantCount: 0, totalChecks: 1 });
    mockAutoFixSchedule.mockReturnValue({ schedule: mockSchedule, fixedCount: 1, unfixableErrors: [] });

    const result = await runScheduleWorkflowChain(aiInput, validationConfig, {}, [], 1, 2025, [], 3, false);
    
    expect(mockValidateSchedule).toHaveBeenCalledTimes(3);
    expect(mockAutoFixSchedule).toHaveBeenCalledTimes(3);
    expect(result.stats.iterationCount).toBe(3);
  });

  it('should stop if auto-fix returns null or unchanged schedule', async () => {
    const aiInput = { month: '1', year: '2025', aiInputV2: '{}' };
    const validationConfig = { restBetweenShifts: 11, weeklyRestPeriod: 35, enableOvertimeWarnings: false, enableSundayWorkChecks: false };
    
    const criticalError: ValidationRule = {
      id: 'e1',
      type: 'rest_period',
      severity: 'critical',
      employeeId: 'emp1',
      date: new Date(),
      description: 'Błąd odpoczynku'
    };
    
    mockGenerateSchedule.mockResolvedValue({ schedule: JSON.stringify(mockSchedule), optimizationSuggestions: 'Test suggestions' });
    mockConvertAIOutputV2ToSchedule.mockReturnValueOnce(mockSchedule);
    mockValidateSchedule.mockReturnValue({ isValid: false, criticalErrors: [criticalError], warnings: [], compliantCount: 0, totalChecks: 1 });
    mockAutoFixSchedule.mockReturnValueOnce({ schedule: mockSchedule, fixedCount: 0, unfixableErrors: [] });

    const result = await runScheduleWorkflowChain(aiInput, validationConfig, {}, [], 1, 2025, [], 3, false);
      
    expect(mockValidateSchedule).toHaveBeenCalledTimes(1);
    expect(mockAutoFixSchedule).toHaveBeenCalledTimes(1);
    expect(result.schedule).toBeDefined();
    expect(result.autoFixApplied).toBe(false);
  });

  it('should track and return fix details', async () => {
    const aiInput = { month: '1', year: '2025', aiInputV2: '{}' };
    const validationConfig = { restBetweenShifts: 11, weeklyRestPeriod: 35, enableOvertimeWarnings: false, enableSundayWorkChecks: false };
    
    const criticalError: ValidationRule = {
      id: 'e1',
      type: 'rest_period',
      severity: 'critical',
      employeeId: 'emp1',
      date: new Date(),
      description: 'Błąd odpoczynku'
    };
    
    mockGenerateSchedule.mockResolvedValue({ schedule: JSON.stringify(mockSchedule), optimizationSuggestions: 'Test suggestions' });
    mockConvertAIOutputV2ToSchedule.mockReturnValueOnce(mockSchedule);
    mockValidateSchedule
      .mockReturnValueOnce({ isValid: false, criticalErrors: [criticalError], warnings: [], compliantCount: 0, totalChecks: 1 })
      .mockReturnValueOnce({ isValid: true, criticalErrors: [], warnings: [], compliantCount: 1, totalChecks: 1 });
    mockAutoFixSchedule.mockReturnValueOnce({ 
      schedule: fixedSchedule, 
      fixedCount: 1, 
      unfixableErrors: [], 
      fixes: [{ type: 'rest_period', description: 'Naprawiono konflikt odpoczynku', before: JSON.stringify(mockSchedule, null, 2), after: JSON.stringify(fixedSchedule, null, 2) }] 
    });

    const result = await runScheduleWorkflowChain(aiInput, validationConfig, {}, [], 1, 2025, [], 3, false);
    
    expect(result.autoFixApplied).toBe(true);
    expect(result.fixes).toHaveLength(1);
    expect(result.fixes![0].type).toBe('rest_period');
  });
});
