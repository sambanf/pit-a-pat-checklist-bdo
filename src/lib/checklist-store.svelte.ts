import { browser } from '$app/environment';
import { collectDescendantPaths } from './recipe-engine';
import type { RecipeProgressData, RecipeTreeNode } from './types';

const STORAGE_KEY = 'pit-a-pat-bdo-checklists-v1';
export const DEFAULT_RECIPE_KEY = '1407:d08c075d84ae'; // [Party] Harmony Draught - Edania

export type ChecklistTab = 'tree' | 'raw' | 'steps';

interface PersistedState {
	activeRecipeKey: string;
	activeTab?: ChecklistTab;
	recipes: Record<string, RecipeProgressData>;
}

function createEmptyProgress(recipeKey: string): RecipeProgressData {
	return {
		recipeKey,
		craftBatches: 1,
		doneTreePaths: [],
		doneRawIds: [],
		doneStepKeys: [],
		collapsedTreePaths: [],
		buyOverrides: [],
		groupSelections: {},
		updatedAt: Date.now()
	};
}

class ChecklistStore {
	activeRecipeKey = $state<string>(DEFAULT_RECIPE_KEY);
	activeTab = $state<ChecklistTab>('tree');
	recipes = $state<Record<string, RecipeProgressData>>({});
	hydrated = $state(false);

	constructor() {
		if (browser) {
			this.load();
		}
	}

