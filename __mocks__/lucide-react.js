// Mock for lucide-react icons
const React = require('react');

const mockIcon = (displayName) => {
  const Icon = (props) => React.createElement('svg', { ...props, 'data-icon': displayName });
  Icon.displayName = displayName;
  return Icon;
};

module.exports = {
  CheckCircle2: mockIcon('CheckCircle2'),
  Loader2: mockIcon('Loader2'),
  Circle: mockIcon('Circle'),
  Download: mockIcon('Download'),
  Bot: mockIcon('Bot'),
  FileText: mockIcon('FileText'),
  TrendingUp: mockIcon('TrendingUp'),
  AlertTriangle: mockIcon('AlertTriangle'),
  Sparkles: mockIcon('Sparkles'),
  ChevronLeft: mockIcon('ChevronLeft'),
  ChevronRight: mockIcon('ChevronRight'),
  Save: mockIcon('Save'),
};
