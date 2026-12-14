<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Download,
		ExternalLink,
		Eye,
		EyeOff,
		GitBranch,
		Layers,
		Package,
		RefreshCw,
		RotateCcw,
		Upload,
		AlertCircle,
		ChevronsDownUp,
		ChevronsUpDown
	} from 'lucide-svelte';
	import type { BdolyticsDataset, RecipeTreeNode } from '$lib/types';
	import {
		aggregateBottomUpSteps,
		aggregateRawMaterials,
		buildDatasetIndex,
		buildRecipeTree,
		collectAllTreePaths
	} from '$lib/recipe-engine';
	import { checklistStore } from '$lib/checklist-store.svelte';
	import {
		formatCeilQty,
		formatMethodLabel,
		getBdolyticsRecipeUrl,
		getGradeClasses,
		getItemIconUrl,
		getMethodBadgeClass
	} from '$lib/bdo-helpers';
	import RecipePicker from '$lib/components/RecipePicker.svelte';
	import RawMaterialsView from '$lib/components/RawMaterialsView.svelte';
	import CraftingStepsView from '$lib/components/CraftingStepsView.svelte';
	import TreeNodeRow from '$lib/components/TreeNodeRow.svelte';

	let dataset = $state<BdolyticsDataset | null>(null);
	let loading = $state(true);
	let refreshing = $state(false);
	let errorMessage = $state('');
	let toastMessage = $state('');

	let treeHideDone = $state(false);
	let treeCascade = $state(true);
	let importFileInput = $state<HTMLInputElement | null>(null);

	function showToast(msg: string) {
		toastMessage = msg;
		setTimeout(() => {
			if (toastMessage === msg) toastMessage = '';
		}, 3000);
	}

	async function loadDataset(forceRefresh = false) {
		if (forceRefresh) refreshing = true;
		else loading = true;
		errorMessage = '';

		try {
			const res = await fetch(`/api/bdolytics${forceRefresh ? '?refresh=1' : ''}`);
			const data = await res.json();
			if (!res.ok || data.error) {
				throw new Error(data.error || `HTTP ${res.status}`);
			}
			dataset = data as BdolyticsDataset;
			if (forceRefresh) showToast('Refreshed recipes from bdolytics.com');
		} catch (err) {
			errorMessage = err instanceof Error ? err.message : 'Failed to load bdolytics data';
		} finally {
			loading = false;
			refreshing = false;
		}
	}

	onMount(() => {
		loadDataset(false);
	});

	const index = $derived(dataset ? buildDatasetIndex(dataset) : null);

	const activeProgress = $derived(checklistStore.getProgress(checklistStore.activeRecipeKey));

	const activeTree = $derived.by(() => {
		if (!index) return null;
		const key = checklistStore.activeRecipeKey;
		const prog = activeProgress;
		const tree = buildRecipeTree(key, index, {
			craftBatches: prog.craftBatches,
			buyOverrides: new Set(prog.buyOverrides),
			groupSelections: prog.groupSelections,
			useAvgProc: true
		});
		if (tree) return tree;
		// Fallback to first recipe if activeRecipeKey is missing
		const first = dataset?.recipes[0];
		if (!first) return null;
		return buildRecipeTree(first.recipeKey, index, {
			craftBatches: 1,
			buyOverrides: new Set(),
			groupSelections: {},
			useAvgProc: true
		});
	});

	const rawMaterials = $derived(
		activeTree && dataset ? aggregateRawMaterials(activeTree, dataset.items) : []
	);
	const craftSteps = $derived(activeTree ? aggregateBottomUpSteps(activeTree) : []);
	const allTreePaths = $derived(activeTree ? collectAllTreePaths(activeTree) : []);

	const activeTab = $derived(checklistStore.activeTab);
	const doneRawSet = $derived(new Set(activeProgress.doneRawIds));
	const doneStepSet = $derived(new Set(activeProgress.doneStepKeys));
	const doneTreeSet = $derived(new Set(activeProgress.doneTreePaths));
	const collapsedPaths = $derived(new Set(activeProgress.collapsedTreePaths ?? []));

	const rawDoneCount = $derived(rawMaterials.filter((m) => doneRawSet.has(m.itemId)).length);
	const stepsDoneCount = $derived(craftSteps.filter((s) => doneStepSet.has(s.recipeKey)).length);
	const treeDoneCount = $derived(allTreePaths.filter((p) => doneTreeSet.has(p)).length);

	const currentTabStats = $derived.by(() => {
		if (activeTab === 'raw') {
			return { done: rawDoneCount, total: rawMaterials.length, label: 'Raw Materials' };
		}
		if (activeTab === 'steps') {
			return { done: stepsDoneCount, total: craftSteps.length, label: 'Crafting Steps' };
		}
		return { done: treeDoneCount, total: allTreePaths.length, label: 'Tree Nodes' };
	});

	const progressPct = $derived(
		currentTabStats.total > 0
			? Math.round((currentTabStats.done / currentTabStats.total) * 100)
			: 0
	);

	function toggleCollapse(nodePath: string) {
		checklistStore.toggleCollapsedTreePath(checklistStore.activeRecipeKey, nodePath);
	}

	function expandAllTree() {
		checklistStore.setCollapsedTreePaths(checklistStore.activeRecipeKey, []);
	}

	function collapseDeepTree() {
		if (!activeTree) return;
		const next: string[] = [];
		function walk(n: RecipeTreeNode) {
			if (n.depth >= 1 && n.children.length > 0) {
				next.push(n.nodePath);
			}
			for (const c of n.children) walk(c);
		}
		walk(activeTree);
		checklistStore.setCollapsedTreePaths(checklistStore.activeRecipeKey, next);
	}

	function handleExport() {
		const content = checklistStore.exportJson();
		const blob = new Blob([content], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `pit-a-pat-bdo-checklist-${new Date().toISOString().slice(0, 10)}.json`;
		a.click();
		URL.revokeObjectURL(url);
		showToast('Exported checklist backup');
	}

	async function handleImportChange(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		const text = await file.text();
		const res = checklistStore.importJson(text);
		input.value = '';
		if (res.ok) {
			showToast('Imported checklist backup');
		} else {
			showToast(`Import failed: ${res.error}`);
		}
	}
</script>

<div class="min-h-screen bg-[#0d0f14] text-zinc-100">
	<!-- Top Navigation Bar -->
	<header class="sticky top-0 z-30 border-b border-zinc-800/90 bg-[#0d0f14]/95 backdrop-blur">
		<div class="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3">
			<div class="flex items-center gap-3">
				<img
					src="/logo.jpg"
					alt="Pit-A-Pat Checklist BDO logo"
					width="44"
					height="44"
					class="h-11 w-11 shrink-0 rounded-full border border-red-500/40 bg-white object-contain p-0.5 shadow-md shadow-red-500/15"
				/>
				<div>
					<h1 class="text-sm font-bold tracking-tight text-zinc-100 sm:text-base">
						Pit-A-Pat Checklist <span class="text-amber-400">BDO</span>
					</h1>
					<p class="text-[11px] text-zinc-500">
						Universal crafting checklist powered by bdolytics.com
					</p>
				</div>
			</div>

			<div class="flex items-center gap-1.5">
				<button
					type="button"
					onclick={handleExport}
					title="Export checklist progress as JSON"
					class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
				>
					<Download class="h-3.5 w-3.5 text-amber-400" />
					<span class="hidden sm:inline">Export</span>
				</button>

				<button
					type="button"
					onclick={() => importFileInput?.click()}
					title="Import checklist progress from JSON"
					class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
				>
					<Upload class="h-3.5 w-3.5 text-amber-400" />
					<span class="hidden sm:inline">Import</span>
				</button>
				<input
					bind:this={importFileInput}
					type="file"
					accept="application/json"
					onchange={handleImportChange}
					class="hidden"
				/>

				<button
					type="button"
					disabled={refreshing}
					onclick={() => loadDataset(true)}
					title="Refresh recipes from bdolytics.com"
					class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
				>
					<RefreshCw class="h-3.5 w-3.5 text-zinc-300 {refreshing ? 'animate-spin' : ''}" />
					<span class="hidden sm:inline">Sync</span>
				</button>
			</div>
		</div>
	</header>

	{#if toastMessage}
		<div
			role="status"
			class="fixed right-4 bottom-4 z-50 rounded-lg border border-amber-400/40 bg-[#171b26] px-4 py-2.5 text-xs font-medium text-amber-200 shadow-xl"
		>
			{toastMessage}
		</div>
	{/if}

	<!-- Main Content -->
	<main class="mx-auto max-w-[1440px] px-4 py-4">
		{#if loading}
			<div
				class="flex min-h-[60vh] flex-col items-center justify-center gap-3 rounded-xl border border-zinc-800/80 bg-[#13161f] p-8"
			>
				<RefreshCw class="h-8 w-8 animate-spin text-amber-400" />
				<p class="text-sm font-medium text-zinc-200">Loading all ~990 BDO recipes from bdolytics.com...</p>
				<p class="text-xs text-zinc-500">This is cached automatically so switching recipes is instant.</p>
			</div>
		{:else if errorMessage}
			<div
				class="flex min-h-[45vh] flex-col items-center justify-center gap-3 rounded-xl border border-rose-500/30 bg-rose-950/15 p-8 text-center"
			>
				<AlertCircle class="h-8 w-8 text-rose-400" />
				<p class="text-sm font-semibold text-rose-300">Could not load bdolytics crafting data</p>
				<p class="max-w-md text-xs text-zinc-400">{errorMessage}</p>
				<button
					type="button"
					onclick={() => loadDataset(true)}
					class="mt-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
				>
					Retry
				</button>
			</div>
		{:else if dataset && activeTree}
			{@const rootGrade = getGradeClasses(activeTree.grade)}
			<div class="grid grid-cols-1 gap-4 lg:grid-cols-[330px_minmax(0,1fr)]">
				<!-- Left Sidebar: Recipe Picker -->
				<RecipePicker
					recipes={dataset.recipes}
					items={dataset.items}
					activeRecipeKey={checklistStore.activeRecipeKey}
					savedRecipes={checklistStore.recipes}
					onSelect={(key) => {
						checklistStore.selectRecipe(key);
					}}
					onRemoveSaved={(key) => checklistStore.removeSavedRecipe(key)}
				/>

				<!-- Right Workspace: Active Recipe Checklist -->
				<section class="flex min-w-0 flex-col gap-4">
					<!-- Recipe Header Card -->
					<div class="rounded-xl border border-zinc-800/90 bg-[#13161f] p-4 shadow-lg">
						<div class="flex flex-wrap items-start justify-between gap-4">
							<div class="flex min-w-0 items-center gap-3">
								{#if activeTree.icon}
									<img
										src={getItemIconUrl(activeTree.icon)}
										alt=""
										width="48"
										height="48"
										class="h-12 w-12 shrink-0 rounded-lg border-2 {rootGrade.border} bg-zinc-900 object-contain"
									/>
								{/if}
								<div class="min-w-0">
									<div class="flex flex-wrap items-center gap-2">
										<h2 class="truncate text-lg font-bold {rootGrade.text}">
											{activeTree.name}
										</h2>
										<span
											class="rounded border px-2 py-0.5 text-[11px] font-medium {getMethodBadgeClass(
												activeTree.processingType,
												activeTree.lifeskillType
											)}"
										>
											{formatMethodLabel(activeTree.processingType, activeTree.lifeskillType)}
										</span>
									</div>
									<div class="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
										<span>
											Yields <strong class="text-amber-300">×{formatCeilQty(activeTree.scaledQuantity)}</strong>
											({activeProgress.craftBatches} craft{activeProgress.craftBatches === 1 ? '' : 's'})
										</span>
										<span>·</span>
										<span>{rawMaterials.length} raw mats</span>
										<span>·</span>
										<span>{craftSteps.length} craft steps</span>
										<a
											href={getBdolyticsRecipeUrl(activeTree.recipeKey ?? checklistStore.activeRecipeKey)}
											target="_blank"
											rel="noopener noreferrer"
											class="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 hover:underline"
										>
											bdolytics
											<ExternalLink class="h-3 w-3" />
										</a>
									</div>
								</div>
							</div>

							<!-- Batch Multiplier & Reset -->
							<div class="flex flex-wrap items-center gap-2">
								<div class="flex items-center rounded-lg border border-zinc-700/80 bg-[#0d0f14]">
									<span class="px-2.5 text-[11px] font-medium text-zinc-400">Batches</span>
									<button
										type="button"
										onclick={() =>
											checklistStore.setCraftBatches(
												checklistStore.activeRecipeKey,
												activeProgress.craftBatches - 1
											)}
										class="px-2 py-1 text-sm font-bold text-zinc-300 hover:bg-zinc-800"
										aria-label="Decrease craft batches"
									>
										−
									</button>
									<input
										type="number"
										min="1"
										max="99999"
										aria-label="Craft batches"
										value={activeProgress.craftBatches}
										oninput={(e) =>
											checklistStore.setCraftBatches(
												checklistStore.activeRecipeKey,
												Number(e.currentTarget.value)
											)}
										class="w-16 bg-transparent py-1 text-center font-mono text-xs font-bold text-amber-300 focus:outline-none"
									/>
									<button
										type="button"
										onclick={() =>
											checklistStore.setCraftBatches(
												checklistStore.activeRecipeKey,
												activeProgress.craftBatches + 1
											)}
										class="px-2 py-1 text-sm font-bold text-zinc-300 hover:bg-zinc-800"
										aria-label="Increase craft batches"
									>
										+
									</button>
								</div>

								<button
									type="button"
									onclick={() => {
										checklistStore.resetRecipeProgress(checklistStore.activeRecipeKey);
										showToast('Reset checklist progress for this recipe');
									}}
									class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-rose-500/40 hover:bg-rose-950/30 hover:text-rose-300"
								>
									<RotateCcw class="h-3.5 w-3.5" />
									Reset
								</button>
							</div>
						</div>

						<!-- Progress Bar -->
						<div class="mt-4 space-y-1.5">
							<div class="flex items-center justify-between text-xs">
								<span class="text-zinc-400">
									{currentTabStats.label} Progress:
									<strong class="text-zinc-100">
										{currentTabStats.done} / {currentTabStats.total}
									</strong>
									done
								</span>
								<span
									class="font-mono font-bold {progressPct === 100
										? 'text-emerald-400'
										: 'text-amber-400'}"
								>
									{progressPct}%
								</span>
							</div>
							<div class="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
								<div
									class="h-full rounded-full transition-all duration-300 {progressPct === 100
										? 'bg-emerald-500'
										: 'bg-gradient-to-r from-amber-500 to-orange-400'}"
									style={`width: ${progressPct}%`}
								></div>
							</div>
						</div>
					</div>

					<!-- Checklist Tabs & Body -->
					<div class="rounded-xl border border-zinc-800/90 bg-[#13161f] p-4 shadow-lg">
						<div class="mb-4 flex flex-wrap items-center gap-1.5 border-b border-zinc-800 pb-3">
							<button
								type="button"
								onclick={() => checklistStore.setActiveTab('tree')}
								class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition {activeTab ===
								'tree'
									? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
									: 'bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'}"
							>
								<GitBranch class="h-4 w-4" />
								Full Recipe Tree
								<span class="rounded bg-zinc-900/90 px-1.5 py-0.5 font-mono text-[10px]">
									{treeDoneCount}/{allTreePaths.length}
								</span>
							</button>

							<button
								type="button"
								onclick={() => checklistStore.setActiveTab('raw')}
								class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition {activeTab ===
								'raw'
									? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
									: 'bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'}"
							>
								<Package class="h-4 w-4" />
								Raw Materials
								<span class="rounded bg-zinc-900/90 px-1.5 py-0.5 font-mono text-[10px]">
									{rawDoneCount}/{rawMaterials.length}
								</span>
							</button>

							<button
								type="button"
								onclick={() => checklistStore.setActiveTab('steps')}
								class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition {activeTab ===
								'steps'
									? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
									: 'bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'}"
							>
								<Layers class="h-4 w-4" />
								Bottom-Up Steps
								<span class="rounded bg-zinc-900/90 px-1.5 py-0.5 font-mono text-[10px]">
									{stepsDoneCount}/{craftSteps.length}
								</span>
							</button>
						</div>

						{#if activeTab === 'raw'}
							<RawMaterialsView
								materials={rawMaterials}
								doneIds={doneRawSet}
								onToggle={(itemId) =>
									checklistStore.toggleRawMaterial(checklistStore.activeRecipeKey, itemId)}
								onSetAll={(ids, done) =>
									checklistStore.setAllRawMaterials(checklistStore.activeRecipeKey, ids, done)}
							/>
						{:else if activeTab === 'steps'}
							<CraftingStepsView
								steps={craftSteps}
								doneStepKeys={doneStepSet}
								onToggle={(stepKey) =>
									checklistStore.toggleCraftStep(checklistStore.activeRecipeKey, stepKey)}
								onSetAll={(keys, done) =>
									checklistStore.setAllCraftSteps(checklistStore.activeRecipeKey, keys, done)}
							/>
						{:else}
							<!-- Full Recipe Tree Controls -->
							<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
								<label class="bdo-checkbox-label inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
									<input
										type="checkbox"
										bind:checked={treeCascade}
										class="bdo-checkbox h-3.5 w-3.5 cursor-pointer rounded"
									/>
									<span class="bdo-checkbox-box">
										Auto-check sub-ingredients when checking a parent
									</span>
								</label>

								<div class="flex flex-wrap items-center gap-1.5">
									<button
										type="button"
										onclick={expandAllTree}
										class="inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
									>
										<ChevronsUpDown class="h-3.5 w-3.5" />
										Expand All
									</button>
									<button
										type="button"
										onclick={collapseDeepTree}
										class="inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
									>
										<ChevronsDownUp class="h-3.5 w-3.5" />
										Collapse Sub-Trees
									</button>
									<button
										type="button"
										onclick={() => (treeHideDone = !treeHideDone)}
										class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition {treeHideDone
											? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
											: 'border-zinc-700/80 bg-zinc-800/60 text-zinc-300 hover:bg-zinc-800'}"
									>
										{#if treeHideDone}
											<Eye class="h-3.5 w-3.5" />
											Showing Not Done
										{:else}
											<EyeOff class="h-3.5 w-3.5" />
											Hide Done
										{/if}
									</button>
								</div>
							</div>

							<ul class="space-y-1">
								<TreeNodeRow
									node={activeTree}
									donePaths={doneTreeSet}
									{collapsedPaths}
									hideDone={treeHideDone}
									cascadeChildren={treeCascade}
									onToggleDone={(node) =>
										checklistStore.toggleTreeNode(
											checklistStore.activeRecipeKey,
											node,
											treeCascade
										)}
									onToggleCollapse={toggleCollapse}
									onToggleBuy={(path) =>
										checklistStore.toggleBuyOverride(checklistStore.activeRecipeKey, path)}
									onSelectGroupItem={(path, itemId) =>
										checklistStore.setGroupSelection(checklistStore.activeRecipeKey, path, itemId)}
								/>
							</ul>
						{/if}
					</div>
				</section>
			</div>
		{/if}
	</main>
</div>
