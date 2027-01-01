// What stands and is round about its middle: a bottle, a gourd, a censer on three legs, a bell, a lamp cut through with
// clouds, a pagoda as high as a hand.
//
// All of these are one line turned about an axis, and what makes them different things is told beside it: which way they
// open, by which outline they go where that is no circle, the bands of ornament round them, what they stand on and are
// lifted by, how they are closed. A line is given from the foot up in heights and radii, metres, a place given twice is
// an edge; every other place of it is measured on that line, so that a leg or an ear sits on the wall wherever it runs.
import { type Carving, type DrawnStroke as Stroke, type HeldItem as Item, type Placed, type Point, type MadeVec as Vec, laid, mask, petal } from '../../../../packages/render/making.ts';
import { box, sharp } from '../../buildings/Making.ts';
import { uprightOn } from '../Looks.ts';
import { type By, type Hung, type Ornament, type Outline, type Pieces, type Stuff, STAND, TAU, about, filling, hanging, inked, outlineOf, put, reach, twice, hollowed } from './Kit.ts';
import { type RingOf, ringsOf } from './Disc.ts';

/** A band round it: from this height to that, so many times the same. */
export interface Girdle { between: Point; times?: number; of: readonly Ornament[]; by?: By; /** two lines that shut it in, a little out of its rims */ shut?: boolean; /** on something with faces: how much of a face it takes, and how much is left free in its middle, shares */ wide?: number; parted?: number }
/** What a lid or a post ends in, so high. */
export interface Knob { as: 'bud' | 'pearl' | 'spire' | 'ring' | 'lotus'; high: number; stuff?: Stuff }
/** Openings cut through a wall: on a lid from above, else from its side. */
export interface Openings { as: 'leaf' | 'cloud' | 'round' | 'arch'; count: number; between: Point; wide?: number }
export interface Vessel {
	stuff: Stuff;
	line: readonly Point[];
	/** how thick its wall is; one without is not hollow */
	wall?: number;
	floor?: number;
	/** it stands on its mouth, as a bell does */
	over?: boolean;
	/** its mouth is cut up in an arch before and behind, so high */
	arched?: number;
	outline?: Outline;
	ribs?: { count: number; deep: number };
	bands?: readonly Girdle[];
	openings?: readonly Openings[];
	legs?: { as: 'beast' | 'blade' | 'ball'; count: number; high: number; /** how far out they stand, where not under the wall */ out?: number };
	ears?: { as: 'upright' | 'dragon' | 'ring'; at: number; high: number; count?: number };
	/** a loop on its top to hang it by, so high */
	loop?: number;
	/** `line`: from its rim up, heights over where it lies; `at`: how high that is */
	lid?: { stuff?: Stuff; line: readonly Point[]; at: number; wall?: number; bands?: readonly Girdle[]; /** what lies on it as seen from above, radii */ rings?: readonly RingOf[]; ribs?: { count: number; deep: number }; openings?: Openings; knob?: Knob; lifts?: number };
	tied?: Hung & { at: number; turns?: number };
	/** as it grew: a gourd leans */
	leans?: number;
	/** litres it holds */
	holds?: number;
}

