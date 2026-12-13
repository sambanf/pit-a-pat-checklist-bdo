import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { BdolyticsDataset, CraftingRecipe, ItemMetadata, MaterialGroup } from '$lib/types';

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
let cachedDataset: BdolyticsDataset | null = null;
let inflightPromise: Promise<BdolyticsDataset> | null = null;

async function fetchFromBdolytics(): Promise<BdolyticsDataset> {
	const headers = {
		Accept: 'application/json',
		'User-Agent': 'Pit-A-Pat-Checklist-BDO/1.0'
	};

	const [recipesRes, groupsRes, itemsRes] = await Promise.all([
		fetch('https://bdolytics.com/api/trpc/calculator.getCraftingRecipes', { headers }),
		fetch('https://bdolytics.com/api/trpc/calculator.getMaterialGroups', { headers }),
		fetch(
			`https://bdolytics.com/api/trpc/calculator.getCraftingItemMetadata?input=${encodeURIComponent(
				JSON.stringify({ language: 'en' })
			)}`,
			{ headers }
		)
	]);

	if (!recipesRes.ok || !groupsRes.ok || !itemsRes.ok) {
		throw new Error(
			`Failed to fetch bdolytics data (statuses: ${recipesRes.status}, ${groupsRes.status}, ${itemsRes.status})`
		);
	}

	const [recipesJson, groupsJson, itemsJson] = await Promise.all([
		recipesRes.json(),
		groupsRes.json(),
		itemsRes.json()
	]);

	const dataset: BdolyticsDataset = {
		recipes: (recipesJson?.result?.data ?? []) as CraftingRecipe[],
		groups: (groupsJson?.result?.data ?? []) as MaterialGroup[],
		items: (itemsJson?.result?.data ?? {}) as Record<string, ItemMetadata>,
		fetchedAt: Date.now()
	};

	cachedDataset = dataset;
	return dataset;
}

export const GET: RequestHandler = async ({ url }) => {
	const forceRefresh = url.searchParams.get('refresh') === '1';

	if (!forceRefresh && cachedDataset && Date.now() - cachedDataset.fetchedAt < CACHE_TTL_MS) {
		return json(cachedDataset, {
			headers: {
				'Cache-Control': 'public, max-age=300'
			}
		});
	}

	try {
		if (!inflightPromise || forceRefresh) {
			inflightPromise = fetchFromBdolytics().finally(() => {
				inflightPromise = null;
			});
		}

		const data = await inflightPromise;
		return json(data, {
			headers: {
				'Cache-Control': 'public, max-age=300'
			}
		});
	} catch (err) {
		const message = err instanceof Error ? err.message : 'Unknown error fetching bdolytics API';
		return json({ error: message }, { status: 502 });
	}
};