	private load() {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw) as Partial<PersistedState>;
				if (parsed.activeRecipeKey && typeof parsed.activeRecipeKey === 'string') {
					this.activeRecipeKey = parsed.activeRecipeKey;
				}
				if (
					parsed.activeTab === 'tree' ||
					parsed.activeTab === 'raw' ||
					parsed.activeTab === 'steps'
				) {
					this.activeTab = parsed.activeTab;
				}
				if (parsed.recipes && typeof parsed.recipes === 'object') {
					this.recipes = parsed.recipes;
				}
			}
		} catch {
			// Ignore malformed storage and start fresh
		}
		this.ensureRecipe(this.activeRecipeKey);
		this.hydrated = true;
	}

	private persist() {
		if (!browser) return;
		try {
			const payload: PersistedState = {
				activeRecipeKey: this.activeRecipeKey,
				activeTab: this.activeTab,
				recipes: this.recipes
			};
			localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
		} catch {
			// Ignore quota errors
		}
	}

	ensureRecipe(recipeKey: string): RecipeProgressData {
		if (!this.recipes[recipeKey]) {
			this.recipes[recipeKey] = createEmptyProgress(recipeKey);
			this.persist();
		}
		return this.recipes[recipeKey];
	}

	getProgress(recipeKey: string): RecipeProgressData {
		return this.recipes[recipeKey] ?? createEmptyProgress(recipeKey);
	}

	selectRecipe(recipeKey: string) {
		this.activeRecipeKey = recipeKey;
		const entry = this.ensureRecipe(recipeKey);
		entry.updatedAt = Date.now();
		this.persist();
	}

	setActiveTab(tab: ChecklistTab) {
		this.activeTab = tab;
		this.persist();
	}

	setCraftBatches(recipeKey: string, batches: number) {
		const entry = this.ensureRecipe(recipeKey);
		entry.craftBatches = Math.max(1, Math.min(99999, Math.floor(batches) || 1));
		entry.updatedAt = Date.now();
		this.persist();
	}

	toggleTreeNode(recipeKey: string, node: RecipeTreeNode, cascadeChildren = true) {
		const entry = this.ensureRecipe(recipeKey);
		const set = new Set(entry.doneTreePaths);
		const collapsed = new Set(entry.collapsedTreePaths ?? []);
		const willCheck = !set.has(node.nodePath);

		if (willCheck) {
			set.add(node.nodePath);
			if (cascadeChildren) {
				for (const desc of collectDescendantPaths(node)) {
					set.add(desc);
				}
			}
			if (node.children.length > 0) {
				collapsed.add(node.nodePath);
			}
		} else {
			set.delete(node.nodePath);
			if (cascadeChildren) {
				for (const desc of collectDescendantPaths(node)) {
					set.delete(desc);
				}
			}
			if (node.children.length > 0) {
				collapsed.delete(node.nodePath);
			}
		}

		entry.doneTreePaths = Array.from(set);
		entry.collapsedTreePaths = Array.from(collapsed);
		entry.updatedAt = Date.now();
		this.persist();
	}

	toggleCollapsedTreePath(recipeKey: string, nodePath: string) {
		const entry = this.ensureRecipe(recipeKey);
		const collapsed = new Set(entry.collapsedTreePaths ?? []);
		if (collapsed.has(nodePath)) {
			collapsed.delete(nodePath);
		} else {
			collapsed.add(nodePath);
		}
		entry.collapsedTreePaths = Array.from(collapsed);
		entry.updatedAt = Date.now();
		this.persist();
	}

	setCollapsedTreePaths(recipeKey: string, paths: string[]) {
		const entry = this.ensureRecipe(recipeKey);
		entry.collapsedTreePaths = [...paths];
		entry.updatedAt = Date.now();
		this.persist();
	}

	toggleRawMaterial(recipeKey: string, itemId: number) {
		const entry = this.ensureRecipe(recipeKey);
		const set = new Set(entry.doneRawIds);
		if (set.has(itemId)) {
			set.delete(itemId);
		} else {
			set.add(itemId);
		}
		entry.doneRawIds = Array.from(set);
		entry.updatedAt = Date.now();
		this.persist();
	}

	setAllRawMaterials(recipeKey: string, itemIds: number[], done: boolean) {
		const entry = this.ensureRecipe(recipeKey);
		entry.doneRawIds = done ? [...itemIds] : [];
		entry.updatedAt = Date.now();
		this.persist();
	}

	toggleCraftStep(recipeKey: string, stepRecipeKey: string) {
		const entry = this.ensureRecipe(recipeKey);
		const set = new Set(entry.doneStepKeys);
		if (set.has(stepRecipeKey)) {
			set.delete(stepRecipeKey);
		} else {
			set.add(stepRecipeKey);
		}
		entry.doneStepKeys = Array.from(set);
		entry.updatedAt = Date.now();
		this.persist();
	}

	setAllCraftSteps(recipeKey: string, stepRecipeKeys: string[], done: boolean) {
		const entry = this.ensureRecipe(recipeKey);
		entry.doneStepKeys = done ? [...stepRecipeKeys] : [];
		entry.updatedAt = Date.now();
		this.persist();
	}

	toggleBuyOverride(recipeKey: string, nodePath: string) {
		const entry = this.ensureRecipe(recipeKey);
		const set = new Set(entry.buyOverrides);
		if (set.has(nodePath)) {
			set.delete(nodePath);
		} else {
			set.add(nodePath);
		}
		entry.buyOverrides = Array.from(set);
		entry.updatedAt = Date.now();
		this.persist();
	}

	setGroupSelection(recipeKey: string, nodePath: string, itemId: number) {
		const entry = this.ensureRecipe(recipeKey);
		entry.groupSelections = {
			...entry.groupSelections,
			[nodePath]: itemId
		};
		entry.updatedAt = Date.now();
		this.persist();
	}

	resetRecipeProgress(recipeKey: string) {
		const entry = this.ensureRecipe(recipeKey);
		entry.doneTreePaths = [];
		entry.doneRawIds = [];
		entry.doneStepKeys = [];
		entry.collapsedTreePaths = [];
		entry.updatedAt = Date.now();
		this.persist();
	}

	removeSavedRecipe(recipeKey: string) {
		if (Object.keys(this.recipes).length <= 1) {
			this.resetRecipeProgress(recipeKey);
			return;
		}
		const next = { ...this.recipes };
		delete next[recipeKey];
		this.recipes = next;
		if (this.activeRecipeKey === recipeKey) {
			this.activeRecipeKey = Object.keys(next)[0] ?? DEFAULT_RECIPE_KEY;
		}
		this.persist();
	}

	exportJson(): string {
		return JSON.stringify(
			{
				app: 'Pit-A-Pat Checklist BDO',
				version: 1,
				exportedAt: new Date().toISOString(),
				activeRecipeKey: this.activeRecipeKey,
				activeTab: this.activeTab,
				recipes: this.recipes
			},
			null,
			2
		);
	}

	importJson(raw: string): { ok: boolean; error?: string } {
		try {
			const parsed = JSON.parse(raw) as Partial<PersistedState>;
			if (!parsed || typeof parsed !== 'object' || !parsed.recipes || typeof parsed.recipes !== 'object') {
				return { ok: false, error: 'Invalid backup file format.' };
			}
			this.recipes = parsed.recipes;
			if (parsed.activeRecipeKey && typeof parsed.activeRecipeKey === 'string') {
				this.activeRecipeKey = parsed.activeRecipeKey;
			}
			if (
				parsed.activeTab === 'tree' ||
				parsed.activeTab === 'raw' ||
				parsed.activeTab === 'steps'
			) {
				this.activeTab = parsed.activeTab;
			}
			this.ensureRecipe(this.activeRecipeKey);
			this.persist();
			return { ok: true };
		} catch (e) {
			return { ok: false, error: e instanceof Error ? e.message : 'Failed to parse JSON.' };
		}
	}
}

export const checklistStore = new ChecklistStore();