/** How many plain faces it has, and how broad one of them is against its radius. */
const facesOf = ( outline?: Outline ) => outline === 'almond' ? 2 : outline && 'sides' in outline && outline.sides === 4 ? 4 : 0, faceOf = ( faces: number ) => faces === 2 ? 1.52 : 1.86;
const TWO = { front: 1, back: - 1 } as const;
/** Bands on something turned about x: round it, or on the two or four faces it has. */
function girdled( stuff: Stuff, line: readonly Point[], bands: readonly Girdle[], outline?: Outline ): Carving[] {

	const flat = facesOf( outline );
	return bands.filter( ( b ) => b.by !== 'drawn' ).flatMap( ( { between: [ a, b ], times = 1, of, by = 'carved', shut, wide: share = 1, parted = 0 } ) => {

		const h = b - a, m = ( a + b ) / 2, r = reach( line, m ), rule = ( wide: number ): Stroke[] => shut ? [ - 1, 1 ].map( ( s ): Stroke => ( { line: [ [ - wide / 2, m + s * ( 0.5 * h + 1.6 * stuff.line ) ], [ wide / 2, m + s * ( 0.5 * h + 1.6 * stuff.line ) ] ], straight: true, wide: 1.2 * stuff.line, high: 1.1 * stuff.up, swell: 'round' } ) ) : [];
		if ( flat ) {

			// ( a face is as broad as twice the line's radius: an almond shows less of itself at its corners )
			const wide = share * faceOf( flat ) * r, count = parted ? 2 : times, one = wide * ( 1 - parted ) / count, all = [ ...Array.from( { length: count }, ( _, k ) => laid( filling( stuff, of, [ one, h ] ), { at: [ parted ? ( k - 0.5 ) * wide * ( 1 + parted ) / 2 : ( k + 0.5 ) * one - wide / 2, m ] } ) ).flat(), ...rule( 1.06 * wide ) ];
			// ( each side is seen with the axis up: from before it runs to the right, from behind to the left, from the sides away )
			const sides = Object.entries( TWO ).flatMap( ( [ on, s ] ) => put( uprightOn( s as 1 | - 1, all, 0 ), by, on as 'front' ) );
			return flat === 2 ? sides : [ ...sides, ...( [ 'top', 'under' ] as const ).flatMap( ( on ) => put( laid( all, { turn: - Math.PI / 2 } ), by, on ) ) ];

		}
		const one = TAU * reach( line, line.reduce( ( [ p, q ], [ x, y ] ): Point => y > q ? [ x, y ] : [ p, q ], [ 0, 0 ] as Point )[ 0 ] ) / times;
		return put( [ ...laid( filling( stuff, of, [ one, h ] ), { at: [ 0, m ] } ), ...rule( 1.02 * one ) ], by, 'round', { times } );

	} );

}
/** The same drawn on it, as pieces by themselves. */
function drawnOn( name: string, on: string, stuff: Stuff, line: readonly Point[], bands: readonly Girdle[], outline?: Outline, lifted = 0 ): Pieces {

	return Object.fromEntries( bands.filter( ( b ) => b.by === 'drawn' ).map( ( { between: [ a, b ], times = 1, of, shut, wide = 1 }, i ) => {

		const m = ( a + b ) / 2, h = b - a, r = reach( line, m ), flat = facesOf( outline ), n = Math.max( times, 5 ), many = n === times ? 1 : Math.ceil( 5 / times ), one = flat ? wide * faceOf( flat ) * r : TAU * r / times / many, turns = flat ? Array.from( { length: flat }, ( _, k ) => TAU * k / flat ) : Array.from( { length: times * many }, ( _, k ) => TAU * k / times / many );
		const rule = shut ? [ - 1, 1 ].flatMap( ( s ) => inked( { ...stuff, outline: undefined }, [ { line: [ - 0.52, 0, 0.52 ].map( ( x ): Point => [ x * one, s * ( 0.5 * h + 0.06 * h ) ] ), wide: 0.9 * ( stuff.outline ?? stuff.line ), high: 0.0001 } ] ) ) : [];
		return [ `${ name }${ i }`, { by: 'tracing', of: stuff.ink, onto: [ on ], strokes: [ ...inked( stuff, filling( stuff, of, [ one, h ] ) ), ...rule ], times: turns.map( ( t ): { at: Vec; turn: Vec } => ( { at: [ 1.6 * r * Math.sin( t ), m + lifted, 1.6 * r * Math.cos( t ) ], turn: [ 0, t, 0 ] } ) ) } as const ];

	} ) );

}

