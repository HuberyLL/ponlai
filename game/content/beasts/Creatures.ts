// The animals of the Shan Hai Jing that fill a world of legend: how each is built over the model that its body was made from, how it bears
// itself ( packages/beasts/Bearing.ts ), where it lives, and how many of them go together. The great beasts, of which there is one each,
// are in Builds.ts.
//
// The book says of most what they are like: "as a horse", "as a hare", "as a magpie", and that is how large they are. Larger than that are
// only those that eat men or whom a whole land fears; so a wood has much in it that is small, and what is large in it is to be feared.
// `size` 1 of one on four legs is as large as a tiger, of a bird as a crane, of a fish two metres from its nose to the root of its tail.
import type { BeastBuild } from '../../../packages/beasts/index.ts';
import { TIGERS } from './Tigers.ts';

export interface CreatureCard {
	build: BeastBuild;
	/** where it is at home: in woods, on open grass, on stony slopes, by the water, in it, or in the air over it */
	lives: 'wood' | 'grass' | 'hill' | 'shore' | 'sea' | 'over the sea';
	/** how many go together, at least and at most */
	together: readonly [ number, number ];
}

/** What stands on a wolf's body: the model's legs are a small dog's, and its tail would drag. */
const HOUND = { fore: { long: 1.18 }, hind: { long: 1.14 }, tail: { long: 0.8 } } as const;
/** and on a sheep's: a wild one stands higher, and has its head up, where the model grazes */
const RAM = { rears: 72, bows: 4, fore: { long: 1.14 }, hind: { long: 1.12 } } as const;
/** and on a peacock's, whose neck and train are too long for a pheasant and a cock */
const FOWL = { neck: { long: 0.48, wide: 1.2, deep: 1.2 }, tail: { long: 0.62 } } as const;

