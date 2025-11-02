'use client';

import React, { ReactNode } from 'react';
import { logger } from '@/lib/logger';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: { componentStack: string }) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: { componentStack: string } | null;
}

/**
 * Error Boundary komponent - łapie błędy w React komponentach
 *
 * WAŻNE: To jest Client Component i nie może być używany w Server Components
 * Umieść go na poziomie komponentów klienta, aby chronić UI
 *
 * Użycie:
 * ```tsx
 * <ErrorBoundary onError={(err, info) => console.error(err, info)}>
 *   <YourComponent />
 * </ErrorBoundary>
 * ```
 */
export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: { componentStack: string }) {
    // Log błędu
    logger.error(
      '[ErrorBoundary] Nieobsługiwany błąd w komponencie',
      error,
      errorInfo.componentStack
    );

    // Zaktualizuj state
    this.setState({
      error,
      errorInfo,
    });

    // Callback do parent (np. dla Sentry integration)
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render() {
    if (this.state.hasError) {
      // Niestandardowy fallback
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Domyślny error UI
      return (
        <div className="flex items-center justify-center min-h-screen bg-background p-4">
          <Card className="w-full max-w-md border-destructive">
            <CardHeader className="bg-destructive/5">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-destructive" />
                <CardTitle className="text-destructive">Coś poszło nie tak</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <Alert variant="destructive">
                <AlertDescription>
                  {this.state.error?.message || 'Nieznany błąd'}
                </AlertDescription>
              </Alert>

              {process.env.NODE_ENV === 'development' && this.state.errorInfo && (
                <details className="bg-muted p-3 rounded text-xs font-mono text-muted-foreground overflow-auto max-h-64">
                  <summary className="cursor-pointer font-semibold text-foreground mb-2">
                    Szczegóły błędu (Dev mode)
                  </summary>
                  <pre className="whitespace-pre-wrap">
                    {this.state.errorInfo.componentStack}
                  </pre>
                </details>
              )}

              <p className="text-sm text-muted-foreground">
                Spróbuj przeładować stronę lub wróć do strony głównej.
              </p>

              <div className="flex gap-2">
                <Button
                  onClick={this.handleReset}
                  className="flex-1"
                  variant="default"
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Spróbuj ponownie
                </Button>
                <Button
                  onClick={() => (window.location.href = '/')}
                  variant="outline"
                  className="flex-1"
                >
                  Do strony głównej
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
