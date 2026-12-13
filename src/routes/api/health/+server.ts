import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	return json({
		status: 'ok',
		app: 'pit-a-pat-checklist-bdo',
		timestamp: new Date().toISOString()
	});
};