const scaled = ( line: readonly Point[], s: number, [ x, y ]: Point = [ 0, 0 ] ): Point[] => line.map( ( p ) => [ x + s * p[ 0 ], y + s * p[ 1 ] ] );
/** A leg as if in front, its foot at 0 and as high as said. */
function legOf( as: 'beast' | 'blade' | 'ball', high: number ): Placed {

	const s = high / 0.1, up = 0.0011 * s, foot = box( [ 0.4 * high, 0.9 * high, 0.9 * high ], [ - 0.2 * high, 0, 0 ], true );
	if ( as === 'ball' ) return { form: { kind: 'joined', soft: 0.12 * high, of: [ { form: { kind: 'ball', size: [ 0.8 * high, 0.8 * high, 0.8 * high ] }, at: [ 0.4 * high, 0, 0 ] }, { form: { kind: 'limb', line: [ [ 0.5 * high, 0, 0, 0.26 * high ], [ 1.3 * high, 0, - 0.2 * high, 0.4 * high ] ] } } ] } };
	if ( as === 'blade' ) return { form: { kind: 'joined', of: [ { form: { kind: 'limb', flat: 0.55, line: ( [ [ 1.12, - 0.22, 0.16 ], [ 0.86, 0, 0.17 ], [ 0.55, 0.1, 0.12 ], [ 0.22, 0.08, 0.075 ], [ 0.03, 0.17, 0.085 ] ] as const ).map( ( [ x, z, r ] ) => [ x * high, 0, z * high, r * high ] as const ) }, carved: [ { on: 'front', of: [ { line: [ [ 1.05 * high, 0 ], [ 0.12 * high, 0 ] ], straight: true, wide: [ 0.03 * high, 0.014 * high ], high: 0.02 * high, swell: 'crest' } ] } ] }, foot ] } };
	const toes = [ - 0.0075, - 0.0025, 0.0025, 0.0075 ].flatMap( ( y ) => uprightOn( 1, [ { line: [ [ 0, - 0.007 * s ], [ 0, 0.004 * s ], [ 0.12 * y * s, 0.013 * s ] ], wide: [ 0.0008 * s, 0.0006 * s, 0.0002 * s ], high: up, cut: true } ], 0.0065 * s, y * s ) );
	return { form: { kind: 'joined', of: [
		{ form: { kind: 'limb', line: ( [ [ 0.1, - 0.022, 0.0165 ], [ 0.084, - 0.0045, 0.0198 ], [ 0.066, 0.0035, 0.0172 ], [ 0.046, 0.0035, 0.0112 ], [ 0.026, 0, 0.0093 ], [ 0.012, 0.0005, 0.0112 ], [ 0.005, 0.0015, 0.0142 ] ] as const ).map( ( [ x, z, r ] ) => [ x * s, 0, z * s, r * s ] as const ) }, carved: [ { on: 'front', of: [ ...uprightOn( 1, mask( { wide: 0.032 * s, high: 0.03 * s, up, line: 0.0005 * s } ), 0.079 * s ), ...toes, ...uprightOn( 1, [ { line: [ [ - 0.012 * s, 0 ], [ 0.012 * s, 0 ] ], straight: true, wide: up, high: up } ], 0.026 * s ) ] } ] },
		foot,
	] } };

}
const EAR: Point[] = [ ...sharp( [ - 0.2, - 0.24 ] ), [ 0.22, - 0.26 ], [ 0.58, - 0.3 ], ...sharp( [ 0.95, - 0.32 ] ), [ 1, 0 ], ...sharp( [ 0.95, 0.32 ] ), [ 0.58, 0.3 ], [ 0.22, 0.26 ], ...sharp( [ - 0.2, 0.24 ] ) ], THROUGH: Point[] = [ ...sharp( [ 0.14, - 0.12 ] ), [ 0.36, - 0.135 ], [ 0.56, - 0.15 ], ...sharp( [ 0.76, - 0.16 ], [ 0.76, 0.16 ] ), [ 0.56, 0.15 ], [ 0.36, 0.135 ], ...sharp( [ 0.14, 0.12 ] ) ], EDGED: Point[] = [ [ 0.02, - 0.185 ], [ 0.22, - 0.2 ], [ 0.56, - 0.225 ], ...sharp( [ 0.855, - 0.24 ], [ 0.855, 0.24 ] ), [ 0.56, 0.225 ], [ 0.22, 0.2 ], [ 0.02, 0.185 ] ];
/** An ear as if in front, from 0 up. */
function earOf( as: 'upright' | 'dragon' | 'ring', high: number, up: number ): Placed {

	if ( as === 'upright' ) { const rim: Stroke[] = [ { line: scaled( EDGED, high ), wide: 0.032 * high, high: up, swell: 'round' } ]; return { form: { kind: 'joined', soft: 0.04 * high, of: [ { form: { kind: 'sawn', line: scaled( EAR, high ), holes: [ scaled( THROUGH, high ) ], thick: 0.13 * high }, at: [ 0, 0, 0.17 * high ], carved: [ { on: 'front', of: rim }, { on: 'back', of: rim } ] }, box( [ 0.2 * high, 0.46 * high, 0.32 * high ], [ - 0.04 * high, 0, 0.04 * high ] ) ] } }; }
	// ( a body that rears off the wall, its head bent back to it )
	if ( as === 'dragon' ) return { form: { kind: 'joined', soft: 0.035 * high, of: [
		{ form: { kind: 'limb', flat: 1.25, line: ( [ [ 0, - 0.05, 0.075 ], [ 0.1, 0.16, 0.07 ], [ 0.34, 0.33, 0.066 ], [ 0.62, 0.36, 0.064 ], [ 0.86, 0.25, 0.068 ], [ 0.97, 0.08, 0.074 ], [ 0.93, - 0.08, 0.06 ] ] as const ).map( ( [ x, z, r ] ) => [ x * high, 0, z * high, r * high ] as const ) } },
		{ form: { kind: 'limb', line: ( [ [ 0.98, 0.2, 0.045 ], [ 1.13, 0.27, 0.036 ], [ 1.17, 0.4, 0.02 ] ] as const ).map( ( [ x, z, r ] ) => [ x * high, 0, z * high, r * high ] as const ) } }, { form: { kind: 'limb', line: ( [ [ 0.2, 0.26, 0.045 ], [ 0.1, 0.4, 0.035 ], [ 0.17, 0.5, 0.018 ] ] as const ).map( ( [ x, z, r ] ) => [ x * high, 0, z * high, r * high ] as const ) } },
		...[ 1, - 1 ].map( ( e ): Placed => ( { form: { kind: 'ball', size: [ 0.055 * high, 0.055 * high, 0.055 * high ] }, at: [ 0.99 * high, e * 0.07 * high, 0.13 * high ] } ) ),
	] } };
	// ( the face of a beast that holds a ring )
	const r = 0.34 * high;
	return { form: { kind: 'joined', soft: 0.02 * high, of: [ { form: { kind: 'ball', size: [ 0.62 * high, 0.7 * high, 0.34 * high ] }, at: [ 0.62 * high, 0, 0 ], carved: [ { on: 'front', of: uprightOn( 1, mask( { wide: 0.62 * high, high: 0.5 * high, up: 1.5 * up, line: 0.012 * high } ), 0.02 * high ) } ] }, { form: { kind: 'limb', line: Array.from( { length: 25 }, ( _, k ) => { const a = TAU * k / 24; return [ 0.16 * high + r * Math.cos( a ), r * Math.sin( a ), ( 0.17 + 0.05 * Math.cos( a ) ) * high, 0.045 * high ] as const; } ) } } ] } };

}

