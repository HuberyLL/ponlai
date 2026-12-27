// The orders of columns: base, shaft, capital, and what lies on them, architrave, frieze, cornice.
//
// An order is a set of numbers, and all of them are shares of one length, the diameter of the column at its
// foot. Whoever says how thick a column is has said how high it is, how far the next one stands from it and how
// heavy the beam on it is. So a porch for a man and the front of a great temple are the same table laid at two
// sizes, and a storey of half columns before an arcade is the same table once more.
//
// Every moulding is a row of members from below upward: how high each is, and how far it stands out where it ends.
// That makes one line, and a line may be turned into a base, drawn along a wall, round a drum or up a gable.
//
// Nothing here is a material and nothing is a form in space: that is game/content/buildings/Orders.ts.
import type { Point } from '../../making/Drawing.ts';
import { type Vec, along, cross, UP } from '../../vegetation/grown/Axis.ts';
import type { Banding, Corbelled } from './Carried.ts';
import type { Stretch } from './Courses.ts';
import type { Corner } from './Roof.ts';
import { type Post, type Skeleton, bones } from './Skeleton.ts';

/** `fillet`: an upright face; `torus`: a half round that swells to `out`; `ovolo`: a quarter round, `cavetto`: a quarter hollow, from where the last member ended to `out`; `cyma`: round below and hollow above, `reversa`: hollow below and round above; `scotia`: a deep hollow between two edges; `slope`: straight to there. */
export type MemberKind = 'fillet' | 'torus' | 'ovolo' | 'cavetto' | 'cyma' | 'reversa' | 'scotia' | 'slope';
/** What it is, how high, and how far out it stands where it ends ( a torus: where it is fullest ). */
export type Member = readonly [ as: MemberKind, high: number, out: number ];

export const highOf = ( members: readonly Member[] ) => members.reduce( ( h, m ) => h + m[ 1 ], 0 );
export const farOf = ( members: readonly Member[] ) => Math.max( ...members.map( ( m ) => m[ 2 ] ) );
/** The line of a moulding from its foot up: how far out, how far up. `from`: how far out it begins; `steps`: how many pieces a curve is drawn in. */
export function mouldingLine( members: readonly Member[], { from = members[ 0 ]?.[ 2 ] ?? 0, foot = 0, steps = 5 }: { from?: number; foot?: number; steps?: number } = {} ): Point[] {

	const line: Point[] = [];
	let x = from, y = foot;
	const to = ( p: Point ) => { const q = line[ line.length - 1 ]; if ( ! q || Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) > 1e-5 ) line.push( p ); }, quarter = ( x0: number, y0: number, w: number, h: number, level: boolean, n = steps ) => { for ( let k = 0; k <= n; k ++ ) { const a = k / n * Math.PI / 2; to( level ? [ x0 + w * Math.sin( a ), y0 + h * ( 1 - Math.cos( a ) ) ] : [ x0 + w * ( 1 - Math.cos( a ) ), y0 + h * Math.sin( a ) ] ); } };
	for ( const [ as, high, out ] of members ) {

		const w = out - x;
		switch ( as ) {

			case 'fillet': to( [ out, y ] ); to( [ out, y + high ] ); break;
			case 'slope': to( [ x, y ] ); to( [ out, y + high ] ); break;
			case 'torus': for ( let k = 0, n = 2 * steps; k <= n; k ++ ) { const a = ( k / n - 0.5 ) * Math.PI; to( [ out - high / 2 * ( 1 - Math.cos( a ) ), y + high / 2 * ( 1 + Math.sin( a ) ) ] ); } break;
			// ( a quarter that swells out begins level and ends upright, one that draws in the other way about; a hollow the reverse )
			case 'ovolo': quarter( x, y, w, high, w > 0 ); break;
			case 'cavetto': quarter( x, y, w, high, w < 0 ); break;
			case 'cyma': quarter( x, y, w / 2, high / 2, true ); quarter( x + w / 2, y + high / 2, w / 2, high / 2, false ); break;
			case 'reversa': quarter( x, y, w / 2, high / 2, false ); quarter( x + w / 2, y + high / 2, w / 2, high / 2, true ); break;
			case 'scotia': { const deep = Math.min( x, out ) - 0.42 * high, low = 0.4 * high; quarter( x, y, deep - x, low, true ); quarter( deep, y + low, out - deep, high - low, false ); break; }

		}
		x = as === 'torus' ? out - high / 2 : out;
		y += high;

	}
	return line;

}

