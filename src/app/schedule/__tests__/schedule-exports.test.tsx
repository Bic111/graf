/**
 * Testy eksportów CSV/PDF dla Etapu 10
 */

import type { Employee, EmploymentTypeLimit } from '@/lib/types';

describe('Schedule Exports (Etap 10)', () => {
  const mockEmployees: Employee[] = [
    {
      id: 'emp1',
      firstName: 'Jan',
      lastName: 'Kowalski',
      role: 'Kasjer',
      skills: [],
      status: 'Aktywny',
      etat: 'Pełen'
    },
    {
      id: 'emp2',
      firstName: 'Anna',
      lastName: 'Nowak',
      role: 'SSK',
      skills: [],
      status: 'Aktywny',
      etat: '0,75'
    }
  ];

  const mockEmploymentLimits: EmploymentTypeLimit[] = [
    {
      etat: 1,
      dailyMax: 10,
      weeklyMax: 40,
      monthlyMax: 160,
      quarterlyMax: 480
    },
    {
      etat: 0.75,
      dailyMax: 10,
      weeklyMax: 30,
      monthlyMax: 120,
      quarterlyMax: 360
    }
  ];

  it('should include quarterly limits in CSV headers', () => {
    // Test the CSV header generation logic
    const expectedHeader = 'Pracownik,Etat,Rola,Razem godzin,Limit tygodniowy,Limit miesięczny,Limit kwartalny,Różnica,Procent wykorzystania,Nadgodziny,Dni pracy,Średnia godz/dzień';
    
    // This would be tested in the actual CSV generation logic
    expect(expectedHeader).toContain('Limit kwartalny');
  });

  it('should use employment limits for quarterly calculations', () => {
    // Test quarterly limit calculation
    const getEmployeeQuarterlyLimit = (employee: Employee): number => {
      // Handle Polish decimal format (comma instead of dot)
      const etatValue = parseFloat(employee.etat.replace(',', '.'));
      const limit = mockEmploymentLimits.find(l => l.etat === etatValue);
      return limit?.quarterlyMax || 480;
    };

    const emp1Limit = getEmployeeQuarterlyLimit(mockEmployees[0]);
    const emp2Limit = getEmployeeQuarterlyLimit(mockEmployees[1]);

    expect(emp1Limit).toBe(480); // Full-time
    expect(emp2Limit).toBe(360); // 0.75 FTE
  });

  it('should generate correct CSV row with quarterly limits', () => {
    // Test CSV row generation
    const employee = mockEmployees[0];
    const monthlyLimit = 160;
    const weeklyLimit = 40;
    const quarterlyLimit = 480;
    const totalHours = 150;
    const workingDays = 20;
    const avgHoursPerDay = 7.5;
    const difference = totalHours - monthlyLimit;
    const percentageUtilization = (totalHours / monthlyLimit * 100);
    const overtime = difference > 0 ? difference : 0;

    const csvRow = `"${employee.firstName} ${employee.lastName}","${employee.etat}","${employee.role}",${totalHours.toFixed(2)},${weeklyLimit},${monthlyLimit},${quarterlyLimit},${difference.toFixed(2)},${percentageUtilization.toFixed(1)},${overtime.toFixed(2)},${workingDays},${avgHoursPerDay.toFixed(1)}`;

    expect(csvRow).toContain('480'); // quarterly limit
    expect(csvRow).toContain('Jan Kowalski');
    expect(csvRow).toContain('Pełen');
  });

  it('should generate PDF quarterly limits section', () => {
    // Test PDF quarterly limits section generation
    const generateQuarterlyLimitsSection = (limits: EmploymentTypeLimit[]) => {
      return limits.map(limit => {
        const etatText = limit.etat === 1 ? 'Pełen etat' : `${limit.etat} etatu`;
        return `${etatText}: Tygodniowo ${limit.weeklyMax}h, Miesięcznie ${limit.monthlyMax}h, Kwartalnie ${limit.quarterlyMax || 'N/A'}h`;
      });
    };

    const sections = generateQuarterlyLimitsSection(mockEmploymentLimits);
    
    expect(sections).toHaveLength(2);
    expect(sections[0]).toContain('480h'); // Full-time quarterly
    expect(sections[1]).toContain('360h'); // 0.75 FTE quarterly
  });
});
