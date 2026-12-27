// What the walls of old China are laid of: grey brick rubbed and fitted below, rougher above, a footing of
// stone, a beam of fir over a window, bricks on edge over an arch. ( how a wall is laid: ../Masonry.ts )
import type { MasonryBlock as Block } from '../../../../packages/render/making.ts';
import type { Stretch } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import type { Sample } from '../Laying.ts';
import { type Masonry, masoned } from '../Masonry.ts';
import { BRICKS } from './Bricks.ts';
import { PIECE, WOODS } from './Woods.ts';

const { greyBrick, dressed } = COMMON;
/** A pale hard stone, cut square and dressed with a broad chisel: footings, sills, the slabs a pillar stands on. */
const FOOTING: Block = { ...dressed, size: [ 0.9, 0.2, 0.26 ], skin: COMMON.slab.skin, fresh: { colour: [ 0.4, 0.38, 0.34 ], share: 0.5 }, fine: 0.0024 };
/** The brick of a plain wall, laid with a joint one sees. */
const PLAIN: Block = { ...greyBrick, chips: { ...greyBrick.chips, per: 7, corners: 0.22, broken: 0 }, skin: { ...greyBrick.skin, beds: [ [ 0.2, 0.205, 0.21 ], [ 0.158, 0.164, 0.17 ], [ 0.245, 0.248, 0.248 ], [ 0.182, 0.188, 0.195 ], [ 0.222, 0.216, 0.203 ] ], differ: 0.16 }, burnt: { ...greyBrick.burnt!, share: 0.14 } };
/** The lime such a wall is laid in and pointed with. */
const POINTING: Block = { ...BRICKS.slurry, skin: { ...BRICKS.slurry.skin, beds: [ [ 0.37, 0.362, 0.34 ], [ 0.31, 0.302, 0.283 ], [ 0.42, 0.412, 0.39 ] ] } };

const FITTED_BAND = { name: 'fitted brick', block: BRICKS.fitted, bed: BRICKS.slurry, joint: 0.0014, back: 0.004, loose: [ 0.0002, 0.0002, 0.001 ], older: 0.2 } as const, PLAIN_BAND = { name: 'grey brick', block: PLAIN, bed: POINTING, joint: 0.006, back: 0.0048, loose: [ 0.0012, 0.0012, 0.005 ], older: 0.2 } as const, STONE_BAND = { name: 'footing', block: FOOTING, bed: BRICKS.slurry, joint: 0.004, back: 0.012, loose: [ 0.0005, 0.001, 0.002 ], variants: 5, older: 0.15, fits: true } as const;
const HOLES = { lintel: { ...PIECE, fine: [ 0.006, 0.0016 ] } as typeof PIECE, voussoir: { ...PLAIN, size: [ 0.27, 0.058, 0.18 ] } as Block, sill: { block: { ...FOOTING, size: [ 1, 0.08, 0.4 ], chips: { ...FOOTING.chips, per: 5, deep: [ 0.001, 0.007 ], corners: 0.3, corner: [ 0.003, 0.012 ] } } as Block, high: 0.085, out: 0.035 } };

export const MASONRIES = {
	materials: { ...BRICKS.materials, ...WOODS.materials, ...COMMON.materials },
	/** a house of a courtyard: fitted brick to the height of one's hip, the rest a finger's breadth behind it */
	courtyard: { ...HOLES, bands: [ { ...STONE_BAND, upto: 0.2 }, { ...FITTED_BAND, upto: 0.95 }, { ...PLAIN_BAND, inset: 0.009 } ] } as Masonry,
	plain: { ...HOLES, bands: [ PLAIN_BAND ] } as Masonry,
};

export const MASONRY_SAMPLES: Readonly<Record<string, Sample<typeof MASONRIES>>> = {
	// three walls that meet at no right angle, lower and thinner, a door in the middle one
	wallturned: ( build, { plain }, seed ) => {

		const high = 1.9, wall = ( from: Stretch[ 'from' ], to: Stretch[ 'to' ], holes: Stretch[ 'holes' ] = [], end = high ): Stretch => ( { from, to, thick: 0.28, head: [ [ 0, high ], [ 1.1, high ], [ 9, high - ( high - end ) * 4 ] ], holes } );
		masoned( build.structure( { age: 0.75, damp: 0.25, coarse: 1.6 }, seed ), [ wall( [ - 2.9, 0, - 1.3 ], [ - 1.5, 0, 0.3 ] ), wall( [ - 1.5, 0, 0.3 ], [ 1.5, 0, 0.6 ], [ { at: 1.6, wide: 1, foot: 0, head: 1.2, rise: 0.4, ring: 0.27 } ] ), wall( [ 1.5, 0, 0.6 ], [ 2.9, 0, - 1.6 ] ) ], plain );

	},
	// a corner, a window with a straight head on one side of it and one with an arch on the other
	wallcorner: ( build, { courtyard }, seed ) => {

		const high = 2.3, wall = ( from: Stretch[ 'from' ], to: Stretch[ 'to' ], long: number, hole: Partial<NonNullable<Stretch[ 'holes' ]>[ 0 ]> ): Stretch => ( { from, to, thick: 0.4, head: [ [ 0, high ], [ long, high ] ], holes: [ { at: long / 2, wide: 0.9, foot: 0.95, head: 1.75, ring: 0.14, rests: 0.2, ...hole } ] } );
		masoned( build.structure( { age: 0.5, damp: 0.12, coarse: 1.6 }, seed ), [ wall( [ - 2.4, 0, 0 ], [ 0, 0, 0 ], 2.4, {} ), wall( [ 0, 0, 0 ], [ 0, 0, - 2.4 ], 2.4, { head: 1.6, rise: 0.22, ring: 0.27 } ) ], courtyard );

	},
};
