// The cut stone of a medieval wall that is no plain block: strings and plinths, corbels, the covers of
// buttresses, the steps of a turret stair. ( how each is laid: ../Stones.ts )
import type { Carved, Point } from '../../../../packages/render/making.ts';
import { type Stretch, buttress, crenelled, flying, machicolated, roundRun, windingTo } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { masoned } from '../Masonry.ts';
import { type CorbelKit, type Course, type CopingKit, type CoverKit, type WinderKit, banded, coped, corbelled, weathered, wound } from '../Stones.ts';
import { EUROPE_BRICKS } from './Bricks.ts';
import { EUROPE_MASONRIES } from './Masonries.ts';
import { EUROPE_STONES } from './Stones.ts';

const { cut, squared } = EUROPE_STONES;
type Stone = Omit<Carved, 'form'>;
const { form: _form, ...moulded } = EUROPE_BRICKS.gothic.roll;
const FACED = { ...squared, fine: 0.0024 } as Stone, MOULDED = { ...cut, fine: 0.0022 } as Stone;
const course = ( section: readonly Point[], long = 0.62 ): Course => ( { stone: MOULDED, section, long, joint: 0.005, variants: 4 } );

/** A corbel of quarter rounds, each stone reaching further than the one under it. */
const rounds = ( reach: readonly number[], high: number, deep = 0.32 ): Point[][] => reach.map( ( q, k ) => { const p = reach[ k - 1 ] ?? 0, y = k * high, r = Math.min( q - p, 0.85 * high ); return [ [ - deep, y ], [ Math.max( p - 0.012, 0 ), y ], ...[ 0, 0.25, 0.5, 0.75, 1 ].map( ( t ): Point => [ q - r * ( 1 - Math.sin( t * Math.PI / 2 ) ), y + r * ( 1 - Math.cos( t * Math.PI / 2 ) ) ] ), [ q, y + high - 0.005 ], [ - deep, y + high - 0.005 ] ]; } );

export const EUROPE_STONEWORK = {
	materials: EUROPE_MASONRIES.materials,
	walls: EUROPE_MASONRIES,
	/** a string under windows: a roll below, a slope above */
	string: course( [ [ - 0.1, 0 ], [ 0.03, 0 ], [ 0.054, 0.008 ], [ 0.066, 0.028 ], [ 0.062, 0.046 ], [ 0.052, 0.056 ], [ 0.004, 0.115 ], [ - 0.1, 0.115 ] ] ),
	/** the slope on which a thicker foot ends */
	plinth: course( [ [ - 0.12, 0 ], [ 0.115, 0 ], [ 0.115, 0.05 ], [ 0.1, 0.058 ], [ 0.09, 0.075 ], [ 0.003, 0.21 ], [ - 0.12, 0.21 ] ] ),
	/** a cornice under eaves: a hollow between two fillets */
	cornice: course( [ [ - 0.14, 0 ], [ 0.03, 0 ], [ 0.035, 0.03 ], [ 0.05, 0.075 ], [ 0.08, 0.11 ], [ 0.13, 0.13 ], [ 0.14, 0.135 ], [ 0.14, 0.18 ], [ - 0.14, 0.18 ] ] ),
	/** three stones that carry a parapet 0.5 m before the wall */
	corbel: { stone: FACED, stones: rounds( [ 0.2, 0.38, 0.55 ], 0.25 ), broad: 0.28 } as CorbelKit,
	/** a slab on a slope, with a drip under its edges */
	cover: { stone: MOULDED, long: 0.42, over: 0.035, half: ( w: number ): Point[] => [ [ 0, 0.075 ], [ w - 0.012, 0.07 ], [ w, 0.055 ], [ w, 0.004 ], [ w - 0.014, - 0.012 ], [ w - 0.03, - 0.004 ], [ w - 0.05, - 0.06 ], [ 0, - 0.06 ] ] } as CoverKit,
	/** a slab with a slope to both sides, on a parapet or up a gable */
	coping: { stone: MOULDED, long: 0.6, over: 0.05, half: ( w: number ): Point[] => [ [ 0, 0.13 ], [ w, 0.07 ], [ w, 0.012 ], [ w - 0.012, 0 ], [ w - 0.024, 0.006 ], [ w - 0.045, 0 ], [ 0, 0 ] ] } as CopingKit,
	/** bricks laid across the head of a wall, falling to both sides */
	brickCoping: { stone: moulded, long: 0.15, over: 0.035, variants: 8, half: ( w: number ): Point[] => [ [ 0, 0.092 ], [ w, 0.058 ], [ w, 0 ], [ 0, 0 ] ] } as CopingKit,
	winder: { stone: { ...FACED, fine: 0.0032 }, nosing: 0.03, thick: 0.2, laps: 0.04, into: 0.1 } as WinderKit,
};
type Numbers = typeof EUROPE_STONEWORK;

