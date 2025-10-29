/**
 * @fileOverview Tests for feature flags utility
 */

import { isFeatureEnabled } from '../feature-flags';

describe('Feature Flags', () => {
  beforeEach(() => {
    // Reset localStorage before each test
    if (typeof window !== 'undefined') {
      localStorage.removeItem('feature_flags');
    }
  });

  describe('isFeatureEnabled', () => {
    it('should return default value when no flags are set', () => {
      // useMultiStageFlow has default value of false
      expect(isFeatureEnabled('useMultiStageFlow')).toBe(false);
      // enableAIGeneration has default value of true
      expect(isFeatureEnabled('enableAIGeneration')).toBe(true);
    });

    it('should return true when flag is enabled in localStorage', () => {
      // Mock localStorage for this test
      const mockLocalStorage = {
        getItem: jest.fn().mockReturnValue('{"useMultiStageFlow": true}'),
        setItem: jest.fn(),
        removeItem: jest.fn()
      };
      Object.defineProperty(window, 'localStorage', {
        value: mockLocalStorage,
        writable: true
      });

      expect(isFeatureEnabled('useMultiStageFlow')).toBe(true);
    });

    it('should return false when flag is disabled in localStorage', () => {
      // Mock localStorage for this test
      const mockLocalStorage = {
        getItem: jest.fn().mockReturnValue('{"useMultiStageFlow": false}'),
        setItem: jest.fn(),
        removeItem: jest.fn()
      };
      Object.defineProperty(window, 'localStorage', {
        value: mockLocalStorage,
        writable: true
      });

      expect(isFeatureEnabled('useMultiStageFlow')).toBe(false);
    });

    it('should handle malformed localStorage data gracefully', () => {
      // Mock localStorage with invalid JSON
      const mockLocalStorage = {
        getItem: jest.fn().mockReturnValue('invalid json'),
        setItem: jest.fn(),
        removeItem: jest.fn()
      };
      Object.defineProperty(window, 'localStorage', {
        value: mockLocalStorage,
        writable: true
      });

      // Should fall back to default values
      expect(isFeatureEnabled('useMultiStageFlow')).toBe(false);
      expect(isFeatureEnabled('enableAIGeneration')).toBe(true);
    });

    it('should handle existing feature flags', () => {
      // Test existing flags that are already in the codebase
      const result = isFeatureEnabled('enableAIGeneration');
      expect(typeof result).toBe('boolean');
    });
  });
});