/** Small blocks in a row under a cornice: how broad one is and how far from one to the next, from which height over the cornice's foot to which, from how far out to how far. `over`: one stands over every column. */
export interface Teeth { wide: number; every: number; foot: number; high: number; from: number; to: number; over?: boolean }
/** `cushion`: a round pad under a square slab. `scrolls`: two scrolls before and behind, or, `corners`, one on every corner. `leaves`: rows of leaves about a bell, scrolls under the corners of a hollowed slab, small ones or, `corners`, large. `high`: all of it; `round`: the mouldings turned about the axis, from the shaft's head up; `slab`: the height and half the breadth of the slab on top; `stalks`: the shaft's own go on up it, or it has others. */
export interface Capital { as: 'cushion' | 'scrolls' | 'leaves'; high: number; round: readonly Member[]; slab: readonly [ high: number, half: number ]; corners?: boolean; stalks?: boolean | Order[ 'shaft' ][ 'flutes' ] }
/** Lengths are shares of the shaft's diameter at its foot. */
export interface Order {
	/** what its columns are called in a skeleton; its mouldings are called by that and `architrave`, `frieze`, `cornice`, `sima`, `rake`, its triglyphs `glyph` */
	name: string;
	/** how high the column is, base and capital included */
	column: number;
	/** `plinth`: the square slab under it, how high and half how broad */
	base?: { plinth?: readonly [ high: number, half: number ]; round: readonly Member[] };
	/** `top`: how thick it is under the capital, a share of its foot; `swell`: 0 it narrows evenly, 1 it hardly narrows below and most above; `drums`: of how many stones it is laid; `flutes`: how many hollows, and how deep; without `as` they are stalks instead that stand out so far; `foot`: how much thinner it is where it leaves its base, a share, full again after a twelfth of its height */
	shaft: { top: number; swell: number; drums: number; flutes?: { count: number; deep: number; as?: 'edge' | 'fillet' }; foot?: number };
	capital: Capital;
	/** how far the architrave's face lies out from the columns' axis; what follows is measured out from there */
	face: number;
	architrave: readonly Member[];
	frieze: { high: number; /** triglyphs: how broad one is, how far it stands out, how many spaces there are to a bay */ glyphs?: { wide: number; out: number; bay: number } };
	cornice: readonly Member[];
	/** the gutter: along the eaves, and up the edges of a gable */
	sima: readonly Member[];
	teeth?: readonly Teeth[];
	/** from axis to axis, where nothing else is said */
	apart: number;
}

