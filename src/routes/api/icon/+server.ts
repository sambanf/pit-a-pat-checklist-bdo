import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const rawPath = url.searchParams.get('path') ?? '';

	// Strictly allow only bdolytics asset icon paths
	if (!rawPath.startsWith('/assets/') || rawPath.includes('..') || !/\.(webp|png|jpe?g)$/i.test(rawPath)) {
		return new Response('Invalid icon path', { status: 400 });
	}

	try {
		const upstream = await fetch(`https://cdn.questlog.gg/black-desert${rawPath}`, {
			headers: {
				'User-Agent': 'Pit-A-Pat-Checklist-BDO/1.0'
			}
		});

		if (!upstream.ok) {
			return new Response('Icon not found', { status: upstream.status });
		}

		const contentType = upstream.headers.get('content-type') ?? 'image/webp';
		const buffer = await upstream.arrayBuffer();

		return new Response(buffer, {
			status: 200,
			headers: {
				'Content-Type': contentType,
				'Cache-Control': 'public, max-age=604800, immutable'
			}
		});
	} catch {
		return new Response('Failed to load icon', { status: 502 });
	}
};