const KNOBS: Record<Knob[ 'as' ], readonly Point[]> = {
	bud: [ [ 0, 0 ], ...sharp( [ 0, 0.33 ], [ 0.12, 0.33 ] ), [ 0.2, 0.22 ], [ 0.3, 0.27 ], [ 0.47, 0.41 ], [ 0.67, 0.37 ], [ 0.85, 0.19 ], [ 0.98, 0.04 ], [ 1, 0 ] ],
	pearl: [ [ 0, 0 ], ...sharp( [ 0, 0.36 ], [ 0.08, 0.36 ] ), [ 0.16, 0.2 ], [ 0.24, 0.22 ], [ 0.36, 0.38 ], [ 0.58, 0.44 ], [ 0.8, 0.36 ], [ 0.95, 0.17 ], [ 1, 0 ] ],
	spire: [ [ 0, 0 ], ...sharp( [ 0, 0.3 ], [ 0.05, 0.3 ] ), [ 0.12, 0.16 ], [ 0.17, 0.24 ], [ 0.22, 0.14 ], [ 0.27, 0.21 ], [ 0.32, 0.12 ], [ 0.37, 0.18 ], [ 0.42, 0.1 ], [ 0.47, 0.15 ], [ 0.52, 0.07 ], [ 0.62, 0.06 ], [ 0.7, 0.12 ], [ 0.78, 0.13 ], [ 0.87, 0.07 ], [ 1, 0 ] ],
	ring: [ [ 0, 0 ], ...sharp( [ 0, 0.34 ] ), [ 0.08, 0.3 ], [ 0.2, 0.12 ], [ 0.3, 0.1 ], [ 0.34, 0 ] ],
	lotus: [ [ 0, 0 ], ...sharp( [ 0, 0.3 ], [ 0.06, 0.3 ] ), [ 0.16, 0.17 ], [ 0.3, 0.42 ], [ 0.42, 0.5 ], [ 0.52, 0.45 ], [ 0.6, 0.3 ], [ 0.8, 0.2 ], [ 1, 0 ] ],
};
function knobOf( { as, high, stuff }: Knob, own: Stuff ): Placed[] {

	const petals: Carving[] = as === 'bud' || as === 'lotus' ? [ { on: 'round', times: 8, of: [ { line: petal( 0.28 * high, ( as === 'bud' ? 0.8 : 0.55 ) * high, 0.15 * high, 0.8, 0.6 ), filled: true, high: 0.03 * high, over: 0.06 * high, lift: 0.35, round: { deep: 0.011 * high, wide: 0.02 * high } } ] } ] : [];
	return [ { form: { kind: 'turned', line: scaled( KNOBS[ as ], high ) }, carved: petals, soft: ( stuff ?? own ).up }, ...as === 'ring' ? [ { form: { kind: 'limb', line: Array.from( { length: 25 }, ( _, k ) => { const a = TAU * k / 24; return [ ( 0.64 - 0.34 * Math.cos( a ) ) * high, 0.34 * high * Math.sin( a ), 0, 0.085 * high ] as const; } ) } } as Placed ] : [] ];

}