const wall = ( x: number, high: number ): Stretch => ( { from: [ - x, 0, 0 ], to: [ x, 0, 0 ], thick: 0.8, head: [ [ 0, high ], [ 2 * x, high ] ] } );
export const EUROPE_STONEWORK_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	// a church's wall with a buttress in two stages, a string that runs on past it, a cornice
	stonebuttress: ( build, { walls: { rubble }, string, cornice, cover }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.1, coarse: 1.8 }, seed ), run = wall( 1.7, 3.6 ), { walls, slopes } = buttress( [ 0, 0, 0.4 ], [ 0, 0, 1 ], 0.6, [ { out: 0.85, high: 1.4 }, { out: 0.45, high: 2.6 } ] );
		masoned( s, [ run ], rubble );
		masoned( s, walls, rubble );
		weathered( s, 'cover', cover, slopes );
		banded( s, 'string', string, [ run ], 1.9, { sides: [ - 1, 0 ] } );
		banded( s, 'cornice', cornice, [ run ], 3.6, { sides: [ - 1, 0 ] } );

	},
	// the head of a round tower: a gallery on corbels, one looks down between them
	machicolation: ( build, { walls: { ashlar }, corbel, coping }, seed ) => {

		const s = build.structure( { age: 0.55, damp: 0.1, coarse: 2.4 }, seed ), tower = roundRun( [ 0, - 2.4 ], 2.4, { thick: 0.8, head: [ [ 0, 2.2 ], [ 99, 2.2 ] ] }, { from: 0.35, turn: 2.4 } ), { walls, corbels } = machicolated( [ tower ], 1.55, { out: 0.5, thick: 0.34, high: 2, every: 0.78, broad: 0.28, under: 0.75, ring: 0.2, arch: 'arc', hand: 1 } );
		masoned( s, [ tower ], { ...ashlar, bands: ashlar.bands.slice( 1 ) } );
		corbelled( s, 'corbel', corbel, corbels );
		const heads = walls.map( ( w ) => crenelled( w, { high: 2, sill: 1.1, merlon: 0.95, gap: 0.6 } ) );
		coped( s, 'coping', coping, heads );
		masoned( s, heads, { ...ashlar, bands: ashlar.bands.slice( 1 ), wedges: { joint: 0.007, deep: 0.34, variants: 2 } } );

	},
	windingstair: ( build, { winder }, seed ) => wound( build.structure( { age: 0.5, damp: 0.05, coarse: 1.6 }, seed ), 'winder', winder, windingTo( [ 0, 0, 0 ], 2.8, { radius: 0.9, newel: 0.11, ends: 1.2 } ) ),
	flyingbuttress: ( build, { walls: { ashlar }, cover }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.08, coarse: 2.2 }, seed ), { walls, slopes } = flying( [ - 1.6, 1.2, 0 ], [ 1.8, 1.2, 0 ], 0.42, { rise: 2.2, ring: 0.3, deep: 0.25, falls: 1.9 } ), plain = { ...ashlar, bands: ashlar.bands.slice( 1 ) };
		masoned( s, walls, plain );
		weathered( s, 'cover', cover, slopes );

	},
};
