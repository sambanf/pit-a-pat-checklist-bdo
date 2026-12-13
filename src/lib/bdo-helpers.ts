export function getItemIconUrl(iconPath?: string): string {
	if (!iconPath) return '';
	if (iconPath.startsWith('http://') || iconPath.startsWith('https://')) {
		return iconPath;
	}
	const normalized = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;
	return `https://cdn.questlog.gg/black-desert${normalized}`;
}

export function getGradeClasses(grade = 0): {
	border: string;
	text: string;
	bg: string;
} {
	switch (grade) {
		case 1:
			return {
				border: 'border-emerald-500/70',
				text: 'text-emerald-400',
				bg: 'bg-emerald-500/10'
			};
		case 2:
			return {
				border: 'border-sky-400/70',
				text: 'text-sky-400',
				bg: 'bg-sky-400/10'
			};
		case 3:
			return {
				border: 'border-amber-400/80',
				text: 'text-amber-300',
				bg: 'bg-amber-400/10'
			};
		case 4:
			return {
				border: 'border-orange-500/80',
				text: 'text-orange-400',
				bg: 'bg-orange-500/10'
			};
		default:
			return {
				border: 'border-zinc-600/80',
				text: 'text-zinc-200',
				bg: 'bg-zinc-700/20'
			};
	}
}

export function formatMethodLabel(processingType?: string, lifeskillType?: string): string {
	const raw = processingType || lifeskillType || 'craft';
	return raw
		.split('_')
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
}

export function getMethodBadgeClass(processingType?: string, lifeskillType?: string): string {
	const key = (processingType || lifeskillType || '').toLowerCase();
	if (key.includes('alchemy')) {
		return 'bg-purple-500/15 text-purple-300 border-purple-500/30';
	}
	if (key.includes('cooking')) {
		return 'bg-orange-500/15 text-orange-300 border-orange-500/30';
	}
	if (key.includes('filtering') || key.includes('shaking') || key.includes('drying') || key.includes('heating') || key.includes('grinding') || key.includes('chopping')) {
		return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
	}
	return 'bg-zinc-700/40 text-zinc-300 border-zinc-600/40';
}

export function formatQty(n: number): string {
	if (!Number.isFinite(n)) return '0';
	const rounded = Math.round(n * 100) / 100;
	if (Math.abs(rounded - Math.round(rounded)) < 0.001) {
		return Math.round(rounded).toLocaleString();
	}
	return rounded.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function formatCeilQty(n: number): string {
	if (!Number.isFinite(n)) return '0';
	return Math.ceil(n - 1e-9).toLocaleString();
}

/**
 * Extracts a bdolytics recipeKey (e.g. "1407:d08c075d84ae") from a full URL or raw key string.
 */
export function parseBdolyticsRecipeKey(input: string): string | null {
	const trimmed = input.trim();
	if (!trimmed) return null;

	// Direct key format: digits:hex
	const directMatch = trimmed.match(/^(\d+:[a-fA-F0-9]+)$/);
	if (directMatch) return directMatch[1];

	// URL format: .../crafting/1407:d08c075d84ae
	const urlMatch = trimmed.match(/\/crafting\/(\d+:[a-fA-F0-9]+)/i);
	if (urlMatch) return urlMatch[1];

	return null;
}

export function getBdolyticsRecipeUrl(recipeKey: string): string {
	return `https://bdolytics.com/en/crafting/${recipeKey}`;
}
