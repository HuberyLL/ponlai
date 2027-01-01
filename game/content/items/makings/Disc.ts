// What is flat and round and has a face: a mirror, a shield, the plate a formation is governed from, a compass, a wheel
// with a cutting edge that is thrown.
//
// It is a plate about an axis that looks at whoever holds it. Its rim goes by any outline, its face may swell, and what
// is on the face is a list of rings: figures drawn with ruler and compasses ( making/Rounds.ts ), or bands of ornament
// bent round. Stones sit in sockets, a boss or a stone in the middle.
import { type HeldItem as Item, type Placed, type Point, type DrawnRound as Round, type DrawnStroke as Stroke, bentRound, crystalOf, ringed, roundOf } from '../../../../packages/render/making.ts';
import { type By, type Hung, type Ornament, type Outline, type Pieces, type Stuff, FORWARD, TAU, filling, inked, outlineOf, put, trailing, twice } from './Kit.ts';

/** A ring of its face: a figure, or an ornament bent round so many times. */
export type RingOf = Round | { from: number; to: number; times: number; of: readonly Ornament[] };
export interface Disc {
	stuff: Stuff;
	radius: number;
	/** in its middle, or where its rim begins */
	thick: number;
	outline?: Outline;
	/** a border that stands over the face: how broad, how high */
	rim?: { wide: number; high: number };
	/** how far its middle swells toward one: a shield is hollow behind by as much */
	swells?: number;
	/** ground to an edge from so far in */
	keen?: number;
	/** open in the middle: a wheel */
	open?: number;
	rings?: readonly RingOf[];
	by?: By;
	/** over the whole of its face, whatever of it lies within a radius */
	face?: { of: readonly Ornament[]; within: number };
	/** what is behind it */
	behind?: readonly RingOf[];
	/** stones set round it: how many, at which radius, how large, of what; `cut`: as crystals and not as drops */
	stones?: ReadonlyArray<{ count: number; at: number; r: number; of: readonly Stuff[]; cut?: boolean; shift?: number }>;
	/** what stands in its middle: a knob a cord goes through, or a stone or a mirror of other stuff in a rim */
	boss?: { as: 'knob' | 'set'; r: number; high: number; stuff?: Stuff };
	/** its other side is polished, of this */
	polished?: Stuff;
	/** a handle behind, of wood or bound bronze */
	bar?: Stuff;
	hung?: Hung;
}

const isRound = ( n: RingOf ): n is Round => 'as' in n;
/** The drawing of the rings of something round, seen from before it. */
export function ringsOf( stuff: Stuff, rings: readonly RingOf[] ): Stroke[] {

	return rings.flatMap( ( n ) => {

		if ( isRound( n ) ) return roundOf( [ n ], { high: stuff.up, swell: 'flat' } );
		const m = ( n.from + n.to ) / 2, one = TAU * m / n.times;
		return ringed( bentRound( filling( stuff, n.of, [ one, n.to - n.from ] ), m ), n.times );

	} );

}

