<script lang="ts">
	import { Link2, Search, Trash2, BookmarkCheck, Sparkles } from 'lucide-svelte';
	import type { CraftingRecipe, ItemMetadata, RecipeProgressData } from '$lib/types';
	import {
		formatMethodLabel,
		getGradeClasses,
		getItemIconUrl,
		getMethodBadgeClass,
		parseBdolyticsRecipeKey
	} from '$lib/bdo-helpers';

	interface Props {
		recipes: CraftingRecipe[];
		items: Record<string, ItemMetadata>;
		activeRecipeKey: string;
		savedRecipes: Record<string, RecipeProgressData>;
		onSelect: (recipeKey: string) => void;
		onRemoveSaved: (recipeKey: string) => void;
	}

	let { recipes, items, activeRecipeKey, savedRecipes, onSelect, onRemoveSaved }: Props = $props();

	let searchQuery = $state('');
	let lifeskillFilter = $state<'all' | 'alchemy' | 'cooking' | 'processing'>('all');
	let urlInput = $state('');
	let urlError = $state('');
	let maxVisible = $state(80);

	const recipeByKey = $derived(new Map(recipes.map((r) => [r.recipeKey, r])));

	const savedList = $derived(
		Object.values(savedRecipes)
			.sort((a, b) => b.updatedAt - a.updatedAt)
			.map((prog) => {
				const recipe = recipeByKey.get(prog.recipeKey);
				const meta = recipe ? items[String(recipe.productItemId)] : undefined;
				const checkedCount =
					prog.doneRawIds.length + prog.doneStepKeys.length + prog.doneTreePaths.length;
				return {
					prog,
					recipe,
					meta,
					checkedCount
				};
			})
			.filter((entry) => Boolean(entry.recipe))
	);

	const filteredRecipes = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		const res: Array<{ recipe: CraftingRecipe; meta: ItemMetadata }> = [];

		for (const recipe of recipes) {
			if (lifeskillFilter !== 'all' && recipe.lifeskillType !== lifeskillFilter) {
				continue;
			}
			const meta = items[String(recipe.productItemId)] ?? {
				id: recipe.productItemId,
				name: `Item #${recipe.productItemId}`,
				icon: '',
				grade: 0
			};
			if (
				q &&
				!(meta.name ?? '').toLowerCase().includes(q) &&
				!(recipe.recipeKey ?? '').toLowerCase().includes(q) &&
				!(recipe.processingType ?? recipe.lifeskillType ?? '').toLowerCase().includes(q)
			) {
				continue;
			}
			res.push({ recipe, meta });
		}

		res.sort((a, b) => b.meta.grade - a.meta.grade || a.meta.name.localeCompare(b.meta.name));
		return res;
	});

	function handleUrlSubmit(e: Event) {
		e.preventDefault();
		urlError = '';
		const key = parseBdolyticsRecipeKey(urlInput);
		if (!key) {
			urlError = 'Paste a bdolytics crafting URL (e.g. bdolytics.com/en/crafting/1407:d08c075d84ae)';
			return;
		}
		if (!recipeByKey.has(key)) {
			urlError = `Recipe "${key}" was not found in the crafting database.`;
			return;
		}
		onSelect(key);
		urlInput = '';
	}
</script>

<aside
	class="flex h-full flex-col gap-4 rounded-xl border border-zinc-800/90 bg-[#13161f] p-4 shadow-lg"
