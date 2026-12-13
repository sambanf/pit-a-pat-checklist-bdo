<script lang="ts">
	import { CheckCheck, Eye, EyeOff, RotateCcw, Search } from 'lucide-svelte';
	import type { AggregatedRawMaterial } from '$lib/types';
	import { formatCeilQty, formatQty, getGradeClasses, getItemIconUrl } from '$lib/bdo-helpers';

	interface Props {
		materials: AggregatedRawMaterial[];
		doneIds: Set<number>;
		onToggle: (itemId: number) => void;
		onSetAll: (itemIds: number[], done: boolean) => void;
	}

	let { materials, doneIds, onToggle, onSetAll }: Props = $props();

	let filterText = $state('');
	let hideDone = $state(false);

	const doneCount = $derived(materials.filter((m) => doneIds.has(m.itemId)).length);
	const filtered = $derived.by(() => {
		const q = filterText.trim().toLowerCase();
		return materials.filter((m) => {
			if (hideDone && doneIds.has(m.itemId)) return false;
			if (q && !m.name.toLowerCase().includes(q)) return false;
			return true;
		});
	});
</script>

<div class="space-y-3">
	<!-- Controls -->
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="relative min-w-[200px] flex-1">
			<Search class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
			<input
				type="search"
				bind:value={filterText}
				placeholder="Filter raw materials..."
				class="w-full rounded-lg border border-zinc-700/80 bg-[#0d0f14] py-1.5 pr-3 pl-8 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-400/70 focus:outline-none"
			/>
		</div>

		<div class="flex flex-wrap items-center gap-1.5">
			<button
				type="button"
				onclick={() => (hideDone = !hideDone)}
				class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition {hideDone
					? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
					: 'border-zinc-700/80 bg-zinc-800/60 text-zinc-300 hover:bg-zinc-800'}"
			>
				{#if hideDone}
					<Eye class="h-3.5 w-3.5" />
					Showing Not Done
				{:else}
					<EyeOff class="h-3.5 w-3.5" />
					Hide Done
				{/if}
			</button>

			<button
				type="button"
				onclick={() => onSetAll(materials.map((m) => m.itemId), true)}
				class="inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
			>
				<CheckCheck class="h-3.5 w-3.5 text-emerald-400" />
				All Done
			</button>

			{#if doneCount > 0}
				<button
					type="button"
					onclick={() => onSetAll([], false)}
					class="inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
				>
					<RotateCcw class="h-3.5 w-3.5 text-zinc-400" />
					Clear
				</button>
			{/if}
		</div>
	</div>

	<!-- Materials Grid -->
	<div class="grid grid-cols-1 gap-2 md:grid-cols-2">
		{#each filtered as mat, idx (mat.itemId)}
			{@const isDone = doneIds.has(mat.itemId)}
			{@const grade = getGradeClasses(mat.grade)}
			<label
				class="{idx >= 16 ? 'deferred-row' : ''} bdo-checkbox-label flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition {isDone
					? 'border-emerald-500/30 bg-emerald-950/20 opacity-65'
					: 'border-zinc-800 bg-[#0d0f14]/80 hover:border-zinc-700'}"
			>
				<input
					type="checkbox"
					checked={isDone}
					onchange={() => onToggle(mat.itemId)}
					class="bdo-checkbox h-4 w-4 shrink-0 cursor-pointer rounded"
				/>
				<span class="bdo-checkbox-box flex min-w-0 flex-1 items-center gap-2.5">
					{#if mat.icon}
						<img
							src={getItemIconUrl(mat.icon)}
							alt=""
							width="32"
							height="32"
							loading="lazy"
							class="h-8 w-8 shrink-0 rounded-md border {grade.border} bg-zinc-900 object-contain"
						/>
					{/if}
					<span class="min-w-0 flex-1">
						<span
							class="block truncate text-sm font-medium {isDone
								? 'text-zinc-400 line-through'
								: grade.text}"
						>
							{mat.name}
						</span>
						<span class="block text-[11px] text-zinc-500">
							{#if isDone}
								<span class="text-emerald-400">Done</span>
							{:else}
								<span>Not done yet</span>
							{/if}
							{#if mat.buyPrice}
								· ~{mat.buyPrice.toLocaleString()} silver ea
							{/if}
						</span>
					</span>
					<span class="shrink-0 text-right">
						<span
							class="block font-mono text-sm font-bold {isDone ? 'text-zinc-500' : 'text-amber-300'}"
							title={`Exact proc-adjusted: ${formatQty(mat.totalQuantity)}`}
						>
							×{formatCeilQty(mat.totalQuantity)}
						</span>
						{#if Math.abs(mat.totalQuantity - Math.ceil(mat.totalQuantity)) > 0.01}
							<span class="block font-mono text-[10px] text-zinc-500">
								({formatQty(mat.totalQuantity)})
							</span>
						{/if}
					</span>
				</span>
			</label>
		{/each}
	</div>

	{#if filtered.length === 0}
		<div class="rounded-xl border border-zinc-800/80 bg-[#0d0f14]/60 py-10 text-center">
			{#if hideDone && doneCount === materials.length && materials.length > 0}
				<p class="text-sm font-medium text-emerald-400">All raw materials are marked Done!</p>
			{:else}
				<p class="text-sm text-zinc-500">No materials match your filter.</p>
			{/if}
		</div>
	{/if}
</div>
