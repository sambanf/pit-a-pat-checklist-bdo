export interface ItemIngredient {
	type: 'item';
	itemId: number;
	quantity: number;
}

export interface GroupIngredient {
	type: 'group';
	groupId: number;
	quantity: number;
}

export type RecipeIngredient = ItemIngredient | GroupIngredient;

export interface RareProc {
	itemId: number;
	minProc: number;
	maxProc: number;
	procChance?: number;
}

export interface CraftingRecipe {
	recipeKey: string;
	productItemId: number;
	lifeskillType: string;
	processingType: string;
	minProc: number;
	maxProc: number;
	processingTime: number;
	xp: number;
	rareProc?: RareProc;
	ingredients: RecipeIngredient[];
}

export interface MaterialGroupItem {
	itemId: number;
	value: number;
}

export interface MaterialGroup {
	groupId: number;
	items: MaterialGroupItem[];
}

export interface ItemMetadata {
	id: number;
	name: string;
	icon: string;
	grade: number;
	mainCategory?: string;
	subCategory?: string;
	buyPrice?: number;
	weight?: number;
	vendorPrice?: number;
}

export interface BdolyticsDataset {
	recipes: CraftingRecipe[];
	groups: MaterialGroup[];
	items: Record<string, ItemMetadata>;
	fetchedAt: number;
}

export interface RecipeTreeNode {
	nodePath: string;
	itemId: number;
	name: string;
	icon: string;
	grade: number;
	baseQuantity: number;
	parentCraftRuns: number;
	scaledQuantity: number;
	craftRuns: number;
	depth: number;
	isCraftable: boolean;
	isBoughtInstead: boolean;
	recipeKey?: string;
	lifeskillType?: string;
	processingType?: string;
	groupId?: number;
	groupOptions?: Array<{
		itemId: number;
		name: string;
		value: number;
		grade: number;
	}>;
	selectedGroupItemId?: number;
	children: RecipeTreeNode[];
}

export interface AggregatedRawMaterial {
	itemId: number;
	name: string;
	icon: string;
	grade: number;
	totalQuantity: number;
	buyPrice?: number;
	vendorPrice?: number;
}

export interface AggregatedCraftStep {
	recipeKey: string;
	itemId: number;
	name: string;
	icon: string;
	grade: number;
	lifeskillType: string;
	processingType: string;
	totalCraftRuns: number;
	totalOutputQty: number;
	tier: number; // 1 = base craft (only raw materials), higher = depends on lower tiers
	ingredients: Array<{
		itemId: number;
		name: string;
		icon: string;
		grade: number;
		quantity: number;
	}>;
}

export interface RecipeProgressData {
	recipeKey: string;
	craftBatches: number;
	doneTreePaths: string[];
	doneRawIds: number[];
	doneStepKeys: string[];
	collapsedTreePaths?: string[];
	buyOverrides: string[]; // nodePaths toggled to "Buy instead of craft"
	groupSelections: Record<string, number>; // groupId or nodePath -> selected itemId
	updatedAt: number;
}
