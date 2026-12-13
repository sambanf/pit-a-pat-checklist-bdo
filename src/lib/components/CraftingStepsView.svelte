<script lang="ts">
	import { CheckCheck, Eye, EyeOff, Layers, RotateCcw } from 'lucide-svelte';
	import type { AggregatedCraftStep } from '$lib/types';
	import {
		formatCeilQty,
		formatMethodLabel,
		formatQty,
		getGradeClasses,
		getItemIconUrl,
		getMethodBadgeClass
	} from '$lib/bdo-helpers';

	interface Props {
		steps: AggregatedCraftStep[];
		doneStepKeys: Set<string>;
		onToggle: (stepRecipeKey: string) => void;
		onSetAll: (stepRecipeKeys: string[], done: boolean) => void;
	}

	let { steps, doneStepKeys, onToggle, onSetAll }: Props = $props();

	let hideDone = $state(false);

	const tiers = $derived.by(() => {
		const map = new Map<number, AggregatedCraftStep[]>();
		for (const step of steps) {
			const list = map.get(step.tier);
			if (list) list.push(step);
			else map.set(step.tier, [step]);
		}
		return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
	});

	const maxTier = $derived(tiers.length > 0 ? tiers[tiers.length - 1][0] : 1);
	const totalDone = $derived(steps.filter((s) => doneStepKeys.has(s.recipeKey)).length);
</script>

<div class="space-y-4">
	<!-- Controls -->
	<div class="flex flex-wrap items-center justify-between gap-2">
		<p class="text-xs text-zinc-400">
			Craft from <strong class="text-zinc-200">Tier 1 (Base)</strong> up to
			<strong class="text-amber-300">Tier {maxTier} (Final)</strong>. Duplicate sub-crafts are combined into a single step.
		</p>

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
				onclick={() => onSetAll(steps.map((s) => s.recipeKey), true)}
				class="inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
			>
				<CheckCheck class="h-3.5 w-3.5 text-emerald-400" />
				All Done
			</button>

			{#if totalDone > 0}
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

	<!-- Tiers -->
	{#each tiers as [tierNum, tierSteps] (tierNum)}
		{@const tierDone = tierSteps.filter((s) => doneStepKeys.has(s.recipeKey)).length}
		{@const visibleSteps = hideDone
			? tierSteps.filter((s) => !doneStepKeys.has(s.recipeKey))
			: tierSteps}
		{@const isFinalTier = tierNum === maxTier}

		{#if visibleSteps.length > 0 || !hideDone}
			<section class="space-y-2 rounded-xl border border-zinc-800/90 bg-[#0d0f14]/60 p-3.5">
				<div class="flex items-center justify-between gap-2">
					<div class="flex items-center gap-2">
						<span
							class="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold {isFinalTier
								? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
								: 'bg-zinc-800 text-zinc-200'}"
						>
							<Layers class="h-3 w-3" />
							{isFinalTier ? `Tier ${tierNum} — Final Product` : `Tier ${tierNum}`}
						</span>
						<span class="text-xs text-zinc-500">
							{tierDone} / {tierSteps.length} done
						</span>
					</div>
					{#if tierDone === tierSteps.length}
						<span class="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
							Tier Complete
						</span>
					{/if}
				</div>

				<div class="space-y-2">
					{#each visibleSteps as step (step.recipeKey)}
						{@const isDone = doneStepKeys.has(step.recipeKey)}
						{@const grade = getGradeClasses(step.grade)}
						<div
							class="rounded-lg border p-3 transition {isDone
								? 'border-emerald-500/30 bg-emerald-950/20 opacity-65'
								: 'border-zinc-800 bg-[#13161f] hover:border-zinc-700'}"
						>
							<label class="bdo-checkbox-label flex cursor-pointer items-start gap-3">
								<input
									type="checkbox"
									checked={isDone}
									onchange={() => onToggle(step.recipeKey)}
									class="bdo-checkbox mt-1 h-4 w-4 shrink-0 cursor-pointer rounded"
								/>
								<span class="bdo-checkbox-box flex min-w-0 flex-1 flex-col gap-2">
									<span class="flex flex-wrap items-center justify-between gap-2">
										<span class="flex min-w-0 items-center gap-2.5">
											{#if step.icon}
												<img
													src={getItemIconUrl(step.icon)}
													alt=""
													width="32"
													height="32"
													loading="lazy"
													class="h-8 w-8 shrink-0 rounded-md border {grade.border} bg-zinc-900 object-contain"
												/>
											{/if}
											<span class="min-w-0">
												<span
													class="block text-sm font-semibold {isDone
														? 'text-zinc-400 line-through'
														: grade.text}"
												>
													{step.name}
												</span>
												<span class="mt-0.5 flex flex-wrap items-center gap-1.5">
													<span
														class="inline-block rounded border px-1.5 py-0 text-[10px] leading-4 {getMethodBadgeClass(
															step.processingType,
															step.lifeskillType
														)}"
													>
														{formatMethodLabel(step.processingType, step.lifeskillType)}
													</span>
													<span class="text-[11px] text-zinc-400">
														~<strong class="text-zinc-200">{formatCeilQty(step.totalCraftRuns)}</strong> crafts
														→ <strong class="text-amber-300">×{formatCeilQty(step.totalOutputQty)}</strong>
													</span>
												</span>
											</span>
										</span>

										<span
											class="rounded-full px-2 py-0.5 text-[11px] font-semibold {isDone
												? 'bg-emerald-500/15 text-emerald-400'
												: 'bg-zinc-800 text-zinc-400'}"
										>
											{isDone ? 'Done' : 'Not done'}
										</span>
									</span>

									<!-- Direct ingredients for this craft step -->
									<span class="flex flex-wrap gap-1.5 pt-0.5">
										{#each step.ingredients as ing (ing.itemId)}
											{@const ingGrade = getGradeClasses(ing.grade)}
											<span
												class="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#0d0f14]/90 px-2 py-1 text-[11px]"
												title={`Exact: ${formatQty(ing.quantity)}`}
											>
												{#if ing.icon}
													<img
														src={getItemIconUrl(ing.icon)}
														alt=""
														width="16"
														height="16"
														loading="lazy"
														class="h-4 w-4 rounded-sm object-contain"
													/>
												{/if}
												<span class="font-mono font-semibold text-amber-300">
													{formatCeilQty(ing.quantity)}×
												</span>
												<span class={ingGrade.text}>{ing.name}</span>
											</span>
										{/each}
									</span>
								</span>
							</label>
						</div>
					{/each}
				</div>
			</section>
		{/if}
	{/each}

	{#if hideDone && totalDone === steps.length && steps.length > 0}
		<div class="rounded-xl border border-emerald-500/30 bg-emerald-950/20 py-10 text-center">
			<p class="text-sm font-medium text-emerald-400">All crafting steps are marked Done!</p>
		</div>
	{/if}
</div>