const ATTIC: Order[ 'base' ] = { plinth: [ 0.165, 0.69 ], round: [ [ 'torus', 0.15, 0.69 ], [ 'fillet', 0.025, 0.61 ], [ 'scotia', 0.075, 0.57 ], [ 'fillet', 0.025, 0.57 ], [ 'torus', 0.09, 0.595 ], [ 'fillet', 0.03, 0.55 ] ] };
const DORIC: Order = {
	name: 'greekDoric', column: 5.5, shaft: { top: 0.775, swell: 0.3, drums: 10, flutes: { count: 20, deep: 0.034, as: 'edge' } },
	capital: { as: 'cushion', high: 0.45, round: [ [ 'fillet', 0.05, 0.388 ], [ 'slope', 0.012, 0.396 ], [ 'slope', 0.012, 0.404 ], [ 'slope', 0.012, 0.412 ], [ 'slope', 0.1, 0.5 ], [ 'ovolo', 0.075, 0.524 ] ], slab: [ 0.186, 0.532 ] },
	face: 0.465, architrave: [ [ 'fillet', 0.655, 0 ], [ 'fillet', 0.054, 0.035 ] ], frieze: { high: 0.707, glyphs: { wide: 0.444, out: 0.03, bay: 2 } },
	cornice: [ [ 'reversa', 0.045, 0.05 ], [ 'fillet', 0.035, 0.06 ], [ 'fillet', 0.19, 0.4 ], [ 'reversa', 0.045, 0.43 ] ], sima: [ [ 'fillet', 0.02, 0.41 ], [ 'ovolo', 0.15, 0.47 ], [ 'fillet', 0.03, 0.48 ] ],
	// ( the mutules: a slab over every triglyph and every space between two )
	teeth: [ { wide: 0.444, every: 0.564, foot: 0.045, high: 0.036, from: 0.02, to: 0.37, over: true } ], apart: 2.255,
};
const IONIC: Order = {
	name: 'ionic', column: 9, base: ATTIC, shaft: { top: 0.85, swell: 0.7, drums: 7, flutes: { count: 24, deep: 0.042, as: 'fillet' } },
	capital: { as: 'scrolls', high: 0.42, round: [ [ 'torus', 0.045, 0.46 ], [ 'fillet', 0.015, 0.43 ], [ 'ovolo', 0.12, 0.53 ] ], slab: [ 0.075, 0.55 ] },
	face: 0.425, architrave: [ [ 'fillet', 0.14, 0 ], [ 'fillet', 0.17, 0.02 ], [ 'fillet', 0.2, 0.04 ], [ 'reversa', 0.07, 0.09 ], [ 'fillet', 0.035, 0.1 ] ], frieze: { high: 0.68 },
	cornice: [ [ 'reversa', 0.09, 0.09 ], [ 'fillet', 0.15, 0.1 ], [ 'fillet', 0.02, 0.23 ], [ 'ovolo', 0.09, 0.31 ], [ 'fillet', 0.15, 0.62 ], [ 'reversa', 0.06, 0.68 ] ], sima: [ [ 'fillet', 0.02, 0.68 ], [ 'cyma', 0.15, 0.82 ], [ 'fillet', 0.03, 0.83 ] ],
	teeth: [ { wide: 0.1, every: 0.155, foot: 0.09, high: 0.145, from: 0.08, to: 0.21 } ], apart: 3,
};
const CORINTHIAN: Order = {
	...IONIC, name: 'corinthian', column: 10, capital: { as: 'leaves', high: 1.16, round: [ [ 'torus', 0.05, 0.47 ], [ 'fillet', 0.55, 0.415 ], [ 'cavetto', 0.3, 0.53 ], [ 'fillet', 0.05, 0.55 ] ], slab: [ 0.15, 0.74 ] },
	architrave: [ [ 'fillet', 0.15, 0 ], [ 'fillet', 0.2, 0.02 ], [ 'fillet', 0.25, 0.04 ], [ 'reversa', 0.08, 0.1 ], [ 'fillet', 0.04, 0.11 ] ], frieze: { high: 0.72 },
	cornice: [ [ 'reversa', 0.08, 0.08 ], [ 'fillet', 0.12, 0.09 ], [ 'fillet', 0.02, 0.2 ], [ 'ovolo', 0.08, 0.27 ], [ 'fillet', 0.17, 0.28 ], [ 'fillet', 0.15, 0.78 ], [ 'reversa', 0.06, 0.84 ] ], sima: [ [ 'fillet', 0.02, 0.84 ], [ 'cyma', 0.16, 0.99 ], [ 'fillet', 0.03, 1 ] ],
	teeth: [ { wide: 0.085, every: 0.13, foot: 0.08, high: 0.115, from: 0.07, to: 0.18 }, { wide: 0.2, every: 0.5, foot: 0.33, high: 0.135, from: 0.26, to: 0.7 } ],
};
const TUSCAN: Order = {
	name: 'tuscan', column: 7, base: { plinth: [ 0.22, 0.67 ], round: [ [ 'torus', 0.22, 0.67 ], [ 'fillet', 0.05, 0.56 ] ] }, shaft: { top: 0.8, swell: 0.6, drums: 5 },
	capital: { as: 'cushion', high: 0.48, round: [ [ 'torus', 0.05, 0.45 ], [ 'fillet', 0.13, 0.4 ], [ 'fillet', 0.03, 0.43 ], [ 'ovolo', 0.12, 0.54 ] ], slab: [ 0.15, 0.575 ] },
	face: 0.4, architrave: [ [ 'fillet', 0.42, 0 ], [ 'fillet', 0.08, 0.05 ] ], frieze: { high: 0.55 }, cornice: [ [ 'reversa', 0.13, 0.13 ], [ 'fillet', 0.025, 0.16 ], [ 'fillet', 0.2, 0.48 ], [ 'fillet', 0.03, 0.51 ] ], sima: [ [ 'torus', 0.04, 0.53 ], [ 'ovolo', 0.15, 0.66 ], [ 'fillet', 0.02, 0.66 ] ], apart: 3.5,
};
/** The orders by their numbers: the two old forms first, heavier than what was made of them, then the five that every later book gives. */
export const ORDERS = {
	/** the old temples of the west: heavy, close, wide capitals */
	earlyDoric: { ...DORIC, name: 'earlyDoric', column: 4.3, shaft: { ...DORIC.shaft, top: 0.72, swell: 0.5, drums: 6, flutes: { count: 24, deep: 0.028, as: 'edge' } }, capital: { ...DORIC.capital, high: 0.5, round: [ [ 'fillet', 0.05, 0.36 ], [ 'slope', 0.015, 0.372 ], [ 'slope', 0.015, 0.384 ], [ 'slope', 0.05, 0.47 ], [ 'ovolo', 0.15, 0.6 ] ], slab: [ 0.22, 0.625 ] } },
	greekDoric: DORIC,
	greekIonic: { ...IONIC, name: 'greekIonic', column: 9.2, capital: { ...IONIC.capital, high: 0.5, round: [ [ 'torus', 0.04, 0.45 ], [ 'fillet', 0.12, 0.43 ], [ 'ovolo', 0.1, 0.54 ] ], slab: [ 0.06, 0.52 ] }, frieze: { high: 0.8 }, cornice: [ [ 'reversa', 0.08, 0.08 ], [ 'fillet', 0.03, 0.1 ], [ 'fillet', 0.24, 0.5 ], [ 'reversa', 0.06, 0.55 ] ], sima: [ [ 'fillet', 0.02, 0.55 ], [ 'cyma', 0.17, 0.66 ], [ 'fillet', 0.02, 0.67 ] ], teeth: undefined },
	tuscan: TUSCAN,
	doric: { ...TUSCAN, name: 'doric', column: 8, base: ATTIC, shaft: { top: 0.83, swell: 0.6, drums: 6, flutes: { count: 20, deep: 0.03, as: 'edge' } }, face: 0.42, architrave: [ [ 'fillet', 0.45, 0 ], [ 'fillet', 0.05, 0.05 ] ], frieze: { high: 0.75, glyphs: { wide: 0.5, out: 0.045, bay: 3 } }, cornice: [ [ 'fillet', 0.05, 0.06 ], [ 'reversa', 0.06, 0.12 ], [ 'fillet', 0.12, 0.13 ], [ 'fillet', 0.17, 0.52 ], [ 'reversa', 0.06, 0.58 ] ], sima: [ [ 'fillet', 0.02, 0.58 ], [ 'cavetto', 0.13, 0.7 ], [ 'fillet', 0.03, 0.71 ] ], teeth: [ { wide: 0.12, every: 0.19, foot: 0.11, high: 0.11, from: 0.11, to: 0.24 } ], apart: 3.75 },
	ionic: IONIC,
	corinthian: CORINTHIAN,
	composite: { ...CORINTHIAN, name: 'composite', capital: { ...CORINTHIAN.capital, corners: true } },
} as const satisfies Readonly<Record<string, Order>>;