/** The outline of an opening, up along x, 1 high. */
const CUT: Record<Openings[ 'as' ], ( wide: number ) => Point[]> = {
	leaf: ( w ) => petal( - 0.5, 0.5, w / 2, 0.75, 0.3 ).map( ( [ x, y ] ): Point => [ y, x ] ), round: ( w ) => Array.from( { length: 24 }, ( _, k ): Point => [ 0.5 * Math.cos( TAU * k / 24 ), w / 2 * Math.sin( TAU * k / 24 ) ] ),
	arch: ( w ) => [ ...sharp( [ - 0.5, w / 2 ] ), [ 0.1, w / 2 ], [ 0.36, 0.3 * w ], ...sharp( [ 0.5, 0 ] ), [ 0.36, - 0.3 * w ], [ 0.1, - w / 2 ], ...sharp( [ - 0.5, - w / 2 ] ) ],
	cloud: ( w ) => [ ...sharp( [ - 0.5, 0 ] ), [ - 0.34, 0.2 * w ], [ - 0.12, 0.5 * w ], [ 0.12, 0.46 * w ], ...sharp( [ 0.18, 0.3 * w ] ), [ 0.36, 0.3 * w ], ...sharp( [ 0.5, 0 ] ), [ 0.36, - 0.3 * w ], ...sharp( [ 0.18, - 0.3 * w ] ), [ 0.12, - 0.46 * w ], [ - 0.12, - 0.5 * w ], [ - 0.34, - 0.2 * w ] ],
};
/** Cut through a wall from its side. */
function pierced( { as, count, between: [ a, b ], wide }: Openings, line: readonly Point[] ): Placed[] {

	const h = b - a, r = reach( line, ( a + b ) / 2 ), w = wide ?? 0.62 * TAU * r / count;
	return Array.from( { length: count }, ( _, k ) => about( TAU * ( k + 0.5 ) / count, r, { form: { kind: 'sawn', line: scaled( CUT[ as ]( w / h ), h, [ ( a + b ) / 2, 0 ] ), thick: 1.1 * r }, less: true } ) );

}
/** Cut through a lid from above: `between` are radii. */
function vents( { as, count, between: [ a, b ], wide }: Openings ): Placed[] {

	const h = b - a, m = ( a + b ) / 2, w = wide ?? 0.62 * TAU * m / count, shape = scaled( CUT[ as ]( w / h ), h, [ m, 0 ] );
	return Array.from( { length: count }, ( _, k ): Placed => { const t = TAU * k / count, c = Math.cos( t ), s = Math.sin( t ); return { form: { kind: 'sawn', line: shape.map( ( [ x, y ] ): Point => [ x * c - y * s, x * s + y * c ] ), thick: 1 }, turn: [ 0, Math.PI / 2, 0 ], less: true }; } );

}