export function discOf( { stuff, radius: R, thick, outline, rim, swells = 0, keen, open = 0, rings = [], by = 'carved', face: all, behind = [], stones = [], boss, polished, bar, hung }: Disc ): Item {

	// ( its face lies before the middle of what is carved, for only so much of a form bears what is laid on its front )
	const { wide: w, high: h } = rim ?? { wide: 0, high: 0 }, inner = R - w, f = thick / 2, face = ( r: number ) => f + swells * ( 1 - ( Math.min( r, inner ) / inner ) ** 2 ), back = ( r: number ) => face( Math.min( r, inner ) ) - thick, steps = swells ? [ 0.92, 0.8, 0.65, 0.5, 0.35, 0.2 ].filter( ( k ) => k * inner > open * 1.05 ) : [], shaped = outline && outlineOf( outline ), toothed = keen && shaped && typeof outline === 'object' && 'teeth' in outline ? shaped.map( ( [ x, y ] ): Point => [ x * R, y * R ] ) : undefined, a = shaped ? 0 : open;
	const outer: Point[] = keen ? [ ...twice( [ - 0.0003, R ], [ 0.0003, R ], [ f, R - keen ] ) ] : rim ? [ ...twice( [ f + 0.6 * h, R ], [ f + h, R - 0.12 * w ], [ f + h, R - 0.86 * w ], [ f, inner ] ) ] : twice( [ 0.35 * thick, R ], [ f, R - 0.15 * thick ] );
	const line: Point[] = [ ...twice( [ back( a ), a ] ), ...steps.map( ( k ): Point => [ back( k * inner ), k * inner ] ).reverse(), ...keen ? twice( [ - f, R - keen ] ) : twice( [ - f, R - 0.12 * Math.max( w, thick ) ] ), ...outer, ...steps.map( ( k ): Point => [ face( k * inner ), k * inner ] ), ...a ? twice( [ face( a ), a ] ) : [ [ face( 0 ), 0 ] as Point ] ];
	const z = ( r: number ) => face( r ) + ( r > inner ? h : 0 ), socket = ( r: number, x: number, y: number, at: number, s: Stuff ): Placed => ( { form: { kind: 'turned', line: [ [ - 0.35 * r, 0 ], [ - 0.35 * r, 1.45 * r ], [ 0.12 * r, 1.36 * r ], [ 0.3 * r, 1.18 * r ], [ 0.22 * r, 1.02 * r ], [ - 0.2 * r, 0.94 * r ], [ - 0.2 * r, 0 ] ] }, at: [ x, y, at ], turn: FORWARD, soft: s.up } );
	const places = stones.flatMap( ( { count, at, r, of, cut, shift = 0 }, i ) => Array.from( { length: count }, ( _, k ) => { const t = Math.PI / 2 - TAU * ( k + shift ) / count; return { x: at * Math.cos( t ), y: at * Math.sin( t ), z: z( at ), r, of: of[ k % of.length ], cut, name: `stone${ i }.${ k }`, seed: 3 + 7 * i + k }; } ) );
	const strokes = [ ...ringsOf( stuff, rings ), ...all ? filling( stuff, all.of, [ 2 * all.within, 2 * all.within ] ).filter( ( s ) => Math.hypot( ...[ 0, 1 ].map( ( k ) => s.line.slice( 1 ).reduce( ( sum, p ) => sum + p[ k ] / ( s.line.length - 1 ), 0 ) ) ) < all.within ) : [] ], rear = ringsOf( stuff, behind );
	const pieces: Pieces = {
		plate: { by: 'forming', of: { ...stuff.look, fine: Math.min( stuff.look.fine, Math.max( 0.0004, 0.0075 * R ) ), form: { kind: 'joined', soft: stuff.up, of: [
			// ( teeth are ground each along its own two sides, anything else round and round )
			( toothed ? { form: { kind: 'blade', straight: true, line: toothed, thick, edge: { line: [ ...toothed, toothed[ 0 ] ], wide: keen!, as: 'flat', keen: 0.0005 } } } : { form: { kind: 'turned', line: a ? line : [ [ back( 0 ), 0 ], ...line.slice( 2 ) ], straight: ! swells, hollow: a > 0, section: shaped }, turn: FORWARD } ) as Placed,
			...shaped && open ? [ { form: { kind: 'turned', line: twice( [ - 1, 0 ], [ - 1, open ], [ 1, open ], [ 1, 0 ] ) }, turn: FORWARD, less: true } as Placed ] : [],
			...places.map( ( p ) => socket( p.r, p.x, p.y, p.z, stuff ) ),
			...boss?.as === 'knob' ? [ { form: { kind: 'ball', size: [ 2 * boss.r, 2 * boss.r, 2 * boss.high ] }, at: [ 0, 0, z( 0 ) ] } as Placed, { form: { kind: 'limb', line: [ [ - 2 * boss.r, 0, z( 0 ) + 0.42 * boss.high, 0.2 * boss.high ], [ 2 * boss.r, 0, z( 0 ) + 0.42 * boss.high, 0.2 * boss.high ] ] }, less: true, soft: 0.0006 } as Placed ] : boss ? [ socket( boss.r, 0, 0, z( 0 ), stuff ) ] : [],
		] }, carved: [ ...put( strokes, by, 'front' ), ...put( rear, by, 'back' ) ] } },
		...by === 'drawn' && strokes.length && { drawn: { by: 'tracing', of: stuff.ink, onto: [ 'plate' ], at: [ 0, 0, swells + 0.05 ], strokes: inked( stuff, strokes ) } },
		...Object.fromEntries( places.map( ( p ) => [ p.name, { by: 'forming', at: [ p.x, p.y, p.z - 0.15 * p.r ], turn: p.cut ? FORWARD : undefined, of: { ...p.of.look, form: p.cut ? crystalOf( { long: 1.05 * p.r, thick: 2 * p.r, sides: 8, steep: 0.62, uneven: 0.06 }, p.seed ) : { kind: 'ball', size: [ 1.98 * p.r, 1.98 * p.r, 1.3 * p.r ] } } } as const ] ) ),
		...boss?.as === 'set' && { boss: { by: 'forming', turn: FORWARD, at: [ 0, 0, z( 0 ) - 0.1 * boss.r ], of: { ...( boss.stuff ?? stuff ).look, form: { kind: 'turned', line: [ [ 0, 0 ], ...twice( [ 0, 0.97 * boss.r ] ), [ 0.45 * boss.high, 0.86 * boss.r ], [ 0.85 * boss.high, 0.5 * boss.r ], [ boss.high, 0 ] ] } } } },
		...polished && { polished: { by: 'forming', turn: FORWARD, at: [ 0, 0, back( 0 ) ], of: { ...polished.look, form: { kind: 'turned', section: shaped, line: [ [ - 0.0012, 0 ], [ - 0.0009, 0.7 * R ], ...twice( [ - 0.0004, 0.985 * R ], [ 0.0006, 0.985 * R ] ), [ 0.0006, 0 ] ] } } } },
		...bar && { bar: { by: 'forming', at: [ 0, 0, back( 0 ) ], of: { ...bar.look, form: { kind: 'limb', line: ( [ [ - 0.068, back( 0.068 ) - back( 0 ) - 0.0068, 0.0085 ], [ - 0.055, - 0.012, 0.008 ], [ - 0.03, - 0.029, 0.0095 ], [ 0, - 0.033, 0.011 ], [ 0.03, - 0.029, 0.0095 ], [ 0.055, - 0.012, 0.008 ], [ 0.068, back( 0.068 ) - back( 0 ) - 0.0068, 0.0085 ] ] as const ).map( ( [ y, at, r ] ) => [ 0, y, at, r ] as const ) } } } },
		...hung && ( boss?.as === 'knob' ? trailing( 'tassel', { ...hung, long: hung.long ?? 0.1 }, [ 0.9 * boss.r, - 0.2 * boss.r, z( 0 ) + 0.42 * boss.high ], - 1.25, z( 0.6 * R ) + stuff.up ) : {} ),
	};
	return { pieces, down: [ 0, 0, - 1 ], grips: { hand: bar ? { from: [ 0, - 0.04, back( 0 ) - 0.031 ], to: [ 0, 0.04, back( 0 ) - 0.031 ], palm: [ 0, 0, 1 ], worn: 0.4 } : toothed ? { from: [ - 0.12 * R, - 0.6 * R, 0 ], to: [ 0.12 * R, - 0.6 * R, 0 ], palm: [ 0, 1, 0 ], worn: 0.12 } : { from: [ - 0.3 * R, - 0.8 * R, 0 ], to: [ 0.3 * R, - 0.8 * R, 0 ], palm: [ 0, 1, 0 ], worn: 0.12 } } };

}
