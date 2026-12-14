import type {
	AggregatedCraftStep,
	AggregatedRawMaterial,
	BdolyticsDataset,
	CraftingRecipe,
	ItemMetadata,
	MaterialGroup,
	RecipeTreeNode
} from './types';

export interface DatasetIndex {
	recipesByKey: Map<string, CraftingRecipe>;
	recipesByProduct: Map<number, CraftingRecipe[]>;
	groupsById: Map<number, MaterialGroup>;
	items: Record<string, ItemMetadata>;
}

export function buildDatasetIndex(dataset: BdolyticsDataset): DatasetIndex {
	const recipesByKey = new Map<string, CraftingRecipe>();
	const recipesByProduct = new Map<number, CraftingRecipe[]>();
	const groupsById = new Map<number, MaterialGroup>();

	for (const recipe of dataset.recipes) {
		recipesByKey.set(recipe.recipeKey, recipe);
		const list = recipesByProduct.get(recipe.productItemId);
		if (list) {
			list.push(recipe);
		} else {
			recipesByProduct.set(recipe.productItemId, [recipe]);
		}
	}

	for (const group of dataset.groups) {
		groupsById.set(group.groupId, group);
	}

	return {
		recipesByKey,
		recipesByProduct,
		groupsById,
		items: dataset.items
	};
}

export function getItemMeta(items: Record<string, ItemMetadata>, itemId: number): ItemMetadata {
	return (
		items[String(itemId)] ?? {
			id: itemId,
			name: `Item #${itemId}`,
			icon: '',
			grade: 0
		}
	);
}

function pickSubRecipe(productItemId: number, index: DatasetIndex): CraftingRecipe | undefined {
	const candidates = index.recipesByProduct.get(productItemId);
	if (!candidates || candidates.length === 0) return undefined;
	if (candidates.length === 1) return candidates[0];

	// Prefer standard alchemy/cooking/processing recipes with simpler ingredient lists
	const nonMass = candidates.find(
		(r) =>
			!(r.processingType ?? '').includes('imperial') &&
			!(r.processingType ?? '').includes('mass')
	);
	return nonMass ?? candidates[0];
}

function getEffectiveProc(recipe: CraftingRecipe, useAvgProc: boolean): number {
	const min = Math.max(1, recipe.minProc || 1);
	const max = Math.max(min, recipe.maxProc || min);
	return useAvgProc ? (min + max) / 2 : min;
}

export interface TreeBuildOptions {
	craftBatches: number;
	buyOverrides: Set<string>;
	groupSelections: Record<string, number>;
	useAvgProc?: boolean;
}

