// How large each beast of legend is, over the model that its body was made from, what is its own in how it stands, and how it bears itself
// ( packages/beasts/Bearing.ts ): a god stands high and looks far over whoever is there, one that eats men has its head low and its eyes on
// them. How broad and how heavy a beast is follows from its size ( packages/beasts/Build.ts ); only what goes beyond that is told here.
// Those that the book tells of as tigers and leopards are in Tigers.ts.
//
// Their sizes are by what is told of them and by their rank, and stand to one another by that: the torch dragon fills the sky, the black
// tortoise is a hill that walks, a snake that swallows an elephant has room for one; the four that hold the quarters of the sky are
// larger than what lives on the ground under them; and the jingwei is as large as a crow, for that is what the tale is about.
import type { BeastBuild } from '../../../packages/beasts/index.ts';
import { TIGERS } from './Tigers.ts';

export const BUILDS: Readonly<Record<string, BeastBuild>> = {
	// --- on hoofs
	// it treads on no grass that lives: high in the neck, and light on its feet for all its size
	qilin: { size: 2.2, bears: 'august', rears: - 18, bows: - 3, fore: { long: 1.05 }, hind: { long: 1.05 }, flies: true, goes: { lift: 1.3 } },
	// it knows who lies and butts them: an ox's chest, a short neck, its horn carried before it
	xiezhi: { size: 2.1, bears: 'august', rears: - 16, bows: 8, hips: { deep: 0.92 }, chest: { wide: 1.12, deep: 1.08 }, neck: { long: 0.94, wide: 1.1, deep: 1.1 }, fore: { thick: 1.05 }, head: 1.06 },
	// "as a horse, white of head, striped as a tiger, red of tail, its voice a song": slender, its neck in a bow
	lushu: { size: 1.45, bears: 'gentle', rears: 14, bows: 18, hips: { deep: 0.94 }, chest: { deep: 0.96 }, neck: { long: 1.1, wide: 0.92 }, fore: { long: 1.08, shank: 0.92 }, hind: { long: 1.07, shank: 0.92 }, tail: { long: 1.15 } },
	jiuselu: { size: 2.1, bears: 'gentle', rears: 2, bows: 4, neck: { long: 1.1 }, fore: { long: 1.08 }, hind: { long: 1.08 } },
	// --- on paws
	baihu: TIGERS.baihu, qiongqi: TIGERS.qiongqi, taowu: TIGERS.taowu,
	// "a ram's body, a tiger's teeth, a man's claws, its voice an infant's; it eats men": all maw, slung between its shoulders
	taotie: { size: 2.7, bears: 'fierce', rears: - 16, bows: - 6, hips: { long: 0.9, wide: 0.88, deep: 0.84 }, chest: { wide: 1.3, deep: 1.22 }, neck: { long: 0.78, wide: 1.3, deep: 1.3 }, head: 1.3, fore: { long: 0.94, thick: 1.25, shank: 1.15 }, hind: { long: 0.84 }, feet: 1.15 },
	// it likes smoke and to sit: broad and still
	suanni: { size: 2.2, bears: 'august', rears: 2, bows: 8, hips: { long: 0.92 }, chest: { wide: 1.28, deep: 1.1 }, neck: { wide: 1.28, deep: 1.2 }, fore: { long: 0.96 }, hind: { long: 0.94 }, head: 1.05 },
	// it knows the names of ten thousand spirits: taller and leaner than a lion
	baize: { size: 2.6, bears: 'gentle', rears: 6, bows: 8, hips: { wide: 0.86, deep: 0.84 }, chest: { wide: 0.9, deep: 0.94 }, neck: { long: 1.14, wide: 0.92, deep: 0.92 }, head: 0.92, fore: { long: 1.16, thick: 0.95, shank: 0.92 }, hind: { long: 1.14, shank: 0.92 }, tail: { long: 1.2 } },
	pixiu: { size: 2, bears: 'fierce', head: 0.88, rears: - 12, bows: - 2, hips: { long: 1.1 }, chest: { long: 1.12, wide: 1.2 } },
	// a lion with wings and two horns before the gates of the dead: its chest thrown out, its loins thin
	bixie: { size: 2.7, bears: 'august', rears: 12, bows: 12, hips: { long: 1.12, wide: 0.84, deep: 0.78 }, chest: { long: 1.1, wide: 1.24, deep: 1.16 }, neck: { long: 1.18 }, head: 0.94, fore: { long: 1.1 }, hind: { long: 1.08 }, wings: 1.2 },
	// it comes out of the sea on the last night of the year, and fears red, fire and noise: huge before, and nothing behind
	nian: { size: 3.8, bears: 'fierce', rears: - 12, hips: { long: 0.92, wide: 0.84, deep: 0.8 }, chest: { wide: 1.3, deep: 1.2 }, neck: { long: 0.86, wide: 1.3, deep: 1.25 }, head: 1.3, fore: { long: 1.06, thick: 1.24 }, hind: { long: 0.88 }, feet: 1.2 },
	// the golden one that Guanyin rides; it eats the brains of dragons: high on its legs
	hou: { size: 2.4, bears: 'august', rears: 8, bows: 8, hips: { deep: 0.86 }, chest: { long: 1.05 }, neck: { long: 1.12 }, fore: { long: 1.14 }, hind: { long: 1.12 } },
	// the hound under the seat of Dizang: with an ear to the ground it hears all that is said
	diting: { size: 2.3, bears: 'august', bows: 10, chest: { long: 1.06 }, neck: { long: 1.1 }, fore: { long: 1.12 }, hind: { long: 1.1 } },
	// a black hound that eats fire and drops it: lean, and built to run
	huodou: { size: 1.9, bears: 'fierce', hips: { long: 1.05, wide: 0.88, deep: 0.8 }, chest: { long: 1.06, deep: 1.1 }, fore: { long: 1.3 }, hind: { long: 1.27 }, goes: { stride: 1.12 } },
	// a dragon's son with a leopard's body, that forgives nothing: long and low, its head before it
	yazi: { size: 2.4, bears: 'fierce', rears: - 10, bows: - 6, hips: { long: 1.12, wide: 0.88, deep: 0.8 }, chest: { long: 1.08, wide: 1.15 }, neck: { long: 1.15, wide: 1.15, deep: 1.15 }, head: 1.45, tail: { long: 1.2 } },
	// ( the two that keep Kunlun, larger than what they keep out )
	luwu: TIGERS.luwu, kaiming: TIGERS.kaiming,
	// ( gods and man-eaters with more heads than one )
	tianwu: TIGERS.tianwu,
	jiufeng: { size: 3.8, bears: 'uncanny', neck: { long: 1.12 }, wings: 1.06 },   // "there is a god, nine-headed, the body of a bird"; it lives at the pole of the north
	xiangliu: { size: 52, bears: 'fierce', head: 1.12 },                     // nine heads on a snake; it ate from nine mountains at once
	zhulong: { size: 12, bears: 'august', head: 1.3 },                       // "its body a thousand miles long": day is its eye open, night its eye shut
	leishen: { size: 2.5, bears: 'massive', head: 1.2, hips: { wide: 1.1, deep: 1.2 }, chest: { wide: 1.12, deep: 1.22 } },   // "it drums on its belly, and that is thunder"
	feiyi: { size: 16, bears: 'uncanny', head: 1.25, wings: 1.1 },           // six feet, four wings; where it is seen the world is dry
	// nine heads and nine tails on a fox; it eats men
	longzhi: { size: 2.9, bears: 'fierce', rears: 2, bows: - 2, hips: { deep: 0.9 }, chest: { wide: 1.2, deep: 1.12 }, neck: { wide: 1.1, deep: 1.1 }, fore: { long: 1.1, thick: 1.15 }, hind: { long: 1.06 }, feet: 1.2 },
	huashe: { size: 5.6, bears: 'uncanny', head: 1.4, wings: 1.1 },          // a snake with a jackal's head and a bird's wings; where it is seen there is a flood
	// a horse in a tiger's stripes, winged; it goes round the four seas for the lord of heaven
	yingzhao: { size: 3.1, bears: 'august', rears: 12, bows: 16, chest: { wide: 1.12, deep: 1.05 }, neck: { long: 1.12 }, fore: { long: 1.06 }, hind: { long: 1.05 }, wings: 1.3, goes: { stride: 1.1, lift: 1.3 } },
	// a god murdered and brought back wrong: a dragon's head on a tiger, too large for it; it eats men
	yayu: { size: 2.7, bears: 'fierce', rears: - 12, bows: - 4, hips: { long: 1.12, wide: 0.78, deep: 0.7 }, chest: { long: 1.05, wide: 1.1 }, neck: { long: 1.2, wide: 1.1, deep: 1.1 }, head: 1.55, fore: { long: 1.1 }, hind: { long: 0.96 }, goes: { sway: 1.6 } },
	// an ape with a white head and red feet; where it is seen there is war: arms and shoulders
	zhuyan: { size: 2.7, bears: 'fierce', rears: 0, hips: { wide: 0.9 }, chest: { wide: 1.3, deep: 1.2 }, neck: { wide: 1.2, deep: 1.2 }, head: 1.05, fore: { long: 1.1, thick: 1.3, shank: 1.25 }, feet: 1.2 },
	// ( a fox is slender )
	jiuwei: {
		size: 2.8, bears: 'august', head: 0.9, rears: - 20, bows: 8, coat: 0.65,
		hips: { long: 1.2, wide: 0.9, deep: 0.94 }, chest: { long: 1.25, wide: 0.9, deep: 0.95 }, neck: { long: 1.3, wide: 0.86, deep: 0.84 }, fore: { long: 1.2, shank: 0.92 }, hind: { long: 1.16, shank: 0.92 }, feet: 0.88, tail: { long: 1.2 },
	},
	xuanwu: { size: 7.5, bears: 'massive', rears: 6, fore: { long: 1.15 }, hind: { long: 1.15 } },               // the north: a hill that walks
	baxia: { size: 4.6, bears: 'massive', rears: 6, head: 1.15, fore: { long: 1.15, thick: 1.15 }, hind: { long: 1.12 } },   // a dragon's son as a turtle, that carries steles
	// --- on one leg
	kui: { size: 2.7, bears: 'massive', rears: - 6, chest: { wide: 1.15, deep: 1.1 } },                          // "as an ox, grey, hornless, one-footed; its light as sun and moon, its voice as thunder"
	// --- long ones, that lie on the air
	loong: { size: 3.2, bears: 'august', head: 1.12 },                                                           // the east
	yinglong: { size: 3.6, bears: 'fierce', head: 1.15, chest: { wide: 1.08, deep: 1.08 }, wings: 1.25 },        // it killed Chiyou and Kuafu
	chiwen: { size: 2.4, bears: 'august' },
	kun: { size: 5.6, bears: 'august' },
	// --- and snakes that are more than snakes
	tengshe: { size: 12.5, bears: 'august', head: 1.3 },                                                         // it has no feet and flies, in a mist of its own
	jiaolong: { size: 11.5, bears: 'fierce', head: 1.35, chest: { wide: 1.12, deep: 1.12 } },                    // a snake with four feet, that leads the fish and swallows men
	// --- on wings
	phoenix: { size: 2.6, bears: 'august', neck: { long: 1.15, wide: 0.94, deep: 0.94 }, hind: { long: 1.15 }, tail: { long: 1.15 } },   // the neck of a snake, the tail of a fish
	zhuque: { size: 3.8, bears: 'august', chest: { wide: 1.08 }, wings: 1.08, hind: { thick: 1.1 } },            // the south
	qingluan: { size: 2.6, bears: 'gentle', neck: { long: 0.8, wide: 1.02, deep: 1.02 }, tail: { long: 1.1 } },  // where it is seen the world is at peace ( a peacock's neck, which is too long for it once it flies )
	bifang: { size: 2.3, bears: 'uncanny', hips: { deep: 0.9 }, chest: { wide: 0.95, deep: 0.72 }, neck: { wide: 1.1, deep: 1.3 }, hind: { long: 1.22 } },   // as a crane on one leg; where it is seen there is a fire nobody lit ( its back stood above its neck in a hump once it flew )
	jinwu: { size: 3.8, bears: 'august', wings: 1.06 },                                                          // the crow in the sun
	jingwei: { size: 0.75, bears: 'nimble', head: 1.12, wings: 1.1 },                                            // as a crow; it carries twigs and stones to fill the eastern sea
	chongming: { size: 1.7, bears: 'august', neck: { long: 0.54, wide: 1.2, deep: 1.2 }, hind: { long: 1.12, thick: 1.15 }, tail: { long: 0.75 } },   // two pupils in each eye; no evil thing comes near where it sits
	dijiang: { size: 2.9, bears: 'gentle' },                                                                     // "as a yellow sack, red as fire, six feet, four wings, faceless; it knows song and dance"
};