/** How high the parts of an order are for a column so thick at its foot, metres. `high`: the column is so high whatever its order says; `load`: what lies on it is so many times as large as it says. */
export function sizesOf( order: Order, d: number, { high = order.column * d, load = 1 }: { high?: number; load?: number } = {} ): { base: number; capital: number; column: number; architrave: number; frieze: number; cornice: number; entablature: number; face: number; out: number } {

	const size = d * load, [ architrave, frieze, cornice ] = [ highOf( order.architrave ) * size, order.frieze.high * size, highOf( order.cornice ) * size ];
	return { base: order.base ? ( ( order.base.plinth?.[ 0 ] ?? 0 ) + highOf( order.base.round ) ) * d : 0, capital: order.capital.high * d, column: high, architrave, frieze, cornice, entablature: architrave + frieze + cornice, face: order.face * size, out: farOf( order.cornice ) * size };

}
/** Half as thick as a shaft is at a share of its height, as a share of its diameter at the foot. */
export const swelling = ( { shaft: { top, swell, foot = 0 } }: Order, t: number ): number => 0.5 * ( 1 - ( 1 - top ) * ( ( 1 - swell ) * t + swell * t ** 2.2 ) ) * ( 1 - foot * Math.max( 0, 1 - 12 * t ) ** 2 );

