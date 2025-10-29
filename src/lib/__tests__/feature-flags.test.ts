/**
 * @fileOverview Tests for feature flags utility
 */

import { isFeatureEnabled } from '../feature-flags';

describe('Feature Flags', () => {
  beforeEach(() => {
    // Reset environment
    delete process.env.NEXT_PUBLIC_USE_MULTI_STAGE;
  });

  describe('isFeatureEnabled', () => {
    it('should return false when env var is not set', () => {
      expect(isFeatureEnabled('useMultiStageFlow')).toBe(false);
    });

    it('should return false when env var is "false"', () => {
      process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'false';
      expect(isFeatureEnabled('useMultiStageFlow')).toBe(false);
    });

    it('should return true when env var is "true"', () => {
      process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'true';
      expect(isFeatureEnabled('useMultiStageFlow')).toBe(true);
    });

    it('should return false for any other value', () => {
      process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'yes';
      expect(isFeatureEnabled('useMultiStageFlow')).toBe(false);

      process.env.NEXT_PUBLIC_USE_MULTI_STAGE = '1';
      expect(isFeatureEnabled('useMultiStageFlow')).toBe(false);

      process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'TRUE';
      expect(isFeatureEnabled('useMultiStageFlow')).toBe(false);
    });

    it('should handle existing feature flags', () => {
      // Test existing flags that are already in the codebase
      const result = isFeatureEnabled('enableAIGeneration');
      expect(typeof result).toBe('boolean');
    });
  });
});
