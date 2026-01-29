import { NextResponse } from 'next/server';
import { generateSPMetadata } from '@/lib/auth/saml';

export async function GET() {
  try {
    const metadata = await generateSPMetadata();

    return new Response(metadata, {
      headers: {
        'Content-Type': 'application/xml',
        'Content-Disposition': 'inline; filename="sp-metadata.xml"',
      },
    });
  } catch (error) {
    console.error('Metadata generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate metadata' },
      { status: 500 }
    );
  }
}