export const CREATURES: Readonly<Record<string, CreatureCard>> = {
	// --- on its belly
	// "it eats elephants, and gives up the bones after three years"
	bashe: { build: { size: 36, bears: 'massive', head: 1.3 }, lives: 'shore', together: [ 1, 1 ] },
	// "as a snake with four wings, its voice as chimes of stone; where it is seen the land is dry"
	mingshe: { build: { size: 2.8, bears: 'uncanny', head: 1.3, wings: 1.1 }, lives: 'shore', together: [ 1, 1 ] },
	// a snake with four wings, six eyes and three feet; where it is seen there is fear
	suanyu: { build: { size: 2.3, bears: 'uncanny', head: 1.4, wings: 1.15 }, lives: 'hill', together: [ 1, 1 ] },
	// "as thick as a hub and as long as a shaft, in purple with red caps, a head at either end; a lord who eats of it rules all others"
	yanwei: { build: { size: 2.1, bears: 'august', head: 1.15, hips: { wide: 1.3, deep: 1.3 }, chest: { wide: 1.3, deep: 1.3 } }, lives: 'grass', together: [ 1, 1 ] },
	// --- on four legs
	// a turtle with a bird's bill and a viper's tail, its voice as wood split
	xuangui: { build: { size: 1.5, bears: 'gentle' }, lives: 'shore', together: [ 1, 2 ] },
	zouwu: { build: TIGERS.zouwu, lives: 'wood', together: [ 1, 1 ] },
	// "as a white horse with a black tail, one horn, a tiger's teeth and claws, its voice as drums; it eats tigers": a war horse
	bo: { build: { size: 1.7, bears: 'fierce', rears: 2, bows: 10, hips: { wide: 1.08 }, chest: { wide: 1.25, deep: 1.14 }, neck: { long: 1.02, wide: 1.22, deep: 1.16 }, head: 1.04, fore: { thick: 1.15, shank: 1.15 }, hind: { thick: 1.12, shank: 1.12 }, goes: { lift: 1.2, stride: 1.05 } }, lives: 'grass', together: [ 1, 2 ] },
	// "a white horse with a red mane and eyes as gold; who rides it lives a thousand years": fine in the leg, its neck a swan's
	jiliang: { build: { size: 1.4, bears: 'gentle', rears: 20, bows: 24, hips: { deep: 0.92 }, chest: { deep: 0.94 }, neck: { long: 1.18, wide: 0.88, deep: 0.92 }, head: 0.94, fore: { long: 1.1, shank: 0.88 }, hind: { long: 1.09, shank: 0.88 } }, lives: 'grass', together: [ 2, 5 ] },
	// a horse with a bird's wings and a snake's tail; it likes to lift men up
	shuhu: { build: { size: 1.6, bears: 'uncanny', rears: 6, bows: 2, neck: { long: 1.1 }, chest: { wide: 1.1 }, wings: 1.35, tail: { long: 1.2 } }, lives: 'hill', together: [ 1, 2 ] },
	// "as a leopard, long of tail, one eye; it likes to roar, and as it goes it has its tail in its mouth"
	zhujian: { build: { size: 1.75, bears: 'uncanny', hips: { long: 1.08, deep: 0.88 }, chest: { wide: 1.1 }, neck: { long: 1.1 }, head: 1.14, tail: { long: 1.3 } }, lives: 'hill', together: [ 1, 1 ] },
	zhi: { build: TIGERS.zhi, lives: 'wood', together: [ 1, 2 ] },
	mafu: { build: TIGERS.mafu, lives: 'shore', together: [ 1, 1 ] },
	// "as a hound in a leopard's spots, with an ox's horns; where it is seen the harvest is great": the hound of the Queen Mother's mountain
	jiao: { build: { ...HOUND, size: 1.25, bears: 'gentle', rears: 10, chest: { deep: 1.06 }, fore: { long: 1.26 }, hind: { long: 1.22 } }, lives: 'grass', together: [ 1, 3 ] },
	// "as a hound, six feet": long and low, for all of them to have room
	congcong: { build: { ...HOUND, size: 1, bears: 'nimble', hips: { long: 1.14 }, chest: { long: 1.12 }, fore: { long: 1.04 }, hind: { long: 1.02 } }, lives: 'wood', together: [ 1, 3 ] },
	// "as a wild cat, one eye and three tails, its voice drowns a hundred others"
	huan: { build: { size: 1, bears: 'uncanny', chest: { wide: 1.1 }, head: 1.18, fore: { long: 1.08 }, hind: { long: 1.06 }, tail: { long: 1.25 } }, lives: 'hill', together: [ 1, 2 ] },
	// a wild cat with a white tail and a mane; who keeps it has no sorrow
	feifei: { build: { size: 0.8, bears: 'gentle', head: 1.08, tail: { long: 1.25, wide: 1.2, deep: 1.2 } }, lives: 'hill', together: [ 1, 3 ] },
	// "as a horse, its one horn as a whetstone; it keeps fire away": a wild ass's build
	huanshu: { build: { size: 1.2, bears: 'nimble', rears: 0, bows: 4, chest: { deep: 1.05 }, neck: { long: 0.88, wide: 1.12, deep: 1.1 }, head: 1.12, fore: { long: 0.93 }, hind: { long: 0.93 } }, lives: 'grass', together: [ 2, 6 ] },
	// "as a fox, horns on its back; who rides it lives two thousand years": a fox as large as a horse
	chenghuang: { build: { size: 2.2, bears: 'gentle', rears: 2, chest: { deep: 1.05 }, neck: { long: 1.12 }, head: 0.94, fore: { long: 1.12 }, hind: { long: 1.1 } }, lives: 'grass', together: [ 1, 2 ] },
	// "as a white deer with four horns; where it is seen there is a flood": on stilts, as a heron in the water
	fuzhu: { build: { size: 1.65, bears: 'uncanny', rears: 4, bows: 6, hips: { wide: 0.92, deep: 0.88 }, chest: { wide: 0.92, deep: 0.92 }, neck: { long: 1.2, wide: 0.9, deep: 0.9 }, head: 0.94, fore: { long: 1.24, shank: 0.85 }, hind: { long: 1.22, shank: 0.85 }, goes: { lift: 1.5, stride: 1.02, bounce: 0.5 } }, lives: 'shore', together: [ 1, 4 ] },
	zheng: { build: TIGERS.zheng, lives: 'hill', together: [ 1, 1 ] },
	mengji: { build: TIGERS.mengji, lives: 'hill', together: [ 1, 1 ] },
	// "as a fox with the fins of a fish; where it is seen a land is afraid"
	zhuru: { build: { size: 0.65, bears: 'uncanny', hips: { long: 1.1, deep: 0.9 }, chest: { long: 1.06 }, fore: { long: 0.94 }, hind: { long: 0.94 }, tail: { long: 1.2 } }, lives: 'shore', together: [ 1, 2 ] },
	// "as an ox, black, with one horn": a wall that walks
	si: { build: { size: 2, bears: 'massive', rears: - 10, bows: 4, hips: { wide: 1.1, deep: 1.02 }, chest: { wide: 1.25, deep: 1.18 }, neck: { long: 0.92, wide: 1.25, deep: 1.2 }, head: 1.08, fore: { long: 0.95, thick: 1.2, shank: 1.15 }, hind: { long: 0.93, thick: 1.12 } }, lives: 'grass', together: [ 2, 5 ] },
	// the largest of all oxen, some thousand pounds of meat to one
	kuiniu: { build: { size: 2.7, bears: 'massive', rears: - 4, chest: { wide: 1.2, deep: 1.16 }, neck: { wide: 1.2, deep: 1.15 }, fore: { long: 1.04, thick: 1.1 } }, lives: 'grass', together: [ 2, 5 ] },
	// "as an ox with four horns, a man's eyes and a boar's ears, its voice as a crying goose; it eats men": all shoulder, and quick
	zhuhuai: { build: { size: 1.75, bears: 'fierce', rears: - 14, bows: - 4, hips: { wide: 0.88, deep: 0.84 }, chest: { wide: 1.25, deep: 1.22 }, neck: { long: 0.95, wide: 1.2, deep: 1.2 }, head: 1.12, fore: { long: 1.06 }, hind: { long: 0.95 } }, lives: 'hill', together: [ 1, 2 ] },
	// "as an ox, dark, its voice an infant's; it eats men"
	xiqu: { build: { size: 1.8, bears: 'fierce', rears: - 8, chest: { wide: 1.2, deep: 1.1 }, head: 1.1, fore: { long: 1.05 } }, lives: 'wood', together: [ 1, 2 ] },
	// "a fish as an ox, a snake's tail, wings under its ribs; it is dead in winter and lives in summer"
	lu: { build: { size: 1.2, bears: 'uncanny', rears: - 8, hips: { long: 1.12, deep: 0.86 }, chest: { deep: 1.1 }, fore: { long: 0.86 }, hind: { long: 0.84 }, tail: { long: 1.4 } }, lives: 'shore', together: [ 1, 2 ] },
	// "a white ox with four horns, its hair as a straw cloak put on; it eats men"
	aoyin: { build: { size: 2.1, bears: 'fierce', rears: - 10, bows: - 2, chest: { wide: 1.2, deep: 1.15 }, neck: { wide: 1.15 }, head: 1.06, fore: { long: 1.05 } }, lives: 'hill', together: [ 1, 2 ] },
	// "as an ox, white of head, one eye, a snake's tail; where it goes through water that dries, through grass that dies": a carcass on its feet
	fei: { build: { size: 2.5, bears: 'uncanny', rears: - 20, bows: - 8, hips: { long: 1.06, wide: 0.84, deep: 0.8 }, chest: { wide: 0.9, deep: 0.95 }, neck: { long: 1.22, wide: 0.9, deep: 0.88 }, head: 1.08, fore: { long: 1.12, thick: 0.9, shank: 0.88 }, hind: { long: 1.08, thick: 0.9, shank: 0.88 }, tail: { long: 1.1, wide: 0.8, deep: 0.8 } }, lives: 'hill', together: [ 1, 1 ] },
	maoniu: { build: { size: 1.35, bears: 'massive', rears: - 8, fore: { long: 0.92 }, hind: { long: 0.92 } }, lives: 'grass', together: [ 4, 9 ] },   // an ox with long hair at its four joints
	// "as a white hound with a black head; when it sees men it flies": a greyhound
	tianma: { build: { ...HOUND, size: 1.1, bears: 'nimble', hips: { long: 1.08, wide: 0.82, deep: 0.74 }, chest: { long: 1.05, wide: 0.88, deep: 1.05 }, neck: { long: 1.18, wide: 0.86, deep: 0.86 }, head: 0.9, fore: { long: 1.38, thick: 0.92, shank: 0.85 }, hind: { long: 1.34, shank: 0.85 }, flies: true, goes: { stride: 1.15 } }, lives: 'hill', together: [ 1, 3 ] },
	// "as a wolf, red of head, a rat's eyes, its voice as a piglet's; it eats men"
	geju: { build: { ...HOUND, size: 1.75, bears: 'fierce', rears: - 14, hips: { wide: 0.86, deep: 0.8 }, chest: { wide: 1.15, deep: 1.15 }, neck: { long: 1.05, wide: 1.2, deep: 1.15 }, head: 1.14, fore: { long: 1.24 }, hind: { long: 1.1 } }, lives: 'wood', together: [ 2, 5 ] },
	// "as a pig with tusks, it calls its own name; where it is seen the harvest is great": round, and glad
	dangkang: { build: { size: 1.1, bears: 'gentle', hips: { wide: 1.16, deep: 1.08 }, chest: { wide: 1.12, deep: 1.06 }, head: 1.22, fore: { long: 0.92 }, hind: { long: 0.92 }, goes: { bounce: 1.4, lift: 1.3 } }, lives: 'grass', together: [ 2, 6 ] },
	wenlin: { build: { size: 1.45, bears: 'massive', hips: { wide: 0.9, deep: 0.86 }, chest: { wide: 1.2, deep: 1.18 }, neck: { wide: 1.2, deep: 1.18 }, fore: { long: 1.12 }, hind: { long: 1.04 } }, lives: 'wood', together: [ 1, 3 ] },   // a yellow boar with a white head and a white tail; where it is seen there is a great wind
	// "as a boar with a man's face, a yellow body and a red tail; it eats men, snakes and worms": as tall as a man at the shoulder
	heyu: { build: { size: 2.3, bears: 'fierce', rears: - 6, hips: { wide: 0.88, deep: 0.84 }, chest: { wide: 1.25, deep: 1.2 }, neck: { wide: 1.25, deep: 1.2 }, head: 1.18, fore: { long: 1.18, thick: 1.15 }, hind: { long: 1.02 } }, lives: 'wood', together: [ 1, 3 ] },
	bingfeng: { build: { size: 1.45, bears: 'uncanny', fore: { long: 0.95 }, hind: { long: 0.95 } }, lives: 'wood', together: [ 1, 2 ] },                     // "as a boar, a head before and a head behind, black"
	// "as a piglet with spurs, its voice a dog's bark; where it is seen much earth is moved"
	lili: { build: { size: 0.85, bears: 'nimble', hips: { long: 0.9 }, chest: { long: 0.9, wide: 1.12 }, head: 1.3, fore: { long: 0.92, thick: 1.22 }, hind: { long: 0.84 }, feet: 1.3 }, lives: 'hill', together: [ 2, 5 ] },
	xianyang: { build: { ...RAM, size: 1.55, bears: 'massive', chest: { wide: 1.15, deep: 1.08 } }, lives: 'hill', together: [ 3, 8 ] },                        // "as a ram with a horse's tail": six feet from nose to rump
	// "as a ram with four horns; it eats men": a ram's head at the height of a man's
	tulou: { build: { ...RAM, size: 2, bears: 'fierce', rears: 66, bows: 12, hips: { wide: 0.9, deep: 0.88 }, chest: { wide: 1.25, deep: 1.15 }, neck: { long: 1.05, wide: 1.2, deep: 1.15 }, head: 1.12, fore: { long: 1.24, thick: 1.1 }, hind: { long: 1.14 } }, lives: 'hill', together: [ 2, 4 ] },
	xibian: { build: { ...HOUND, size: 0.85, bears: 'gentle', chest: { wide: 1.05 } }, lives: 'wood', together: [ 1, 3 ] },                                      // a hound of the mountain springs; who sleeps on its hide is safe from venom
	conglong: { build: { ...RAM, size: 0.95, bears: 'nimble', fore: { long: 1.18, shank: 0.92 }, hind: { long: 1.16, shank: 0.92 } }, lives: 'hill', together: [ 3, 8 ] },   // a ram with a black head and a red mane
	boyi: { build: { ...RAM, size: 1.15, bears: 'uncanny', neck: { long: 1.12 }, fore: { long: 1.2 }, hind: { long: 1.18 }, tail: { long: 1.2 } }, lives: 'hill', together: [ 2, 5 ] },   // "as a ram, nine tails, four ears, its eyes on its back; who wears it has no fear"
	haozhi: { build: { size: 0.72, bears: 'nimble', hips: { wide: 1.22, deep: 1.1 }, chest: { wide: 1.18, deep: 1.08 }, head: 0.95, fore: { long: 0.76 }, hind: { long: 0.76 } }, lives: 'wood', together: [ 3, 7 ] },               // "as a piglet with white hair, thick as hairpins and black at the tips"
	// "as a wild cat with a white head; it keeps harm away": small, and it stands its ground
	tiangou: { build: { ...HOUND, size: 0.62, bears: 'nimble', rears: 10, chest: { wide: 1.15, deep: 1.05 }, neck: { wide: 1.15 }, head: 1.14, fore: { long: 1.06 }, hind: { long: 1.04 }, flies: true }, lives: 'hill', together: [ 1, 2 ] },
	// "as a fox with wings, its voice as a wild goose's; where it is seen the world is dry"
	bibi: { build: { size: 1.2, bears: 'uncanny', rears: 2, hips: { deep: 0.88 }, chest: { deep: 0.95 }, neck: { long: 1.12, wide: 0.9, deep: 0.9 }, fore: { long: 1.18, shank: 0.9 }, hind: { long: 1.16, shank: 0.9 }, wings: 1.45, tail: { long: 1.15 } }, lives: 'hill', together: [ 1, 2 ] },
	xingxing: { build: { size: 0.78, bears: 'nimble', head: 1.05, fore: { long: 1.06 } }, lives: 'wood', together: [ 4, 9 ] },                                   // "as a monkey with white ears, it goes bent and runs upright; it knows the name of whom it meets"
	jufu: { build: { size: 0.95, bears: 'fierce', chest: { wide: 1.2, deep: 1.08 }, fore: { long: 1.16, thick: 1.25, shank: 1.2 }, feet: 1.15, tail: { long: 1.1 } }, lives: 'hill', together: [ 2, 5 ] },   // "as an ape, its arms striped, a leopard's tail, good at throwing"
	changyou: { build: { size: 0.85, bears: 'uncanny', chest: { wide: 0.92 }, head: 1.1, fore: { long: 1.12, thick: 0.92, shank: 0.92 }, hind: { long: 1.06 } }, lives: 'shore', together: [ 2, 5 ] },    // "as a monkey with four ears, its voice as a groan; where it is seen there is a flood"
	yonghe: { build: { size: 0.95, bears: 'fierce', rears: - 2, chest: { wide: 1.12 }, head: 1.16, fore: { long: 1.06 } }, lives: 'hill', together: [ 1, 3 ] }, // "as an ape with red eyes, a red mouth and a yellow body; where it is seen there is great fear"
	huahuai: { build: { size: 1.05, bears: 'uncanny', hips: { wide: 1.1, deep: 1.08 }, chest: { wide: 1.15, deep: 1.1 }, neck: { long: 0.86, wide: 1.2, deep: 1.15 }, hind: { thick: 1.15 } }, lives: 'wood', together: [ 1, 3 ] },   // "as a man with a boar's bristles, it lives in caves and sleeps all winter; its voice is wood being hewn"
	qiuyu: { build: { size: 0.68, bears: 'nimble', head: 1.1 }, lives: 'grass', together: [ 2, 5 ] },                                                            // "as a hare with a bird's bill, an owl's eyes and a snake's tail; when it sees men it lies as if asleep"
	ershu: { build: { size: 0.52, bears: 'nimble', tail: { long: 1.25 } }, lives: 'wood', together: [ 2, 5 ] },                                                  // "as a rat with a hare's head and an elk's body, it flies by its tail"
	feishu: { build: { size: 0.6, bears: 'nimble', chest: { wide: 1.1 } }, lives: 'hill', together: [ 2, 5 ] },                                                  // "as a hare with a rat's head, it flies by the hair of its back"
	yutu: { build: { size: 0.62, bears: 'gentle', fore: { long: 1.05 } }, lives: 'grass', together: [ 2, 5 ] },                                                  // the white hare of the moon
	// --- on wings
	// "as an eagle, black with a white head, a red bill and a tiger's claws; where it is seen there is a great war": its wings a roof
	dae: { build: { size: 4.6, bears: 'fierce', chest: { wide: 1.12, deep: 1.05 }, head: 1.06, hind: { long: 1.05, thick: 1.2 }, wings: 1.08 }, lives: 'hill', together: [ 1, 1 ] },
	// "as an eagle with a horn, its voice an infant's; it eats men"
	gudiao: { build: { size: 3.6, bears: 'fierce', chest: { wide: 1.18, deep: 1.1 }, neck: { wide: 1.15, deep: 1.15 }, head: 1.22, hind: { thick: 1.25 } }, lives: 'shore', together: [ 1, 1 ] },
	// "as a cock with a white head, a rat's feet and a tiger's claws; it eats men": a running bird, taller than a man
	qique: { build: { size: 1.65, bears: 'fierce', chest: { wide: 1.12 }, neck: { long: 0.52, wide: 1.15, deep: 1.15 }, head: 1.35, hind: { long: 1.45, thick: 1.3, shank: 1.25 }, feet: 1.3, wings: 0.62, tail: { long: 0.4 } }, lives: 'grass', together: [ 1, 2 ] },
	zhuniao: { build: { size: 0.95, bears: 'uncanny', head: 1.08, hind: { long: 1.12 } }, lives: 'wood', together: [ 1, 2 ] },                                   // "as an owl with a man's hands; it calls its own name; where it is seen good men are sent away"
	yong: { build: { size: 1.7, bears: 'uncanny', head: 1.15, chest: { wide: 1.05 }, wings: 1.06 }, lives: 'wood', together: [ 1, 2 ] },                         // "as an owl with four eyes and ears; where it is seen the world is dry"
	tuofei: { build: { size: 0.85, bears: 'uncanny', head: 1.05, hind: { long: 1.2 } }, lives: 'hill', together: [ 1, 2 ] },                                     // an owl on one foot, seen in winter and asleep all summer; who wears it fears no thunder
	qizhong: { build: { size: 0.95, bears: 'uncanny', hips: { wide: 0.9 }, chest: { wide: 0.9, deep: 0.9 }, head: 1.16, hind: { long: 1.35 }, wings: 1.05 }, lives: 'hill', together: [ 1, 2 ] },   // "as an owl, one foot, a pig's tail; where it is seen there is a plague"
	// of the phoenix's kin, yellow; it rests on no tree but the parasol
	yuanchu: { build: { size: 1.35, bears: 'gentle', neck: { long: 1.08 }, tail: { long: 1.05 } }, lives: 'wood', together: [ 1, 3 ] },
	yiniao: { build: { size: 1, bears: 'gentle', neck: { long: 0.9 }, tail: { long: 0.9 } }, lives: 'over the sea', together: [ 5, 9 ] },                        // of five colours; where they fly they shade a district
	baiye: { build: { ...FOWL, size: 0.45, bears: 'nimble' }, lives: 'wood', together: [ 1, 3 ] },                                                                  // a pheasant with a white head and yellow feet
	shengyu: { build: { ...FOWL, size: 0.55, bears: 'uncanny', neck: { long: 0.62, wide: 1.1, deep: 1.1 }, tail: { long: 0.95 } }, lives: 'hill', together: [ 1, 3 ] },   // "as a long-tailed pheasant, red, it eats fish; where it is seen there is a flood"
	fuxi: { build: { ...FOWL, size: 0.45, bears: 'fierce', chest: { wide: 1.15 }, hind: { long: 1.2, thick: 1.2 }, tail: { long: 0.42 } }, lives: 'wood', together: [ 1, 3 ] },   // "as a cock, it calls its own name; where it is seen there is war": a fighting cock
	danghu: { build: { ...FOWL, size: 0.45, bears: 'nimble', head: 1.12, tail: { long: 0.5 } }, lives: 'hill', together: [ 1, 3 ] },                             // a pheasant that flies with its beard
	qitu: { build: { size: 0.72, bears: 'nimble', head: 1.05, tail: { long: 1.25 } }, lives: 'hill', together: [ 2, 5 ] },                                        // "as a crow with three heads and six tails, it likes to laugh"; who eats of it has no nightmares
	// three blue birds with red heads, that fetch the Queen Mother of the West her food: "strong, and light of foot"
	sanqing: { build: { ...FOWL, size: 1.25, bears: 'august', neck: { long: 0.7, wide: 1.1, deep: 1.1 }, hind: { long: 1.12, thick: 1.1 }, wings: 1.1, tail: { long: 0.8 } }, lives: 'hill', together: [ 3, 3 ] },
	biyi: { build: { size: 0.7, bears: 'gentle' }, lives: 'shore', together: [ 1, 3 ] },                                                                          // "as a duck, of one wing and one eye; two of them together fly"
	juju: { build: { size: 0.62, bears: 'nimble' }, lives: 'grass', together: [ 3, 8 ] },                                                                         // a crow with a white head and a blue body
	qinggeng: { build: { size: 0.46, bears: 'nimble', tail: { long: 1.25 } }, lives: 'wood', together: [ 4, 9 ] },                                                // "as a magpie, blue, with a white bill, white eyes and a white tail; it keeps plagues away"
	guanguan: { build: { size: 0.45, bears: 'nimble', chest: { wide: 1.12, deep: 1.08 } }, lives: 'wood', together: [ 4, 9 ] },                                   // "as a dove, its voice as men calling"; who wears it is not led astray
	// --- in the water, and over it
	haoyu: { build: { size: 1.7, bears: 'massive', hips: { long: 1.5, deep: 0.74 }, chest: { long: 1.3, deep: 0.94 } }, lives: 'sea', together: [ 2, 5 ] },   // a sturgeon with a red mouth and a red tail, its tail a feather's
	ranyi: { build: { size: 1.2, bears: 'uncanny', head: 1.25 }, lives: 'sea', together: [ 1, 3 ] },                                                              // "a fish's body, a snake's head, six feet, its eyes as a horse's ears"; who eats of it has no nightmares
	heluo: { build: { size: 1.1, bears: 'uncanny', head: 1.15 }, lives: 'sea', together: [ 1, 3 ] },                                                              // "one head and ten bodies, its voice a dog's bark"
	chiru: { build: { size: 0.62, bears: 'gentle', hips: { deep: 1.12, wide: 1.1 }, chest: { deep: 1.16, wide: 1.12 } }, lives: 'sea', together: [ 2, 5 ] },      // a red fish, its voice as mandarin ducks
	luoyu: { build: { size: 0.8, bears: 'uncanny', hips: { deep: 0.9 }, wings: 1.2 }, lives: 'over the sea', together: [ 2, 5 ] },                                 // a fish with a bird's wings; where it is seen there is a flood
	wenyao: { build: { size: 0.52, bears: 'nimble', hips: { long: 1.15, deep: 0.84 }, chest: { long: 1.08, deep: 0.88 }, wings: 1.25 }, lives: 'over the sea', together: [ 7, 14 ] },   // "as a carp with a bird's wings, it goes from the western sea to the eastern, and flies by night"
	xixi: { build: { size: 0.36, bears: 'nimble' }, lives: 'over the sea', together: [ 5, 9 ] },                                                                  // "as a magpie with ten wings, its scales at the ends of its feathers"; it keeps fire away
};
