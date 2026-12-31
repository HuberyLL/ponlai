// Those that the book tells of as tigers and leopards. Were they told by their size alone they would be one tiger eleven times over,
// so each has its own build here, and its own way of going, after what is said of it.
import type { BeastBuild } from '../../../packages/beasts/index.ts';

export const TIGERS = {
	// the west: long, light in the flank and high in the neck, as the tiles of Han have it; it strides
	baihu: {
		size: 3, bears: 'august', rears: 8, bows: 10,
		hips: { long: 1.2, wide: 0.86, deep: 0.8 }, chest: { long: 1.14, deep: 1.02 }, neck: { long: 1.3, wide: 0.95, deep: 0.95 }, head: 0.98,
		fore: { long: 1.08 }, hind: { long: 1.06 }, tail: { long: 1.6, wide: 1.15, deep: 1.15 },
		goes: { stride: 1.08, lift: 0.9, bounce: 0.8, sway: 1.15, nods: 0.7 },
	},
	// "as an ox, haired as a hedgehog": all of it is in front, and its head is carried low
	qiongqi: {
		size: 2.2, bears: 'fierce', rears: - 12, bows: 2, wings: 1.15,
		hips: { long: 0.92, wide: 0.9, deep: 0.82 }, chest: { wide: 1.3, deep: 1.3 }, neck: { long: 0.9, wide: 1.3, deep: 1.3 }, head: 1.12,
		fore: { long: 1.02, thick: 1.3, shank: 1.1 }, hind: { long: 0.9 },
		goes: { stride: 0.95, lift: 0.85, bounce: 1.1, sway: 0.9, nods: 1.3 },
	},
	// a tiger's feet, a boar's tusks, a tail eighteen feet long; what cannot be taught: it slouches
	taowu: {
		size: 2.1, bears: 'fierce', rears: - 14, bows: - 6,
		hips: { deep: 0.88 }, chest: { long: 1.05, wide: 1.3, deep: 1.12 }, neck: { long: 0.8, wide: 1.3, deep: 1.3 }, head: 1.24,
		fore: { long: 0.88, thick: 1.2, shank: 1.2 }, hind: { long: 0.74, thick: 1.1 }, feet: 1.2,
		goes: { stride: 0.9, stands: 1.06, sway: 1.5, nods: 1.4 },
	},
	// "a body as large as a tiger's, nine heads; it stands on Kunlun and faces the east": upright as a gate
	kaiming: {
		size: 3.1, bears: 'august', rears: 18, bows: 14,
		hips: { long: 0.86, deep: 0.84 }, chest: { long: 0.92, wide: 1.2, deep: 1.1 }, neck: { long: 1.15 }, head: 1,
		fore: { long: 1.26, thick: 1.1 }, hind: { long: 1.12 }, feet: 1.1,
		goes: { stride: 0.95, lift: 1.15, bounce: 0.6, sway: 0.7, nods: 0.4, speeds: [ 0.8, 0.9, 0.9 ] },
	},
	// "a tiger's body and nine tails, a tiger's claws; it has the nine parts of heaven in its care": the heaviest of them, and slow
	luwu: {
		size: 3.4, bears: 'august', rears: 8, bows: 12,
		hips: { long: 1.04, wide: 1.12, deep: 0.94 }, chest: { long: 1.06, wide: 1.3, deep: 1.16 }, neck: { long: 1.05, wide: 1.25, deep: 1.2 }, head: 1.08,
		fore: { long: 1.02, thick: 1.22, shank: 1.25 }, hind: { long: 0.98, thick: 1.15, shank: 1.15 }, feet: 1.3,
		goes: { lift: 0.95, bounce: 0.75, sway: 1.25, nods: 0.7, speeds: [ 0.8, 0.9, 0.95 ] },
	},
	// "eight heads, eight feet, eight tails": the lord of the waters is long, for the feet to have room under it
	tianwu: {
		size: 3.2, bears: 'uncanny', rears: 4, bows: 4,
		hips: { long: 1.42, deep: 0.86 }, chest: { long: 1.3, deep: 1.02 },
		fore: { long: 0.95 }, hind: { long: 0.92 },
		goes: { stride: 1.05, bounce: 0.6, sway: 1.3, nods: 0.5 },
	},
	// "as large as a tiger, its tail longer than its body; who rides it goes a thousand li a day": a courser
	zouwu: {
		size: 2, bears: 'gentle', rears: 10, bows: 10,
		hips: { long: 1.08, wide: 0.74, deep: 0.68 }, chest: { long: 1.08, wide: 0.84 }, neck: { long: 1.25, wide: 0.82, deep: 0.82 }, head: 0.86,
		fore: { long: 1.26, thick: 0.86, shank: 0.82 }, hind: { long: 1.28, thick: 0.92, shank: 0.82 }, feet: 0.88, tail: { long: 1.1 },
		goes: { stride: 1.22, lift: 1.12, stands: 0.93, bounce: 1.15, speeds: [ 1.2, 1.3, 1.5 ] },
	},
	// "as a red leopard, five tails and one horn, its voice as stones struck together": proud and high on its legs
	zheng: {
		size: 1.7, bears: 'august', rears: 14, bows: 10,
		hips: { long: 1.04, wide: 0.86, deep: 0.8 }, chest: { long: 1.04, deep: 1.02 }, neck: { long: 1.2 }, head: 0.98,
		fore: { long: 1.16 }, hind: { long: 1.12 },
		goes: { stride: 1.08, lift: 1.2, bounce: 0.9, nods: 0.7 },
	},
	// "as a leopard, and good at lying hidden": low, thick in the tail, on feet like snowshoes
	mengji: {
		size: 1.6, bears: 'uncanny', rears: - 8, bows: - 6,
		hips: { long: 1.14, deep: 0.8 }, chest: { long: 1.1, deep: 0.84 }, neck: { long: 1.05 }, head: 0.96,
		fore: { long: 0.84, shank: 1.2 }, hind: { long: 0.84, shank: 1.2 }, feet: 1.4, tail: { long: 1.35, wide: 1.4, deep: 1.4 },
		goes: { lift: 0.75, stands: 1.06, bounce: 0.5, sway: 1.2, nods: 0.4, speeds: [ 0.75, 1, 1.1 ] },
	},
	// "a tiger's body, its voice an infant's; it eats men": out of the water, gaunt, long in the neck and leg
	mafu: {
		size: 1.7, bears: 'uncanny', rears: 14, bows: 4,
		hips: { long: 1.12, wide: 0.68, deep: 0.62 }, chest: { long: 1.1, wide: 0.74, deep: 0.8 }, neck: { long: 1.55, wide: 0.74, deep: 0.7 }, head: 1,
		fore: { long: 1.24, thick: 0.88, shank: 0.86 }, hind: { long: 1.1, thick: 0.86, shank: 0.86 }, feet: 1.25, tail: { long: 1.3, wide: 0.8, deep: 0.8 },
		goes: { stride: 1.12, lift: 1.2, bounce: 0.7, sway: 1.3, nods: 0.6, speeds: [ 0.85, 1, 1 ] },
	},
	// "as a tiger with an ox's tail, its voice a dog's bark; it eats men": short, all jaw and shoulder
	zhi: {
		size: 1.55, bears: 'fierce', rears: - 2, bows: 2,
		hips: { long: 0.74, deep: 0.84 }, chest: { long: 0.82, wide: 1.3, deep: 1.04 }, neck: { long: 0.88, wide: 1.3, deep: 1.3 }, head: 1.28,
		fore: { long: 0.92, thick: 1.17, shank: 1.17 }, hind: { long: 0.84, thick: 1.1 }, feet: 1.18,
		goes: { stride: 0.8, bounce: 1.3, lift: 0.9, nods: 1.3 },
	},
} satisfies Record<string, BeastBuild>;