const mirrored = ( line: readonly Point[], top: number ): Point[] => line.map( ( [ h, r ] ): Point => [ top - h, r ] ).reverse();
/** Its outside, a line from the axis to the axis, and what is taken out of it. `line` runs from below upward, open at its top, or at its foot where it stands `over` something. */
function shell( line: readonly Point[], wall: number | undefined, floor: number, over = false ): [ Point[], Point[]? ] {

	const [ first, second ] = line, last = line[ line.length - 1 ], before = line[ line.length - 2 ], edge = ( p: Point, q: Point ) => p[ 0 ] !== q[ 0 ] || p[ 1 ] !== q[ 1 ], top = Math.max( ...line.map( ( p ) => p[ 0 ] ) ), low = Math.min( ...line.map( ( p ) => p[ 0 ] ) );
	const out: Point[] = [ [ low, 0 ], ...over && edge( first, second ) ? [ first ] : [], ...line, ...! last[ 1 ] ? [] : [ ...! over && edge( last, before ) ? [ last ] : [], [ top, 0 ] as Point ] ];
	return [ out, wall ? over ? mirrored( hollowed( mirrored( [ ...line, ...last[ 1 ] ? [ [ top, 0 ] as Point ] : [] ], top ), wall, floor ), top ) : hollowed( [ [ line[ 0 ][ 0 ], 0 ], ...line ], wall, low + floor ) : undefined ];

}
/** A vessel, or whatever else is made as one. */
export function vesselOf( { stuff, line, wall, floor = 1.6 * ( wall ?? 0 ), over, outline, ribs, bands = [], openings = [], legs, ears, loop, lid, tied, leans = 0, holds, arched }: Vessel ): Item {

	const top = Math.max( ...line.map( ( p ) => p[ 0 ] ) ), low = Math.min( ...line.map( ( p ) => p[ 0 ] ) ), broad = Math.max( ...line.map( ( p ) => p[ 1 ] ) ), section = outline && outlineOf( outline );
	const [ body, inside ] = shell( line, wall, over ? 1.2 * ( wall ?? 0 ) : floor, over ), on: Placed[] = [ { form: { kind: 'turned', line: body, section, ribs }, carved: girdled( stuff, line, bands, outline ) } ];
	if ( legs ) { const { as, count, high, out = reach( line, low + 0.35 * high ) - 0.14 * high } = legs; for ( let k = 0; k < count; k ++ ) on.push( about( TAU * ( count === 4 ? k + 0.5 : k ) / count, out, legOf( as, high ) ) ); }
	if ( ears ) { const { as, at, high, count = 2 } = ears, r = Math.min( reach( line, at ), reach( line, Math.min( top, at + ( as === 'upright' ? 0.12 : 0.6 ) * high ) ) ); for ( let k = 0; k < count; k ++ ) { const ear = about( Math.PI / 2 + TAU * k / count, r, earOf( as, high, stuff.up ) ); on.push( { ...ear, at: [ at, ear.at![ 1 ], ear.at![ 2 ] ], soft: 1.5 * stuff.up } ); } }
	if ( loop ) on.push( { form: { kind: 'limb', flat: 0.9, line: Array.from( { length: 17 }, ( _, k ) => { const a = Math.PI * k / 16; return [ top - 0.06 * loop + loop * Math.sin( a ), 0.52 * loop * Math.cos( a ), 0, 0.12 * loop ] as const; } ) }, soft: 0.05 * loop } );
	if ( inside ) on.push( { form: { kind: 'turned', line: inside, section, ribs }, less: true, soft: 0.25 * wall! } );
	if ( arched ) { const r = ( broad * broad + arched * arched ) / 2 / arched; on.push( { form: { kind: 'turned', line: sharp( [ - 2 * broad, 0 ], [ - 2 * broad, r ], [ 2 * broad, r ], [ 2 * broad, 0 ] ) }, turn: [ 0, Math.PI / 2, 0 ], at: [ low + arched - r, 0, 0 ], less: true, soft: 0.0006 } ); }
	for ( const n of openings ) on.push( ...pierced( n, line ) );
	const tall = lid ? lid.at + Math.max( ...lid.line.map( ( p ) => p[ 0 ] ) ) + ( lid.knob?.high ?? 0 ) : top + ( loop ?? 0 ), made = lid?.stuff ?? stuff, pieces: Pieces = {
		body: { by: 'forming', turn: STAND, of: { ...stuff.look, fine: Math.min( stuff.look.fine, Math.max( 0.0004, 0.011 * broad ) ), form: { kind: 'joined', soft: 2 * stuff.up, of: leans ? on.map( ( p ): Placed => ( { ...p, at: [ - ( low + top ) / 2, 0, 0 ] } ) ) : on } }, ...leans && { along: [ [ 0, low, 0 ], [ 0.2 * leans, low + 0.3 * ( top - low ), 0 ], [ - 0.2 * leans, low + 0.6 * ( top - low ), 0 ], [ - leans, top, 0 ] ] as Vec[], turn: undefined } },
		...drawnOn( 'drawn', 'body', stuff, line, bands, outline ),
	};
	if ( lid ) {

		const { line: up, at, wall: thick, bands: round = [], openings: vent, knob, rings, ribs: folds, lifts = 0.04 + 0.6 * broad } = lid, head = Math.max( ...up.map( ( p ) => p[ 0 ] ) ), [ cover, under ] = shell( up, thick, 1.2 * ( thick ?? 0 ), true ), form: Placed[] = [ { form: { kind: 'turned', section, ribs: folds, line: cover }, carved: [ ...girdled( made, up, round, outline ), ...rings ? put( ringsOf( made, rings ), 'carved', 'far' ) : [] ] }, ...under ? [ { form: { kind: 'turned', section, line: under }, less: true } as Placed ] : [], ...vent ? vents( vent ) : [] ];
		const k = knob && knobOf( knob, made );
		if ( k && ! knob.stuff ) form.push( ...k.map( ( p ): Placed => ( { ...p, at: [ head - 0.03 * knob.high, 0, 0 ] } ) ) );
		pieces.lid = { by: 'forming', moves: 'lid', turn: STAND, at: [ - leans, at, 0 ], of: { ...made.look, form: { kind: 'joined', soft: made.up, of: form } } };
		if ( k && knob.stuff ) pieces.knob = { by: 'forming', moves: 'lid', turn: STAND, at: [ - leans, at + head - 0.02 * knob.high, 0 ], of: { ...knob.stuff.look, form: { kind: 'joined', of: k } } };
		Object.assign( pieces, Object.fromEntries( Object.entries( drawnOn( 'lidDrawn', 'lid', made, up, round, outline, at ) ).map( ( [ n, p ] ) => [ n, { ...p, moves: 'lid' } ] ) ) );
		return finished( pieces, { lid: { about: [ 0, 0, 0 ], way: [ 0, 1, 0 ], by: lifts, slides: true } } );

	}
	return finished( pieces );
	function finished( all: Pieces, moves?: Item[ 'moves' ] ): Item {

		if ( tied ) Object.assign( all, hanging( 'tassel', 'body', tied, line, tied.at, tied.turns ) );
		const mid = low + 0.45 * ( top - low ), held: Item[ 'grips' ] = loop ? { loop: { from: [ - 0.1 * loop, top + 0.88 * loop, 0 ], to: [ 0.1 * loop, top + 0.88 * loop, 0 ], palm: [ 0, - 1, 0 ], worn: 0.3 } } : { body: { from: [ 0, mid - 0.012, 0 ], to: [ 0, mid + 0.012, 0 ], palm: [ 0, 0, - 1 ], between: broad > 0.03, worn: 0.1 } };
		return { pieces: all, moves, grips: { ...held, ...lid && { lid: { from: [ - leans, tall - 0.008, 0 ], to: [ - leans, tall - 0.002, 0 ], palm: [ 0, - 1, 0 ], part: 'lid', worn: 0.2 } } }, ...holds && { holds: { of: 'water', room: holds / 1000 } } };

	}

}

