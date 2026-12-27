// What the first ages of stone alone have, by itself, as one would lay it on a bench or see it from an arm's length: for
// the eye that judges whether each is what it should be, and for whoever wants to see what there is to take.
import type { StructureBuild as Build } from '../../../../packages/render/making.ts';
import { type Ground, type Post, bones } from '../../../../packages/render/building.ts';
import { type Sample, X, Y, carved } from '../Laying.ts';
import { type Picture, tablet } from '../Pictures.ts';
import { raised } from './Building.ts';
import { ANCIENT_ORDERS } from './Columns.ts';
import { ANCIENT } from './Lists.ts';
import { CATS, FOREST_SIGNS, LORDS, SAMPLER, SNAKES } from './Scenes.ts';
import { about, mass } from './Shapes.ts';
import { GRANITE, LIMESTONE, SANDSTONE } from './Stones.ts';
import { lyingLion, seatedKing, snakeHead } from './Statues.ts';

const bench = ( build: Build, seed: number, kit: ( typeof ANCIENT )[ Exclude<keyof typeof ANCIENT, 'materials'> ], what: { grounds?: Ground[]; posts?: Post[] }, coarse: number ): void => raised( build, { age: 0.4, damp: 0.05, coarse }, seed, bones( what ), kit );
/** Slabs that lean on nothing, side by side: each so far to the right, its foot so high. */
const slabs = ( build: Build, seed: number, coarse: number, all: ReadonlyArray<readonly [ name: string, picture: Picture, stone: typeof LIMESTONE, x: number, y: number ]> ): void => { const s = build.structure( { age: 0.35, damp: 0.04, coarse }, seed ); for ( const [ name, picture, { cut }, x, y ] of all ) s.place( carved( s, name, tablet( { ...cut, chips: undefined, fine: 0.004 }, picture, 0.2 ), 1 ), [ x, y + picture.size[ 1 ] / 2, 0 ], X, Y ); };

export const ANCIENT_PART_SAMPLES: Readonly<Record<string, Sample<typeof ANCIENT>>> = {
	/** the bands of pictures: what there is of people, beasts, plants and signs, sunk and painted, and below the forest's own, raised */
	bandpictures: ( build, _numbers, seed ) => slabs( build, seed, 2.2, [ [ 'sampler', SAMPLER, SANDSTONE, - 1.5, 1.45 ], [ 'lords', LORDS, LIMESTONE, 1.62, 1.45 ], [ 'cats', CATS, LIMESTONE, - 1.7, 0.1 ], [ 'snakes', SNAKES, LIMESTONE, 2.05, 0.1 ], [ 'signs', FOREST_SIGNS, LIMESTONE, 3.6, 1.45 ] ] ),
	/** five columns: the flower open, the bud shut, a bundle of buds, the palm, sixteen sides */
	plantcolumns: ( build, { sandstone, limestone }, seed ) => bench( build, seed, { ...sandstone, posts: { ...sandstone.posts, manySided: limestone.posts!.manySided } }, { posts: ( [ [ 'openFlower', 5.6 ], [ 'other', 4.8 ], [ 'budBundle', 4.8 ], [ 'palm', 5.6 ], [ 'manySided', 4.4 ] ] as const ).map( ( [ of, high ], k ): Post => ( { of, foot: [ ( k - 2 ) * 1.9, 0, 0 ], head: [ ( k - 2 ) * 1.9, high, 0 ], radius: high / 2 / ANCIENT_ORDERS[ of === 'other' ? 'shutBud' : of ].column, corner: false } ) ) }, 4 ),
	/** a king on his seat, a lion with a man's head, a snake's head from the foot of a stair: roughed out, no more */
	stonefigures: ( build, { sandstone }, seed ) => bench( build, seed, { ...sandstone, grounds: { ...sandstone.grounds, seated: seatedKing( GRANITE ), sphinx: lyingLion( SANDSTONE ), 'serpent head': snakeHead( LIMESTONE ) } }, { grounds: [ mass( 'seated', about( 3.4, 5.4, - 4.6, - 1.4 ), 0, 8 ), mass( 'sphinx', about( 3, 8, 0.6, 0 ), 0, 3.6 ), mass( 'serpent head', about( 1.4, 3, 4.8, 1.4 ), 0, 2 ) ] }, 2.6 ),
	/** a terrace wall of the mountains, its stones fitted and swelling, with the corner of a finer one before it */
	fittedcorner: ( build, { mountain }, seed ) => bench( build, seed, mountain, { grounds: [ mass( 'terrace', about( 6, 1.6, 0.4, - 2 ), 0, 2.4, 0.3 ), mass( 'house', about( 3.4, 1.8, - 0.4, 0.4 ), 0, 1.9, 0.14 ) ] }, 2.6 ),
};