export function buildRecipeTree(
	recipeKey: string,
	index: DatasetIndex,
	options: TreeBuildOptions
): RecipeTreeNode | null {
	const rootRecipe = index.recipesByKey.get(recipeKey);
	if (!rootRecipe) return null;

	const useAvgProc = options.useAvgProc ?? true;
	const batches = Math.max(1, options.craftBatches || 1);
	const rootProc = getEffectiveProc(rootRecipe, useAvgProc);
	const rootMeta = getItemMeta(index.items, rootRecipe.productItemId);

	function buildChildren(
		recipe: CraftingRecipe,
		parentPath: string,
		parentCraftRuns: number,
		depth: number,
		visitedItemIds: Set<number>
	): RecipeTreeNode[] {
		const nodes: RecipeTreeNode[] = [];

		recipe.ingredients.forEach((ing, idx) => {
			if (ing.type === 'item') {
				const itemId = ing.itemId;
				const meta = getItemMeta(index.items, itemId);
				const nodePath = `${parentPath}/${idx}:${itemId}`;
				const scaledQty = ing.quantity * parentCraftRuns;

				const subRecipe = visitedItemIds.has(itemId) ? undefined : pickSubRecipe(itemId, index);
				const isCraftable = Boolean(subRecipe);
				const isBoughtInstead = isCraftable && options.buyOverrides.has(nodePath);

				let craftRuns = 0;
				let children: RecipeTreeNode[] = [];

				if (subRecipe && !isBoughtInstead) {
					const subProc = getEffectiveProc(subRecipe, useAvgProc);
					craftRuns = scaledQty / subProc;
					const nextVisited = new Set(visitedItemIds);
					nextVisited.add(itemId);
					children = buildChildren(subRecipe, nodePath, craftRuns, depth + 1, nextVisited);
				}

				nodes.push({
					nodePath,
					itemId,
					name: meta.name,
					icon: meta.icon,
					grade: meta.grade,
					baseQuantity: ing.quantity,
					parentCraftRuns,
					scaledQuantity: scaledQty,
					craftRuns,
					depth,
					isCraftable,
					isBoughtInstead,
					recipeKey: subRecipe?.recipeKey,
					lifeskillType: subRecipe?.lifeskillType,
					processingType: subRecipe?.processingType,
					children
				});
			} else {
				// Group ingredient
				const group = index.groupsById.get(ing.groupId);
				const groupItems = group?.items ?? [];
				const groupOptions = groupItems.map((gi) => {
					const m = getItemMeta(index.items, gi.itemId);
					return {
						itemId: gi.itemId,
						name: m.name,
						value: Math.max(1, gi.value || 1),
						grade: m.grade
					};
				});

				const nodePath = `${parentPath}/${idx}:g${ing.groupId}`;
				const preferredId =
					options.groupSelections[nodePath] ?? options.groupSelections[`g:${ing.groupId}`];
				const chosen =
					groupOptions.find((o) => o.itemId === preferredId) ??
					groupOptions[0] ?? {
						itemId: ing.groupId,
						name: `Material Group #${ing.groupId}`,
						value: 1,
						grade: 0
					};

				const meta = getItemMeta(index.items, chosen.itemId);
				const effectiveBaseQty = ing.quantity / chosen.value;
				const scaledQty = effectiveBaseQty * parentCraftRuns;

				const subRecipe = visitedItemIds.has(chosen.itemId)
					? undefined
					: pickSubRecipe(chosen.itemId, index);
				const isCraftable = Boolean(subRecipe);
				const isBoughtInstead = isCraftable && options.buyOverrides.has(nodePath);

				let craftRuns = 0;
				let children: RecipeTreeNode[] = [];

				if (subRecipe && !isBoughtInstead) {
					const subProc = getEffectiveProc(subRecipe, useAvgProc);
					craftRuns = scaledQty / subProc;
					const nextVisited = new Set(visitedItemIds);
					nextVisited.add(chosen.itemId);
					children = buildChildren(subRecipe, nodePath, craftRuns, depth + 1, nextVisited);
				}

				nodes.push({
					nodePath,
					itemId: chosen.itemId,
					name: meta.name,
					icon: meta.icon,
					grade: meta.grade,
					baseQuantity: effectiveBaseQty,
					parentCraftRuns,
					scaledQuantity: scaledQty,
					craftRuns,
					depth,
					isCraftable,
					isBoughtInstead,
					recipeKey: subRecipe?.recipeKey,
					lifeskillType: subRecipe?.lifeskillType,
					processingType: subRecipe?.processingType,
					groupId: ing.groupId,
					groupOptions,
					selectedGroupItemId: chosen.itemId,
					children
				});
			}
		});

		return nodes;
	}

	const visited = new Set<number>([rootRecipe.productItemId]);
	const rootPath = `root:${rootRecipe.recipeKey}`;

	return {
		nodePath: rootPath,
		itemId: rootRecipe.productItemId,
		name: rootMeta.name,
		icon: rootMeta.icon,
		grade: rootMeta.grade,
		baseQuantity: rootProc,
		parentCraftRuns: batches,
		scaledQuantity: rootProc * batches,
		craftRuns: batches,
		depth: 0,
		isCraftable: true,
		isBoughtInstead: false,
		recipeKey: rootRecipe.recipeKey,
		lifeskillType: rootRecipe.lifeskillType,
		processingType: rootRecipe.processingType,
		children: buildChildren(rootRecipe, rootPath, batches, 1, visited)
	};
}

