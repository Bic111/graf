'use client';

import { Download, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isFeatureEnabled } from "@/lib/feature-flags";

interface ExportButtonsProps {
  onExportPDF?: () => void | Promise<void>;
  onExportCSV?: () => void | Promise<void>;
  onClear?: () => void | Promise<void>;
  isExporting?: boolean;
  disabled?: boolean;
  isClearing?: boolean;
}

/**
 * ExportButtons Component
 * 
 * Provides Clear, PDF and CSV export buttons with feature flag gates.
 * Displays loading state during export operations.
 * 
 * @example
 * ```tsx
 * <ExportButtons
 *   onClear={handleClearSchedule}
 *   onExportPDF={handleExportPDF}
 *   onExportCSV={handleExportCSV}
 *   isExporting={isExporting}
 *   isClearing={isClearing}
 *   disabled={!schedule}
 * />
 * ```
 */
export function ExportButtons({
  onExportPDF,
  onExportCSV,
  onClear,
  isExporting = false,
  isClearing = false,
  disabled = false,
}: ExportButtonsProps) {
  const enablePDFExport = isFeatureEnabled('enablePDFExport');
  const enableCSVExport = isFeatureEnabled('enableCSVExport');

  return (
    <div className="flex gap-1">
      {onClear && (
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || isClearing || isExporting}
          onClick={onClear}
          aria-label="Wyczyść grafik"
        >
          {isClearing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Czyszczenie...
            </>
          ) : (
            <>
              <Trash2 className="mr-2 h-4 w-4" />
              Wyczyść
            </>
          )}
        </Button>
      )}
      {enablePDFExport && onExportPDF && (
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || isExporting}
          onClick={onExportPDF}
          aria-label="Eksportuj do PDF"
        >
          {isExporting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Eksportowanie...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" />
              PDF
            </>
          )}
        </Button>
      )}
      {enableCSVExport && onExportCSV && (
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || isExporting}
          onClick={onExportCSV}
          aria-label="Eksportuj do CSV"
        >
          {isExporting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Eksportowanie...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" />
              CSV
            </>
          )}
        </Button>
      )}
    </div>
  );
}
