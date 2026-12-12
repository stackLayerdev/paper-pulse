import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { handleApiError } from '@/lib/api/http';
import { getAdminDb, NotFoundError } from '@/lib/firebase/admin';
import { renderMarkdownToStandaloneHtml } from '@/lib/reports/html';
import { renderMarkdownToPdfBuffer } from '@/lib/reports/pdf';
import type { ArtifactRecord } from '@/types/domain';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser(request);
    const { id } = await context.params;
    const format = request.nextUrl.searchParams.get('format') || 'md';

    const snap = await getAdminDb().doc(`users/${user.uid}/artifacts/${id}`).get();
    if (!snap.exists) {
      throw new NotFoundError(`Artifact "${id}" not found.`);
    }
    const artifact = { id: snap.id, ...(snap.data() as Omit<ArtifactRecord, 'id'>) };
    const safeName = (artifact.title || 'paperpilot-report').replace(/[^a-z0-9-_]+/gi, '-');

    if (format === 'html') {
      const html = artifact.html || renderMarkdownToStandaloneHtml(artifact.title, artifact.markdown);
      return new NextResponse(html, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': `attachment; filename="${safeName}.html"`,
        },
      });
    }

    if (format === 'pdf') {
      const pdf = renderMarkdownToPdfBuffer(artifact.title, artifact.markdown);
      return new NextResponse(new Uint8Array(pdf), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${safeName}.pdf"`,
        },
      });
    }

    return new NextResponse(artifact.markdown, {
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeName}.md"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
