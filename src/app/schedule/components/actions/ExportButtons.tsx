'use client';

import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isFeatureEnabled } from "@/lib/feature-flags";

interface ExportButtonsProps {
  onExportPDF?: () => void | Promise<void>;
  onExportCSV?: () => void | Promise<void>;
  isExporting?: boolean;
  disabled?: boolean;
}

/**
 * ExportButtons Component
 * 
 * Provides PDF and CSV export buttons with feature flag gates.
 * Displays loading state during export operations.
 * 
 * @example
 * ```tsx
 * <ExportButtons
 *   onExportPDF={handleExportPDF}
 *   onExportCSV={handleExportCSV}
 *   isExporting={isExporting}
 *   disabled={!schedule}
 * />
 * ```
 */
export function ExportButtons({
  onExportPDF,
  onExportCSV,
  isExporting = false,
  disabled = false,
}: ExportButtonsProps) {
  const enablePDFExport = isFeatureEnabled('enablePDFExport');
  const enableCSVExport = isFeatureEnabled('enableCSVExport');

  // Don't render if both features are disabled
  if (!enablePDFExport && !enableCSVExport) {
    return null;
  }

  return (
    <div className="flex gap-1">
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
