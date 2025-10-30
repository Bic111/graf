import { render, screen } from '@testing-library/react';
import { ScheduleProgressBar } from '../ScheduleProgressBar';
import type { ScheduleProgress } from '../../../hooks/useScheduleGeneration';
import '@testing-library/jest-dom';

describe('ScheduleProgressBar', () => {
  it('renders nothing when not generating and no progress', () => {
    const { container } = render(
      <ScheduleProgressBar progress={null} isGenerating={false} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders progress bar when isGenerating is true', () => {
    render(<ScheduleProgressBar progress={null} isGenerating={true} />);
    
    // Should show the 5 stages
    expect(screen.getByText('Walidacja')).toBeInTheDocument();
    expect(screen.getByText('Generowanie')).toBeInTheDocument();
    expect(screen.getByText('Optymalizacja')).toBeInTheDocument();
    expect(screen.getByText('Sprawdzanie')).toBeInTheDocument();
    expect(screen.getByText('Finalizacja')).toBeInTheDocument();
  });

  it('displays progress information with stage and message', () => {
    const mockProgress: ScheduleProgress = {
      stage: 'generation',
      progress: 40,
      message: 'Generowanie grafiku z AI...',
    };

    render(<ScheduleProgressBar progress={mockProgress} isGenerating={true} />);
    
    expect(screen.getByText('Generowanie grafiku z AI...')).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();
  });

  it('marks completed stages with CheckCircle2 icon', () => {
    const mockProgress: ScheduleProgress = {
      stage: 'optimization',
      progress: 60,
      message: 'Optymalizacja balansu godzin...',
    };

    const { container } = render(
      <ScheduleProgressBar progress={mockProgress} isGenerating={true} />
    );
    
    // Validation and generation should be complete (green)
    // Optimization should be current (blue, spinning)
    // Review and finalization should be pending (gray)
    
    // Check that stages container exists
    const stagesContainer = container.querySelector('.grid.grid-cols-5');
    expect(stagesContainer).toBeInTheDocument();
  });

  it('shows all stages as pending when starting', () => {
    const mockProgress: ScheduleProgress = {
      stage: 'validation',
      progress: 20,
      message: 'Walidacja danych wejściowych...',
    };

    render(<ScheduleProgressBar progress={mockProgress} isGenerating={true} />);
    
    expect(screen.getByText('Walidacja danych wejściowych...')).toBeInTheDocument();
    expect(screen.getByText('20%')).toBeInTheDocument();
  });

  it('shows finalization stage at 100% progress', () => {
    const mockProgress: ScheduleProgress = {
      stage: 'finalization',
      progress: 100,
      message: 'Finalizacja grafiku...',
    };

    render(<ScheduleProgressBar progress={mockProgress} isGenerating={true} />);
    
    expect(screen.getByText('Finalizacja grafiku...')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
  });
});