/** The line of a tower of storeys: each a wall and over it a roof whose rim stands out and turns up. */
export const storeys = ( count: number, radius: number, high: number, less = 0.86 ): Point[] => Array.from( { length: count }, ( _, k ) => {

	const q = less ** k, all = ( 1 - less ** count ) / ( 1 - less ), y = high * ( 1 - q ) / ( 1 - less ) / all, h = high * q / all, r = radius * q, next = r * less, at = ( u: number, w: number ): Point => [ y + u * h, w ];
	return [ ...twice( at( 0, 1.12 * r ), at( 0.09, 1.12 * r ), at( 0.09, r ), at( 0.6, r ) ), at( 0.68, 1.18 * r ), ...twice( at( 0.71, 1.36 * r ), at( 0.76, 1.38 * r ) ), at( 0.8, 1.2 * r ), at( 0.88, 1.04 * r ), ...twice( at( 1, 1.06 * next ) ) ];

} ).flat();
/** Where in it a storey's wall lies. */
export const storey = ( k: number, count: number, high: number, less = 0.86 ): Point => { const q = less ** k, all = ( 1 - less ** count ) / ( 1 - less ), y = high * ( 1 - q ) / ( 1 - less ) / all, h = high * q / all; return [ y + 0.13 * h, y + 0.56 * h ]; };
