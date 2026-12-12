import Link from 'next/link';
import { ArrowLeft, FileQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4">
      <Card className="w-full max-w-md p-6 text-center">
        <FileQuestion className="mx-auto h-9 w-9 text-[var(--text-muted)]" strokeWidth={1.5} />
        <h1 className="mt-3 text-xl font-semibold tracking-[-0.02em]">Page not found</h1>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          The page you requested does not exist or is disabled.
        </p>
        <div className="mt-5 flex justify-center">
          <Link href="/">
            <Button variant="secondary" size="md">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
              Back to PaperPilot
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