/** The bays of one side of an order with triglyphs: one stands at the very corner, so the last bay is that much narrower that all spaces between two are alike. `n`: how many bays. */
export function contracted( order: Order, d: number, n: number, bay: number, load = 1 ): number[] {

	const { glyphs } = order.frieze, less = glyphs ? ( order.face - glyphs.wide / 2 ) * d * load : 0;
	return Array.from( { length: n }, ( _, k ) => k && k < n - 1 ? bay : bay - less );

}

export interface Colonnade {
	d: number;
	/** the axes: a ring walked with its outside to the right if `closed`, or a line from one end to the other */
	line: readonly Corner[];
	closed?: boolean;
	/** how far from one column to the next, side by side */
	bays: ReadonlyArray<readonly number[]>;
	foot?: number;
	high?: number;
	load?: number;
	/** it stands before a wall: what lies on it is moulded only outside */
	backed?: boolean;
	/** the columns are half as broad and as deep as said, and square */
	flat?: readonly [ broad: number, deep: number ];
	/** columns that are not there ( counted from the first, through all sides ); no column at all */
	without?: readonly number[] | 'all';
	/** which of the mouldings are laid */
	parts?: ReadonlyArray<'architrave' | 'frieze' | 'cornice' | 'sima'>;
	/** another name for the columns, where a list has them of another stone */
	of?: string;
}
const nameOf = ( order: Order, part: string ) => `${ order.name } ${ part }`;
/** Columns in a line or a ring with all that lies on them. Each stone of the beam goes from axis to axis. */
export function colonnade( order: Order, { d, line, closed = false, bays, foot = 0, high, load = 1, backed = false, flat, without = [], parts = [ 'architrave', 'frieze', 'cornice' ], of = order.name }: Colonnade ): Skeleton {

	const n = line.length, sizes = sizesOf( order, d, { high, load } ), top = foot + sizes.column, posts: Post[] = [], runs: Stretch[] = [], sides: Array<{ from: Vec; way: Vec; long: number; starts: boolean; ends: boolean; bays: readonly number[] }> = [], thick = 2 * sizes.face;
	for ( let i = 0; i < ( closed ? n : n - 1 ); i ++ ) {

		const [ a, b ] = [ line[ i ], line[ ( i + 1 ) % n ] ], long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), way: Vec = [ ( b[ 0 ] - a[ 0 ] ) / long, 0, ( b[ 1 ] - a[ 1 ] ) / long ], from: Vec = [ a[ 0 ], top, a[ 1 ] ], all = bays[ i % bays.length ].reduce( ( s, v ) => s + v, 0 );
		let s = 0;
		const put = ( t: number, corner: boolean ) => { const head = along( from, way, t ); posts.push( { of, foot: [ head[ 0 ], foot, head[ 2 ] ], head, radius: d / 2, corner, way, ...flat ? { wide: flat } : {} } ); };
		bays[ i % bays.length ].forEach( ( bay, k ) => { const each = bay * long / all; put( s, ! k ); runs.push( { from: along( from, way, s ), to: along( from, way, s + each ), thick, head: [ [ 0, sizes.entablature ] ] } ); s += each; } );
		if ( ! closed && i === n - 2 ) put( long, true );
		sides.push( { from, way, long, starts: closed || i > 0, ends: closed || i < n - 2, bays: bays[ i % bays.length ] } );

	}
	return bones( { posts: without === 'all' ? [] : posts.filter( ( _, k ) => ! without.includes( k ) ), ...entablature( order, runs, d * load, { parts, inside: ! backed, sides } ) } );

}
/** Columns in a ring, `n` of them, the first so far round from the front ( radians ). */
export function rotunda( order: Order, { d, radius, n, at = [ 0, 0 ], foot = 0, high, load = 1, first = Math.PI / n, backed = false, without = [], parts = [ 'architrave', 'frieze', 'cornice' ], of = order.name }: Omit<Colonnade, 'line' | 'bays' | 'closed' | 'flat' | 'without'> & { radius: number; n: number; at?: Corner; first?: number; without?: readonly number[] } ): Skeleton {

	const sizes = sizesOf( order, d, { high, load } ), top = foot + sizes.column, turn = - 2 * Math.PI / n, on = ( k: number, y: number ): Vec => { const a = Math.PI / 2 - first + k * turn; return [ at[ 0 ] + radius * Math.cos( a ), y, at[ 1 ] + radius * Math.sin( a ) ]; };
	// ( walked with its outside to the right )
	const posts = Array.from( { length: n }, ( _, k ): Post => { const a = Math.PI / 2 - first + k * turn; return { of, foot: on( k, foot ), head: on( k, top ), radius: d / 2, corner: false, way: [ Math.sin( a ), 0, - Math.cos( a ) ] }; } ), runs = Array.from( { length: n }, ( _, k ): Stretch => ( { from: on( k, top ), to: on( k + 1, top ), thick: 2 * sizes.face, head: [ [ 0, sizes.entablature ] ], about: { at, turn } } ) );
	return bones( { posts: posts.filter( ( _, k ) => ! without.includes( k ) ), ...entablature( order, runs, d * load, { parts, inside: ! backed } ) } );

}
/** What lies on columns or runs along the head of a wall, over a chain of stretches whose line is the columns' axis, `size` being the diameter it is drawn for. `at`: how high over their foot it begins. */
export function entablature( order: Order, runs: readonly Stretch[], size: number, { parts = [ 'architrave', 'frieze', 'cornice' ], inside = false, sides = [], at: foot = 0 }: { parts?: Colonnade[ 'parts' ]; inside?: boolean; at?: number; sides?: ReadonlyArray<{ from: Vec; way: Vec; long: number; starts: boolean; ends: boolean; bays: readonly number[] }> } = {} ): Pick<Skeleton, 'bands' | 'corbels'> {

	const bands: Banding[] = [], corbels: Corbelled[] = [], highs = { architrave: highOf( order.architrave ), frieze: order.frieze.high, cornice: highOf( order.cornice ), sima: highOf( order.sima ) }, { glyphs } = order.frieze;
	let y = foot;
	for ( const part of [ 'architrave', 'frieze', 'cornice', 'sima' ] as const ) {

		if ( parts!.includes( part ) ) bands.push( { of: nameOf( order, part ), on: [ ...runs ], at: y, inside, size } );
		if ( part === 'frieze' && glyphs && parts!.includes( part ) ) {

			const edge = ( order.face - glyphs.wide / 2 ) * size, face = order.face * size, places: Corbelled[ 'places' ] = [];
			for ( const { from, way, long, starts, ends, bays } of sides ) {

				const [ a, b ] = [ starts ? - edge : 0, ends ? long + edge : long ], n = bays.length * glyphs.bay, out = cross( way, UP );
				for ( let k = 0; k <= n; k ++ ) places.push( { at: along( along( along( from, way, a + ( b - a ) * k / n ), UP, y ), out, face ), along: way, out, further: 1 } );

			}
			corbels.push( { of: nameOf( order, 'glyph' ), places, size } );

		}
		y += highs[ part ] * size;

	}
	return { bands, corbels };

}

/** The mouldings that climb the two edges of a gable, and the gutter on them: from the one corner of the columns' axes to the other, `foot` being where a cornice's upper edge is and `slope` how much the roof rises for each metre. They lie with their upper edge in the roof's plane. */
export function raked( order: Order, from: Vec, to: Vec, size: number, slope: number ): Pick<Skeleton, 'bands'> {

	const long = Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), out = ( order.face + farOf( order.cornice ) ) * size, up = slope * out, run: Stretch = { from, to, thick: 2 * order.face * size, head: [ [ 0, up ], [ long / 2, up + slope * long / 2 ], [ long, up ] ] };
	return { bands: [ { of: nameOf( order, 'rake' ), on: [ run ], at: 0, size, rakes: true }, { of: nameOf( order, 'sima' ), on: [ run ], at: 0, size, rakes: true } ] };

}
