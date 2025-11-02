import type { Metadata } from 'next';
import './globals.css';
import { SidebarProvider, Sidebar, SidebarTrigger } from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/toaster';
import { MainNav } from '@/components/app/main-nav';
import { FirebaseClientProvider } from '@/firebase';
import { ErrorBoundary } from '@/components/app/error-boundary';

export const metadata: Metadata = {
  title: 'GrafikManager Lokalnie',
  description: 'Planowanie pracowników wspomagane przez AI',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased" suppressHydrationWarning>
        <ErrorBoundary>
          <FirebaseClientProvider>
            <SidebarProvider defaultOpen={true}>
              <div className="flex min-h-screen w-full bg-background">
                <Sidebar className="border-r w-64 bg-card" collapsible="offcanvas">
                  <MainNav />
                </Sidebar>
                <div className="flex flex-1 flex-col">
                  <header className="border-b bg-background flex items-center px-4 h-14">
                    <SidebarTrigger />
                  </header>
                  <main className="flex-1 overflow-auto p-4 sm:p-8">
                    {children}
                  </main>
                </div>
              </div>
            </SidebarProvider>
          </FirebaseClientProvider>
        </ErrorBoundary>
        <Toaster />
      </body>
    </html>
  );
}
