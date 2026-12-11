import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { ToastProvider } from '@/components/ui/toast';
import { ApiKeyProvider } from '@/components/providers/api-key-provider';
import { AuthProvider } from '@/components/providers/auth-provider';

export const metadata: Metadata = {
  title: {
    default: 'PaperPulse — One Workspace. Multiple AI Agents.',
    template: '%s | PaperPulse',
  },
  description:
    'Research, analyze, create, and automate with intelligent AI agents — all from one powerful conversation workspace.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] antialiased">
        <ThemeProvider>
          <AuthProvider>
            <ApiKeyProvider>
              <ToastProvider>{children}</ToastProvider>
            </ApiKeyProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
