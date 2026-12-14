<script lang="ts">
	import { ChevronDown, ChevronRight, ShoppingBag, Hammer } from 'lucide-svelte';
	import type { RecipeTreeNode } from '$lib/types';
	import {
		formatCeilQty,
		formatMethodLabel,
		formatQty,
		getGradeClasses,
		getItemIconUrl,
		getMethodBadgeClass
	} from '$lib/bdo-helpers';
	import TreeNodeRow from './TreeNodeRow.svelte';

	interface Props {
		node: RecipeTreeNode;
		donePaths: Set<string>;
		collapsedPaths: Set<string>;
		hideDone: boolean;
		cascadeChildren: boolean;
		onToggleDone: (node: RecipeTreeNode) => void;
		onToggleCollapse: (nodePath: string) => void;
		onToggleBuy: (nodePath: string) => void;
		onSelectGroupItem: (nodePath: string, itemId: number) => void;
	}

	let {
		node,
		donePaths,
		collapsedPaths,
		hideDone,
		cascadeChildren,
		onToggleDone,
		onToggleCollapse,
		onToggleBuy,
		onSelectGroupItem
	}: Props = $props();

	const isDone = $derived(donePaths.has(node.nodePath));
	const isCollapsed = $derived(collapsedPaths.has(node.nodePath));
	const hasChildren = $derived(node.children.length > 0);
	const grade = $derived(getGradeClasses(node.grade));
</script>

{#if !(hideDone && isDone)}
	<li class="list-none">
		<div
			class="flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-1.5 transition {isDone
				? 'border-emerald-500/25 bg-emerald-950/15 opacity-60'
				: 'border-zinc-800/80 bg-[#0d0f14]/80 hover:border-zinc-700'}"
		>
			<!-- Expand / Collapse button -->
			{#if hasChildren}
				<button
					type="button"
					onclick={() => onToggleCollapse(node.nodePath)}
					aria-expanded={!isCollapsed}
					aria-label={isCollapsed ? 'Expand sub-ingredients' : 'Collapse sub-ingredients'}
					class="flex h-6 w-6 shrink-0 items-center justify-center rounded text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
				>
					{#if isCollapsed}
						<ChevronRight class="h-4 w-4" />
					{:else}
						<ChevronDown class="h-4 w-4" />
					{/if}
				</button>
			{:else}
				<span class="inline-block h-6 w-6 shrink-0"></span>
			{/if}

			<!-- Done Checkbox -->
			<label class="bdo-checkbox-label flex min-w-0 flex-1 cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					checked={isDone}
					onchange={() => onToggleDone(node)}
					class="bdo-checkbox h-4 w-4 shrink-0 cursor-pointer rounded"
				/>
				<span class="bdo-checkbox-box flex min-w-0 flex-1 items-center gap-2">
					{#if node.icon}
						<img
							src={getItemIconUrl(node.icon)}
							alt=""
							width="26"
							height="26"
							loading="lazy"
							class="h-6.5 w-6.5 shrink-0 rounded border {grade.border} bg-zinc-900 object-contain"
						/>
					{/if}
					<span class="min-w-0 flex-1 truncate text-xs sm:text-sm">
						<span
							class="font-mono {isDone ? 'text-zinc-500' : 'text-zinc-400'}"
							title={`Exact proc-adjusted: ${formatQty(node.scaledQuantity)}`}
						>
							{formatQty(node.baseQuantity)} × {formatQty(node.parentCraftRuns)} =
							<span class="font-semibold {isDone ? 'text-zinc-500' : 'text-amber-300'}">
								{formatCeilQty(node.scaledQuantity)}
							</span>
						</span>
						<span class="ml-1.5 font-medium {isDone ? 'text-zinc-400 line-through' : grade.text}">
							{node.name}
						</span>
					</span>
				</span>
			</label>

			<!-- Right-side controls -->
			<div class="flex flex-wrap items-center gap-1.5">
				{#if node.groupOptions && node.groupOptions.length > 1}
					<select
						aria-label={`Choose material for ${node.name}`}
						value={node.selectedGroupItemId}
						onchange={(e) => onSelectGroupItem(node.nodePath, Number(e.currentTarget.value))}
						class="max-w-[160px] rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[11px] text-zinc-200 focus:border-amber-400 focus:outline-none"
					>
						{#each node.groupOptions as opt (opt.itemId)}
							<option value={opt.itemId}>
								{opt.name} (1:{opt.value})
							</option>
						{/each}
					</select>
				{/if}

				{#if node.isCraftable && node.depth > 0}
					<button
						type="button"
						onclick={() => onToggleBuy(node.nodePath)}
						title={node.isBoughtInstead
							? 'Currently marked as Buy/Have (sub-tree skipped). Click to Craft instead.'
							: 'Currently Crafting. Click to Buy/Have instead and skip sub-ingredients.'}
						class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium transition {node.isBoughtInstead
							? 'border-sky-400/50 bg-sky-500/15 text-sky-300'
							: 'border-zinc-700/80 bg-zinc-800/70 text-zinc-300 hover:border-zinc-600'}"
					>
						{#if node.isBoughtInstead}
							<ShoppingBag class="h-3 w-3" />
							Buy
						{:else}
							<Hammer class="h-3 w-3" />
							Craft
						{/if}
					</button>
				{/if}

				{#if node.isCraftable && !node.isBoughtInstead}
					<span
						class="rounded border px-1.5 py-0.5 text-[10px] {getMethodBadgeClass(
							node.processingType,
							node.lifeskillType
						)}"
					>
						{formatMethodLabel(node.processingType, node.lifeskillType)}
					</span>
				{/if}
			</div>
		</div>

		{#if hasChildren && !isCollapsed}
			<ul class="mt-1 ml-4 space-y-1 border-l border-zinc-800/90 pl-3 sm:ml-6">
				{#each node.children as child (child.nodePath)}
					<TreeNodeRow
						node={child}
						{donePaths}
						{collapsedPaths}
						{hideDone}
						{cascadeChildren}
						{onToggleDone}
						{onToggleCollapse}
						{onToggleBuy}
						{onSelectGroupItem}
					/>
				{/each}
			</ul>
		{/if}
	</li>
{/if}