>
	<!-- Paste bdolytics URL -->
	<form onsubmit={handleUrlSubmit} class="space-y-2">
		<label
			for="bdolytics-url-input"
			class="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-zinc-400 uppercase"
		>
			<Link2 class="h-3.5 w-3.5 text-amber-400" />
			Open from bdolytics URL
		</label>
		<div class="flex gap-1.5">
			<input
				id="bdolytics-url-input"
				type="text"
				bind:value={urlInput}
				placeholder="Paste bdolytics.com/en/crafting/..."
				class="min-w-0 flex-1 rounded-lg border border-zinc-700/80 bg-[#0d0f14] px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-400/70 focus:outline-none"
			/>
			<button
				type="submit"
				class="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400"
			>
				Open
			</button>
		</div>
		{#if urlError}
			<p class="text-xs text-rose-400">{urlError}</p>
		{/if}
	</form>

	<!-- My Active Checklists -->
	{#if savedList.length > 0}
		<div class="space-y-2 border-t border-zinc-800/80 pt-3">
			<div class="flex items-center justify-between">
				<h2 class="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-zinc-400 uppercase">
					<BookmarkCheck class="h-3.5 w-3.5 text-amber-400" />
					My Checklists ({savedList.length})
				</h2>
			</div>
			<div class="custom-scroll max-h-44 space-y-1 overflow-y-auto pr-1">
				{#each savedList as entry (entry.prog.recipeKey)}
					{@const isActive = entry.prog.recipeKey === activeRecipeKey}
					{@const grade = getGradeClasses(entry.meta?.grade)}
					<div
						class="group flex items-center gap-2 rounded-lg border px-2 py-1.5 transition {isActive
							? 'border-amber-400/60 bg-amber-500/10'
							: 'border-zinc-800/80 bg-[#0d0f14]/70 hover:border-zinc-700'}"
					>
						<button
							type="button"
							onclick={() => onSelect(entry.prog.recipeKey)}
							class="flex min-w-0 flex-1 items-center gap-2 text-left"
						>
							{#if entry.meta?.icon}
								<img
									src={getItemIconUrl(entry.meta.icon)}
									alt=""
									width="24"
									height="24"
									loading="lazy"
									class="h-6 w-6 shrink-0 rounded border {grade.border} bg-zinc-900 object-contain"
								/>
							{/if}
							<div class="min-w-0 flex-1">
								<p class="truncate text-xs font-medium {grade.text}">
									{entry.meta?.name ?? entry.prog.recipeKey}
								</p>
								<p class="text-[11px] text-zinc-500">
									×{entry.prog.craftBatches} batch{entry.prog.craftBatches === 1 ? '' : 'es'}
									{#if entry.checkedCount > 0}
										· <span class="text-emerald-400">{entry.checkedCount} checked</span>
									{/if}
								</p>
							</div>
						</button>
						{#if savedList.length > 1}
							<button
								type="button"
								onclick={() => onRemoveSaved(entry.prog.recipeKey)}
								title="Remove from My Checklists"
								class="rounded p-1 text-zinc-500 opacity-0 transition group-hover:opacity-100 hover:bg-zinc-800 hover:text-rose-400 focus:opacity-100"
							>
								<Trash2 class="h-3.5 w-3.5" />
							</button>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<!-- Browse All Recipes -->
	<div class="flex min-h-0 flex-1 flex-col gap-2.5 border-t border-zinc-800/80 pt-3">
		<div class="flex items-center justify-between">
			<h2 class="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-zinc-400 uppercase">
				<Sparkles class="h-3.5 w-3.5 text-amber-400" />
				All Recipes ({filteredRecipes.length})
			</h2>
		</div>

		<div class="relative">
			<Search class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
			<input
				type="search"
				bind:value={searchQuery}
				oninput={() => (maxVisible = 80)}
				placeholder="Search Harmony, Elixir, Meal..."
				class="w-full rounded-lg border border-zinc-700/80 bg-[#0d0f14] py-1.5 pr-2.5 pl-8 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-400/70 focus:outline-none"
			/>
		</div>

		<div class="flex flex-wrap gap-1">
			{#each [
				{ id: 'all', label: 'All' },
				{ id: 'alchemy', label: 'Alchemy' },
				{ id: 'cooking', label: 'Cooking' },
				{ id: 'processing', label: 'Processing' }
			] as tab}
				<button
					type="button"
					onclick={() => {
						lifeskillFilter = tab.id as typeof lifeskillFilter;
						maxVisible = 80;
					}}
					class="rounded-md px-2 py-1 text-[11px] font-medium transition {lifeskillFilter === tab.id
						? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
						: 'bg-zinc-800/60 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'}"
				>
					{tab.label}
				</button>
			{/each}
		</div>

		<div class="custom-scroll min-h-[260px] flex-1 space-y-1 overflow-y-auto pr-1 lg:max-h-[calc(100vh-430px)]">
			{#each filteredRecipes.slice(0, maxVisible) as { recipe, meta }, idx (recipe.recipeKey)}
				{@const isActive = recipe.recipeKey === activeRecipeKey}
				{@const grade = getGradeClasses(meta.grade)}
				<button
					type="button"
					onclick={() => onSelect(recipe.recipeKey)}
					class="{idx >= 12 ? 'deferred-row' : ''} flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition {isActive
						? 'border-amber-400/60 bg-amber-500/10'
						: 'border-transparent bg-[#0d0f14]/50 hover:border-zinc-700/80 hover:bg-zinc-800/40'}"
				>
					{#if meta.icon}
						<img
							src={getItemIconUrl(meta.icon)}
							alt=""
							width="28"
							height="28"
							loading="lazy"
							class="h-7 w-7 shrink-0 rounded border {grade.border} bg-zinc-900 object-contain"
						/>
					{/if}
					<div class="min-w-0 flex-1">
						<p class="truncate text-xs font-medium {grade.text}">{meta.name}</p>
						<div class="mt-0.5 flex items-center gap-1.5">
							<span
								class="inline-block rounded border px-1.5 py-0 text-[10px] leading-4 {getMethodBadgeClass(
									recipe.processingType,
									recipe.lifeskillType
								)}"
							>
								{formatMethodLabel(recipe.processingType, recipe.lifeskillType)}
							</span>
							<span class="text-[10px] text-zinc-500">{recipe.ingredients.length} mats</span>
						</div>
					</div>
				</button>
			{/each}

			{#if filteredRecipes.length > maxVisible}
				<button
					type="button"
					onclick={() => (maxVisible += 120)}
					class="mt-1 w-full rounded-lg border border-zinc-700/80 bg-zinc-800/50 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
				>
					Load more ({filteredRecipes.length - maxVisible} remaining)
				</button>
			{/if}

			{#if filteredRecipes.length === 0}
				<p class="py-8 text-center text-xs text-zinc-500">No recipes match "{searchQuery}"</p>
			{/if}
		</div>
	</div>
</aside>