export function aggregateRawMaterials(
	root: RecipeTreeNode,
	items: Record<string, ItemMetadata>
): AggregatedRawMaterial[] {
	const totals = new Map<number, number>();

	function walk(node: RecipeTreeNode) {
		if (!node.isCraftable || node.isBoughtInstead || node.children.length === 0) {
			totals.set(node.itemId, (totals.get(node.itemId) ?? 0) + node.scaledQuantity);
			return;
		}
		for (const child of node.children) {
			walk(child);
		}
	}

	for (const child of root.children) {
		walk(child);
	}

	const list: AggregatedRawMaterial[] = [];
	for (const [itemId, totalQuantity] of totals.entries()) {
		const meta = getItemMeta(items, itemId);
		list.push({
			itemId,
			name: meta.name,
			icon: meta.icon,
			grade: meta.grade,
			totalQuantity,
			buyPrice: meta.buyPrice,
			vendorPrice: meta.vendorPrice
		});
	}

	list.sort((a, b) => b.totalQuantity - a.totalQuantity || a.name.localeCompare(b.name));
	return list;
}

export function aggregateBottomUpSteps(root: RecipeTreeNode): AggregatedCraftStep[] {
	const stepMap = new Map<
		string,
		{
			recipeKey: string;
			itemId: number;
			name: string;
			icon: string;
			grade: number;
			lifeskillType: string;
			processingType: string;
			totalCraftRuns: number;
			totalOutputQty: number;
			tier: number;
			ingredientsMap: Map<
				number,
				{ itemId: number; name: string; icon: string; grade: number; quantity: number }
			>;
		}
	>();

	function walk(node: RecipeTreeNode): number {
		if (!node.isCraftable || node.isBoughtInstead || node.children.length === 0 || !node.recipeKey) {
			return 0;
		}

		let maxChildTier = 0;
		for (const child of node.children) {
			const childTier = walk(child);
			if (childTier > maxChildTier) {
				maxChildTier = childTier;
			}
		}

		const tier = maxChildTier + 1;
		const existing = stepMap.get(node.recipeKey);

		if (existing) {
			existing.totalCraftRuns += node.craftRuns;
			existing.totalOutputQty += node.scaledQuantity;
			existing.tier = Math.max(existing.tier, tier);
			for (const child of node.children) {
				const ing = existing.ingredientsMap.get(child.itemId);
				if (ing) {
					ing.quantity += child.scaledQuantity;
				} else {
					existing.ingredientsMap.set(child.itemId, {
						itemId: child.itemId,
						name: child.name,
						icon: child.icon,
						grade: child.grade,
						quantity: child.scaledQuantity
					});
				}
			}
		} else {
			const ingredientsMap = new Map<
				number,
				{ itemId: number; name: string; icon: string; grade: number; quantity: number }
			>();
			for (const child of node.children) {
				const ing = ingredientsMap.get(child.itemId);
				if (ing) {
					ing.quantity += child.scaledQuantity;
				} else {
					ingredientsMap.set(child.itemId, {
						itemId: child.itemId,
						name: child.name,
						icon: child.icon,
						grade: child.grade,
						quantity: child.scaledQuantity
					});
				}
			}
			stepMap.set(node.recipeKey, {
				recipeKey: node.recipeKey,
				itemId: node.itemId,
				name: node.name,
				icon: node.icon,
				grade: node.grade,
				lifeskillType: node.lifeskillType ?? 'processing',
				processingType: node.processingType ?? 'craft',
				totalCraftRuns: node.craftRuns,
				totalOutputQty: node.scaledQuantity,
				tier,
				ingredientsMap
			});
		}

		return tier;
	}

	walk(root);

	const steps: AggregatedCraftStep[] = Array.from(stepMap.values()).map((s) => ({
		recipeKey: s.recipeKey,
		itemId: s.itemId,
		name: s.name,
		icon: s.icon,
		grade: s.grade,
		lifeskillType: s.lifeskillType,
		processingType: s.processingType,
		totalCraftRuns: s.totalCraftRuns,
		totalOutputQty: s.totalOutputQty,
		tier: s.tier,
		ingredients: Array.from(s.ingredientsMap.values())
	}));

	steps.sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
	return steps;
}

export function collectAllTreePaths(root: RecipeTreeNode): string[] {
	const paths: string[] = [];
	function walk(node: RecipeTreeNode) {
		paths.push(node.nodePath);
		for (const child of node.children) {
			walk(child);
		}
	}
	walk(root);
	return paths;
}

export function collectDescendantPaths(node: RecipeTreeNode): string[] {
	const paths: string[] = [];
	function walk(current: RecipeTreeNode) {
		for (const child of current.children) {
			paths.push(child.nodePath);
			walk(child);
		}
	}
	walk(node);
	return paths;
}
