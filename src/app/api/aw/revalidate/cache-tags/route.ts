/**
 * POST /api/aw/revalidate
 * Custom 3rd Party Webhook endpoint accepts `tags[]`.
 */
import config from 'aw.config';
import { revalidateTag } from 'next/cache';
import { NextRequest } from 'next/server';

type RevalidateRequest = {
  tags?: string[];
};

export async function POST(request: NextRequest) {
  let body: RevalidateRequest | null = null;

  // Validate secret
  const scRevalidateSecret = request.headers.get('x-revalidate-secret');
  const isSecretValid = scRevalidateSecret && scRevalidateSecret === config.revalidation.secret;

  if (!isSecretValid) {
    const errorType = scRevalidateSecret ? 'Invalid' : 'Missing';
    console.error(`[REVALIDATE] ${errorType} x-revalidate-secret header`);

    return new Response('Unauthorized', {
      status: 401,
    });
  }

  try {
    body = (await request.clone().json()) as RevalidateRequest;
    const tags = Array.isArray(body.tags) ? body.tags : [];

    if (!tags.length) {
      return Response.json({ success: false, message: 'No tags supplied' }, { status: 400 });
    }

    for (const tag of tags) {
      console.log('[3rd party AW-REVALIDATE] Revalidating', tag);
      revalidateTag(tag, 'max');
    }
    console.log('====================================');
    console.log('3rd party Revalidate request - Incoming Payload');
    console.log('Headers:');
    console.log(JSON.stringify(Object.fromEntries(request.headers.entries()), null, 2));
    console.log('Payload:', JSON.stringify(body, null, 2));

    return Response.json({
      success: true,
      tags,
    });
  } catch (error) {
    console.error('[3rd party AW-REVALIDATE]', error);

    return Response.json({ success: false, message: 'Invalid request' }, { status: 400 });
  }
}
