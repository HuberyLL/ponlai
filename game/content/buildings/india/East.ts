// The buildings of the lands east of India as plans: a mountain of galleries with five towers like buds, a gate with
// faces, a mountain of terraces with bells, a tall temple, a golden bell, a hall under roofs in layers, a gate that is
// split in two with a tower of thatch, a house whose roof is a saddle. Each is a function of its numbers; what it is
// made of stands in a list ( Lists.ts ). Everything has its front toward + z.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Pile, type Roof, type Side, type Skeleton, type SteppedPlan, bones, fourfold, moved, onSide, pileHigh, piled, reachAt, roofOver, steppedRing, tapered, tipOf, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { about, flight, mass, oblong } from '../ancient/Shapes.ts';
import { along, coursed, ngon, put, round, spread } from './Shapes.ts';

const roof = ( of: string, sides: Side[], closing: Roof[ 'closing' ] = 'gables' ): Roof => ( { of, sides, closing, purlins: [], rafter: 0.12, thick: 0.1 } ), STILL: Side[ 'lifted' ] = { corner: 0, over: 1 }, NO_SWEEP: Side[ 'sweep' ] = { out: 0, up: 0, reach: 0 };
/** Two sides over an oblong, a gable at either end. */
const gabled = ( of: string, corners: readonly Corner[], high: number, rise: Side[ 'rise' ], over: number, lifted = STILL ): Roof => roof( of, roofOver( corners, high, rise, { as: 'gables', over }, NO_SWEEP, lifted ) );
/** What closes a gable: boards from one slope to the other, one over the other, so far in from the verge. */
function gableBoards( of: string, { sides: [ front, back ] }: Roof, which: 0 | 1, inset: number, step: number, from = tipOf( front ) ): Bar[] {

	const out: Bar[] = [], sign = which ? 1 : - 1;
	for ( let d = from; d < front.top - 0.1; ) {

		const a = sign * ( reachAt( front, which, d ) - inset ), b = - sign * ( reachAt( back, which ? 0 : 1, d ) - inset ), p = onSide( front, a, d ), q = onSide( back, b, d ), next = onSide( front, sign * ( reachAt( front, which, Math.min( front.top, d + 0.05 ) ) - inset ), Math.min( front.top, d + 0.05 ) ), climb = Math.max( 0.2, ( next[ 1 ] - p[ 1 ] ) / 0.05 );
		out.push( { as: 'strut', of, from: p, to: q, high: step * 1.02, wide: 0.06 } );
		d += step / climb;

	}
	return out;

}

/** Something else at the same places: the leaves in a frame, the carving on a board. */
const also = ( c: Skeleton[ 'corbels' ][ number ], of: string ): Skeleton[ 'corbels' ][ number ] => ( { ...c, of } );

// ---- the temples of the plain
/** A wall of theirs: a foot that is a mirror of its head, a row of women who stand on it. */
const KHMER_FOOT = ( high: number ) => coursed( [ [ 'mass', 'foot', high, { beside: true } ], [ 'band', 'slab', 0.12 * high, { set: - 0.42 } ], [ 'band', 'lotus', 0.13 * high, { set: - 0.3 } ], [ 'band', 'roll', 0.12 * high, { set: - 0.16 } ], [ 'band', 'groove', 0.1 * high ], [ 'band', 'roll', 0.12 * high, { set: - 0.06 } ], [ 'band', 'groove', 0.1 * high ], [ 'band', 'rising', 0.13 * high, { set: - 0.1 } ], [ 'band', 'slab', 0.12 * high, { set: - 0.26 } ], [ 'band', 'slab', 0.06 * high, { set: - 0.12 } ] ] );
/** A tower like a bud: a body with a door on every side, tiers that swell and close, small towers and gables of flame on every edge, a lotus. */
function budTower( at: Corner, foot: number, half: number, body: number, high: number, tiers = 8 ): Skeleton {

	const plan: SteppedPlan = { half: [ half, half ], steps: [ [ 0.76, 0.17 * half ], [ 0.52, 0.36 * half ] ] }, { widths, high: each } = tapered( tiers, 0.86 * high, [ [ 0, 1 ], [ 0.18, 1 ], [ 0.38, 0.92 ], [ 0.58, 0.77 ], [ 0.77, 0.56 ], [ 0.9, 0.38 ], [ 1, 0.27 ] ] ), k = each / 2.4;
	const pile: Pile = { plan, at, foot: foot + body, widths, high: each, layers: coursed( [ [ 'mass', 'tier', 0.5 * each, { set: 0.07 * half } ], [ 'band', 'tier line', 0.2 * each, { set: 0.04 * half, beside: true } ], [ 'mass', 'tier', 0.2 * each, { set: 0.07 * half } ], [ 'mass', 'tier', 0.3 * each, { set: 0.18 * half } ] ] ).layers, pieces: [ { of: 'bud', step: 0, at: 0.62, set: 0.03 * half, wide: 40, size: 1.5 * k }, { of: 'bud', step: 1, at: 0.62, set: 0.05 * half, wide: 40, size: 1.5 * k }, { of: 'flame gable', step: 2, at: 0.6, set: 0.05 * half, size: 0.72 * half } ] };
	return together( piled( { plan, at, foot, widths: [ 1 ], ...coursed( [ [ 'mass', 'tower wall', body, { beside: true } ], [ 'band', 'slab', 0.07 * body, { set: - 0.2 } ], [ 'band', 'lotus', 0.07 * body, { set: - 0.12 } ], [ 'band', 'maidens', 0.46 * body, { set: 0.03, only: [ 0, 1 ], beside: true } ], [ 'mass', 'tower wall', 0.6 * body ], [ 'band', 'rising', 0.1 * body ], [ 'band', 'tier line', 0.16 * body ] ] ) } ), piled( pile ), bones( { corbels: [ fourfold( 'flame door', [ 0, 1.36 * half ], foot, body / 5.2, { at } ), put( 'lotus head', [ [ at[ 0 ], foot + body + pileHigh( pile ) - 0.1, at[ 1 ] ] ], 0, 0.14 * high / 1.7 ) ] } ) );

}
/** A gallery along x, its outer face to the front: a wall with windows of turned bars on a foot, a roof of stone that swells like a keel. `long` between its ends. */
function gallery( long: number, wide: number, high: number, windows: number, open = false ): Skeleton {

	const h = wide / 2, line: Side[ 'rise' ] = [ [ - 0.55, - 0.3 ], [ 0, 0 ], [ 0.25 * h, 0.52 * h ], [ 0.6 * h, 0.95 * h ], [ h, 1.22 * h ] ], at = spread( windows, - long / 2 + long / windows / 2, long / 2 - long / windows / 2 );
	return bones( {
		grounds: [ mass( 'gallery wall', oblong( - long / 2, long / 2, - h, h ), 0, 0.28 * high ), mass( 'shade', oblong( - long / 2, long / 2, - h + 0.25, h - 0.3 ), 0.28 * high, 0.56 * high ), mass( 'gallery wall', oblong( - long / 2, long / 2, - h, h ), 0.84 * high, 0.16 * high ) ],
		corbels: [ put( open ? 'square post' : 'turned window', at.map( ( x ) => [ x, 0.28 * high, h - ( open ? 0.3 : 0.12 ) ] as const ), 0, 0.56 * high / 2 ), put( open ? 'square post' : 'turned window', at.map( ( x ) => [ x, 0.28 * high, - h + ( open ? 0.3 : 0.12 ) ] as const ), 2, 0.56 * high / 2 ) ], bands: [ along( 'slab', [ [ - long / 2, h ], [ long / 2, h ] ], 0, 0.3 ), along( 'tier line', [ [ - long / 2, h ], [ long / 2, h ] ], 0.88 * high, 0.36 ), along( 'tier line', [ [ long / 2, - h ], [ - long / 2, - h ] ], 0.88 * high, 0.36 ) ], roofs: [ gabled( 'stone roof', about( long, wide ), high + 0.15, line, 0 ) ],
	} );

}
export interface TempleMountain { base: { half: number; high: number; tiers: number }; stairs: { wide: number; run: number }; gallery: { half: number; wide: number; high: number }; corner: { half: number; body: number; high: number }; middle: { half: number; foot: number; body: number; high: number } }
/** The heart of a temple like a mountain: a steep foot in tiers, stairs one climbs on hands and feet, galleries round and across, a tower at each corner and a great one in the middle. */
export function templeMountain( { base, stairs, gallery: g, corner, middle }: TempleMountain ): Skeleton {

	const widths = Array.from( { length: base.tiers }, ( _, k ) => 1 - 0.034 * k ), H = base.high / widths.reduce( ( a, b ) => a + b, 0 ), plan: SteppedPlan = { half: [ base.half, base.half ], steps: [ [ 0.52, - 2.6 ], [ 0.2, - 0.6 ] ] }, top = base.high, G = g.half, turns = [ 0, 1, 2, 3 ];
	const wing = moved( gallery( 2 * ( G - corner.half ), g.wide, g.high, 14 ), [ 0, top, G ] ), across = moved( gallery( G - middle.half - 1, 0.9 * g.wide, g.high + 0.5, 5, true ), [ 0, top, ( G + middle.half ) / 2 ], Math.PI / 2 ), way = stairs.run, edge = base.half * widths[ base.tiers - 1 ] - 1.4;
	const steps = [ - 0.8 * G, 0, 0.8 * G ].map( ( x ) => bones( { flights: [ flight( 'stair', [ x, top, edge - 0.6 ], [ 0, 1 ], way, 0, stairs.wide, 0.34 ) ], grounds: [ - 1, 1 ].flatMap( ( e ) => [ 0, 1, 2 ].map( ( k ) => mass( 'foot', about( 1.3, way * ( 1 - k / 3 ) + 0.8, x + e * ( stairs.wide / 2 + 0.7 ), edge - 0.6 + way * ( 1 - k / 3 ) / 2 ), k * top / 3 - ( k ? 0.6 : 0 ), top / 3 + ( k ? 0.6 : 0 ) - 0.5 * k ) ) ), corbels: [ put( 'stair lion', [ - 1, 1 ].flatMap( ( e ) => [ 1, 2 ].map( ( k ) => [ x + e * ( stairs.wide / 2 + 0.7 ), k * top / 3 - 0.5 * ( k - 1 ) - 0.1, edge - 0.6 + way * ( 1 - k / 3 ) + 0.55 ] as const ) ), 0, 1.3 ) ] } ) );
	const around = together( wing, across, ...steps, bones( { corbels: [ put( 'flame porch', [ [ 0, top, G + g.wide / 2 + 0.2 ] ], 0, ( g.high + 1 ) / 4.6 ), put( 'flame porch', [ [ - 0.8 * G, top, G + g.wide / 2 + 0.1 ], [ 0.8 * G, top, G + g.wide / 2 + 0.1 ] ], 0, g.high / 4.6 ) ] } ) );
	return together( piled( { plan, foot: 0, widths, ...KHMER_FOOT( H ) } ), ...turns.map( ( k ) => moved( around, [ 0, 0, 0 ], k * Math.PI / 2 ) ), ...turns.map( ( k ) => budTower( [ [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ], [ - 1, 1 ] ][ k ].map( ( v ) => v * G ) as [ number, number ], top, corner.half, corner.body, corner.high ) ), piled( { plan: { half: [ middle.half + 1.6, middle.half + 1.6 ], steps: [ [ 0.6, 1.2 ] ] }, foot: top, widths: [ 1 ], ...KHMER_FOOT( middle.foot ) } ), budTower( [ 0, 0 ], top + middle.foot, middle.half, middle.body, middle.high, 9 ) );

}
export interface FaceGate { passage: readonly [ wide: number, high: number ]; body: { half: Corner; high: number }; middle: { half: number; face: number; high: number }; side: { out: number; half: number; face: number; high: number }; wall: readonly [ long: number, high: number ]; giants: number }
/** A gate whose towers are faces that look to every side; elephants with three heads carry its corners; two rows of giants before it hold a snake. */
export function faceGate( { passage: [ pw, ph ], body: { half: [ hx, hz ], high }, middle, side, wall: [ long, wh ], giants }: FaceGate ): Skeleton {

	const deep = 4, plan: SteppedPlan = { half: [ hx, hz ], steps: [ [ 0.7, 0.8 ], [ 0.4, 1.6 ], [ pw / 2 / hx, - deep, [ 0, 2 ] ] ] }, front = hz + 1.6, spring = 0.62 * ph, each = ( ph - spring ) / 6, corbelled = ( e: number, y: number, high: number, reach: number ) => [ - 1, 1 ].map( ( d ) => mass( 'tower wall', oblong( Math.min( d * ( pw / 2 + 0.05 ), d * ( pw / 2 - reach ) ), Math.max( d * ( pw / 2 + 0.05 ), d * ( pw / 2 - reach ) ), Math.min( e * ( hz - deep ), e * front ), Math.max( e * ( hz - deep ), e * front ) ), y, high ) ), crownOf = ( at: Corner, y: number, half: number, tall: number ) => { const pile: Pile = { plan: { half: [ half, half ], steps: [ [ 0.7, 0.14 * half ], [ 0.4, 0.28 * half ] ] }, at, foot: y, ...tapered( 4, 0.66 * tall, [ [ 0, 1 ], [ 0.4, 0.86 ], [ 1, 0.46 ] ] ), layers: coursed( [ [ 'mass', 'tier', 0.5, { set: 0.1 } ], [ 'mass', 'tier', 0.2 ], [ 'mass', 'tier', 0.3, { set: 0.2 } ] ] ).layers, pieces: [ { of: 'bud', step: 0, at: 0.6, set: 0.1, wide: 40, size: 0.42 * half }, { of: 'flame gable', step: 2, at: 0.6, set: 0.1, size: 0.6 * half } ] }; return together( piled( pile ), bones( { corbels: [ put( 'lotus head', [ [ at[ 0 ], y + pileHigh( pile ) - 0.05, at[ 1 ] ] ], 0, 0.34 * tall / 1.7 ) ] } ) ); };
	const faces = ( at: Corner, y: number, half: number, size: number, tall: number, sides?: readonly number[] ) => together( piled( { plan: { half: [ half, half ], steps: [ [ 0.74, 0.12 * half ] ] }, at, foot: y, widths: [ 1 ], ...coursed( [ [ 'mass', 'tower wall', size + 0.6 ] ] ) } ), bones( { corbels: [ fourfold( 'stone face', [ 0, 1.02 * half ], y + 0.15, size, { at, sides } ) ] } ), crownOf( at, y + size + 0.6, 0.98 * half, tall ) );
	const rail = giants ? [ - 1, 1 ].map( ( e ) => { const x = e * ( pw / 2 + 2.6 ), z0 = front + 6; return bones( { corbels: [ put( 'giant', Array.from( { length: giants }, ( _, k ) => [ x, 0, z0 + k * 1.75 ] as const ), e > 0 ? 3 : 1, 2.5 ), put( 'snake hood', [ [ x - e * 0.5, 0.5, z0 + giants * 1.75 + 0.4 ] ], 0, 3 ) ], bars: [ { as: 'strut', of: 'snake', from: [ x - e * 0.62, 1.05, z0 - 1.4 ], to: [ x - e * 0.5, 1.05, z0 + giants * 1.75 ], high: 0.46, wide: 0.46 } ], grounds: [ mass( 'foot', about( 2.4, giants * 1.75 + 3, x, z0 + giants * 0.875 - 0.6 ), - 0.4, 0.42 ) ] } ); } ) : [];
	return together(
		piled( { plan, foot: 0, widths: [ 1 ], ...coursed( [ [ 'mass', 'tower wall', high, { beside: true } ], [ 'band', 'slab', 0.4, { set: - 0.3 } ], [ 'band', 'lotus', 0.4, { set: - 0.2 } ], [ 'band', 'roll', 0.34, { set: - 0.1 } ], [ 'mass', 'tower wall', high - 2.2 ], [ 'band', 'rising', 0.4 ], [ 'band', 'tier line', 0.66 ] ] ) } ), bones( { grounds: [ mass( 'shade', oblong( - pw / 2, pw / 2, deep - hz - 0.1, hz - deep + 0.1 ), 0, ph ), ...[ 1, - 1 ].flatMap( ( e ) => [ ...[ 0, 1, 2, 3, 4, 5 ].flatMap( ( k ) => corbelled( e, spring + k * each, each, pw / 2 * ( k + 1 ) / 6.6 ) ), mass( 'tower wall', oblong( - pw / 2, pw / 2, Math.min( e * ( hz - deep ), e * front ), Math.max( e * ( hz - deep ), e * front ) ), ph, high - ph ) ] ), ...[ - 1, 1 ].map( ( e ) => mass( 'tower wall', oblong( e > 0 ? hx - 0.5 : - hx - long, e > 0 ? hx + long : - hx + 0.5, - 1.4, 1.4 ), 0, wh ) ) ], corbels: [ ...[ 0, 2 ].flatMap( ( s ) => [ put( 'three heads', [ - 1, 1 ].map( ( e ) => [ e * ( 0.4 * hx + 1.3 ), 0, ( s ? - 1 : 1 ) * ( hz + 1.1 ) ] as const ), s, high / 5.4 ) ] ), ...[ - 1, 1 ].map( ( e ) => put( 'wall bud', spread( Math.round( long / 1.05 ), hx + 1, hx + long - 0.4 ).map( ( x ) => [ e * x, wh, 1.1 ] as const ), 0, 1 ) ) ], bands: [ - 1, 1 ].map( ( e ) => along( 'tier line', e > 0 ? [ [ hx, 1.4 ], [ hx + long, 1.4 ] ] : [ [ - hx - long, 1.4 ], [ - hx, 1.4 ] ], wh - 0.6, 0.6 ) ) } ),
		faces( [ 0, 0 ], high, middle.half, middle.face, middle.high ), ...[ - 1, 1 ].map( ( e ) => faces( [ e * side.out, 0 ], high - 0.6, side.half, side.face, side.high, [ 0, 2, e > 0 ? 1 : 3 ] ) ), ...rail,
	);

}

// ---- the island of fire
export interface TerraceMountain { half: number; foot: number; terraces: { widths: readonly number[]; high: number }; rounds: ReadonlyArray<readonly [ radius: number, bells: number ]>; round: number; bell: { radius: number; high: number }; crown: { radius: number; high: number }; stair: number }
/** A mountain of terraces: five with corners in steps, along each a wall of pictures and a rail with people who sit in niches; three round ones with bells one can look into; a great bell on top. */
export function terraceMountain( { half, foot, terraces: { widths, high }, rounds, round: rh, bell, crown, stair }: TerraceMountain ): Skeleton {

	const plan: SteppedPlan = { half: [ 0.8 * half, 0.8 * half ], steps: [ [ 0.86, 0.066 * half ], [ 0.7, 0.13 * half ], [ 0.4, 0.2 * half ] ] }, pile: Pile = { plan, foot, widths, high, layers: coursed( [ [ 'mass', 'lava wall', high, { beside: true } ], [ 'band', 'slab', 0.09 * high, { set: - 0.4 } ], [ 'band', 'lotus', 0.08 * high, { set: - 0.25 } ], [ 'band', 'story', 0.3 * high, { set: 0.03 } ], [ 'band', 'slab', 0.07 * high ], [ 'band', 'story', 0.24 * high, { set: 0.03 } ], [ 'band', 'tier line', 0.13 * high ], [ 'band', 'slab', 0.09 * high, { set: - 0.1 } ] ] ).layers, pieces: [ ...[ 0, 1, 2, 3 ].flatMap( ( step ) => [ { of: 'sitting niche', step, at: 1, set: 0.55, wide: 5.2, size: 1 }, { of: 'jewel pair', step, at: 1, set: 0.6, wide: 5.2, size: 1 } ] ) ] }, body = piled( pile ), top = foot + pileHigh( pile );
	// ( the middle of every side is for the stairs )
	const clear = ( { at: [ x, , z ] }: { at: Vec } ) => Math.min( Math.abs( x ), Math.abs( z ) ) > stair + 0.9;
	body.corbels = body.corbels.map( ( c ) => ( { ...c, places: c.places.filter( clear ) } ) );
	const flights: Skeleton[ 'flights' ] = [], gates: Vec[] = [];
	let y = 0;
	for ( const [ k, w ] of [ 1.16, ...widths ].entries() ) { const h = k ? high * w : foot, edge = half * w; flights.push( flight( 'stair', [ 0, y + h, edge - 0.3 ], [ 0, 1 ], 1.15 * h, y, stair, 0.27 ) ); y += h; if ( k ) gates.push( [ 0, y, edge - 0.9 ] ); }
	const side = bones( { flights, corbels: [ put( 'monster gate', gates, 0, stair / 2.6 ), put( 'stair lion', [ - 1, 1 ].map( ( e ) => [ e * ( stair / 2 + 1 ), 0, half * 1.16 + 1.15 * foot - 0.4 ] as const ), 0, 1.7 ) ] } ), disc = ( r: number, at: number, h: number ) => mass( 'lava wall', ngon( 48, r ), at, h );
	const last = top + rounds.length * rh;
	return together(
		piled( { plan: { ...plan, half: [ 0.8 * half * 1.16, 0.8 * half * 1.16 ] }, foot: 0, widths: [ 1 ], ...coursed( [ [ 'mass', 'lava wall', foot, { beside: true } ], [ 'band', 'slab', 0.2 * foot, { set: - 0.5 } ], [ 'band', 'lotus', 0.16 * foot, { set: - 0.3 } ], [ 'mass', 'lava wall', 0.42 * foot ], [ 'band', 'slab', 0.22 * foot, { set: - 0.2 } ] ] ) } ), body, ...[ 0, 1, 2, 3 ].map( ( k ) => moved( side, [ 0, 0, 0 ], k * Math.PI / 2 ) ),
		bones( { grounds: rounds.map( ( [ r ], k ) => disc( r, top + k * rh, rh ) ), bands: rounds.map( ( [ r ], k ) => along( 'slab', ngon( 48, r ), top + ( k + 1 ) * rh - 0.4, 0.4, true ) ), corbels: [ ...rounds.map( ( [ r, n ], k ) => round( 'open bell', n, r - 1.35 * bell.radius, top + ( k + 1 ) * rh, bell.radius ) ), put( 'great bell', [ [ 0, last, 0 ] ], 0, crown.radius ) ] } ),
	);

}
export interface TallTemple { plinth: { half: number; high: number; rail: number }; body: { half: number; storeys: readonly number[] }; tower: { count: number; high: number; curve: readonly Point[] }; head: number; stair: { wide: number; run: number } }
/** A temple as tall as it is narrow: a square plinth with a rail of small bells round its walk, a body in the shape of a cross, tier on tier of ribbed bells up to the largest one. */
export function tallTemple( { plinth, body, tower: { count, high, curve }, head, stair }: TallTemple ): Skeleton {

	const plan: SteppedPlan = { half: [ body.half, body.half ], steps: [ [ 0.72, 0.17 * body.half ], [ 0.4, 0.4 * body.half ] ] }, { widths, high: each } = tapered( count, high, curve ), wall = coursed( body.storeys.flatMap( ( h ) => [ [ 'mass', 'lava wall', h, { beside: true } ], [ 'band', 'slab', 0.1 * h, { set: - 0.3 } ], [ 'band', 'lotus', 0.09 * h, { set: - 0.18 } ], [ 'band', 'gods', 0.5 * h, { set: 0.04 } ], [ 'band', 'slab', 0.08 * h ], [ 'band', 'monster row', 0.1 * h, { set: 0.03 } ], [ 'band', 'tier line', 0.13 * h, { set: - 0.08 } ] ] as const ) ), y = plinth.high, base = y + wall.high;
	const pile: Pile = { plan, foot: base, widths, high: each, layers: coursed( [ [ 'mass', 'lava wall', 0.42 * each, { set: 0.07 * body.half } ], [ 'mass', 'lava wall', 0.2 * each, { beside: true, set: 0.03 * body.half } ], [ 'band', 'tier line', 0.2 * each, { set: 0.03 * body.half } ], [ 'mass', 'lava wall', 0.38 * each, { set: 0.24 * body.half } ] ] ).layers, pieces: [ { of: 'jewel', step: 0, at: 0.6, set: 0.13 * body.half, wide: 40, size: 0.32 * each }, { of: 'jewel', step: 1, at: 0.6, set: 0.12 * body.half, wide: 40, size: 0.32 * each }, { of: 'jewel', step: 2, at: 0.6, set: 0.13 * body.half, wide: 1.6, size: 0.36 * each }, { of: 'monster niche', step: 2, at: 0, set: 0.06 * body.half, size: 0.55 * each / 2 } ] };
	const outer: SteppedPlan = { half: [ plinth.half, plinth.half ], steps: [ [ 0.5, 1.6 ] ] }, foot = piled( { plan: outer, foot: 0, widths: [ 1 ], ...coursed( [ [ 'mass', 'lava wall', y, { beside: true } ], [ 'band', 'slab', 0.12 * y, { set: - 0.4 } ], [ 'band', 'lotus', 0.12 * y, { set: - 0.25 } ], [ 'band', 'niche row', 0.44 * y, { set: 0.03 } ], [ 'band', 'slab', 0.1 * y ], [ 'band', 'tier line', 0.22 * y, { set: - 0.05 } ] ] ), pieces: [ 0, 1 ].map( ( step ) => ( { of: 'rail jewel', step, at: 1, set: 0.8, wide: 1.9, size: plinth.rail / 2.4 } ) ) } );
	foot.corbels = foot.corbels.map( ( c ) => ( { ...c, places: c.places.filter( ( { at: [ x, , z ] } ) => Math.min( Math.abs( x ), Math.abs( z ) ) > stair.wide / 2 + 1.2 ) } ) );
	const edge = plinth.half + 1.6, side = bones( { flights: [ flight( 'stair', [ 0, y, edge - 0.2 ], [ 0, 1 ], stair.run, 0, stair.wide, 0.28 ), flight( 'stair', [ 0, y + 2.4, 1.4 * body.half + 1.6 ], [ 0, 1 ], 2.6, y, 0.8 * stair.wide, 0.28 ) ], grounds: [ mass( 'lava wall', oblong( - 1.7, 1.7, body.half, 1.4 * body.half + 1.8 ), y, 2.4 ), ...[ - 1, 1 ].map( ( e ) => mass( 'lava wall', about( 0.9, stair.run, e * ( stair.wide / 2 + 0.45 ), edge + stair.run / 2 - 0.2 ), 0, 0.5 * y ) ) ], corbels: [ put( 'monster gate', [ [ 0, y, edge - 0.9 ] ], 0, stair.wide / 2.2 ), put( 'monster gate', [ [ 0, y + 2.4, 1.4 * body.half + 0.2 ] ], 0, stair.wide / 1.9 ), put( 'stair lion', [ - 1, 1 ].map( ( e ) => [ e * ( stair.wide / 2 + 0.5 ), 0.5 * y, edge + stair.run - 0.9 ] as const ), 0, 1.3 ) ] } );
	return together( foot, piled( { plan, foot: y, widths: [ 1 ], ...wall } ), piled( pile ), bones( { corbels: [ put( 'main jewel', [ [ 0, base + pileHigh( pile ) - 0.15, 0 ] ], 0, head ) ] } ), ...[ 0, 1, 2, 3 ].map( ( k ) => moved( side, [ 0, 0, 0 ], k * Math.PI / 2 ) ) );

}

// ---- the golden bell
export interface GoldenBell { /** half of its plinth, how high that is; how many small ones stand round it; the whole height */ half: number; plinth: number; around: number; high: number; small: number }
/** A bell of gold on terraces that are squares, then eight-sided, then round, drawn out to a needle; small ones in a ring at its foot. */
export function goldenBell( { half, plinth, around, high, small }: GoldenBell ): Skeleton {

	const plan: SteppedPlan = { half: [ half, half ], steps: [ [ 0.86, 0.05 * half ], [ 0.72, 0.1 * half ], [ 0.5, 0.15 * half ] ] }, k = ( high - plinth ) / 10, ring = steppedRing( { ...plan, half: [ half - 2.6, half - 2.6 ] } ), length = ring.reduce( ( t, [ x, z ], i ) => { const [ u, v ] = ring[ ( i + 1 ) % ring.length ]; return t + Math.hypot( u - x, v - z ); }, 0 ), spots: Array<{ at: Vec; side: number }> = [];
	ring.forEach( ( [ x, z ], i ) => { const [ u, v ] = ring[ ( i + 1 ) % ring.length ], l = Math.hypot( u - x, v - z ), n = Math.round( l / ( length / around ) ); for ( let j = 0; j < n; j ++ ) spots.push( { at: [ x + ( u - x ) * ( j + 0.5 ) / n, plinth, z + ( v - z ) * ( j + 0.5 ) / n ], side: Math.abs( v - z ) < 1e-6 ? ( u > x ? 0 : 2 ) : ( v < z ? 1 : 3 ) } ); } );
	return together(
		piled( { plan, foot: 0, widths: [ 1 ], ...coursed( [ [ 'mass', 'white plinth', plinth, { beside: true } ], [ 'band', 'slab', 0.14 * plinth, { set: - 0.4 } ], [ 'band', 'lotus', 0.12 * plinth, { set: - 0.25 } ], [ 'mass', 'white plinth', 0.42 * plinth ], [ 'band', 'lotus', 0.12 * plinth ], [ 'band', 'slab', 0.2 * plinth, { set: - 0.3 } ] ] ) } ),
		bones( { corbels: [ put( 'gold terraces', [ [ 0, plinth, 0 ] ], 0, k ), round( 'gold rings', 24, 0, plinth, k ), round( 'gold bell', 24, 0, plinth, k ), round( 'gold needle', 8, 0, plinth, k ), put( 'gold umbrella', [ [ 0, plinth + 8.55 * k, 0 ] ], 0, k ), round( 'gold petal', 28, 0.705 * k, plinth + 5.98 * k, 0.32 * k ), round( 'gold drop', 16, 1.33 * k, plinth + 4.5 * k, 0.5 * k ), ...[ 0, 1, 2, 3 ].map( ( side ) => put( 'small pagoda', spots.filter( ( s ) => s.side === side ).map( ( s ) => s.at ), side, small / 5 ) ), fourfold( 'small pagoda', [ 0.9 * half, 0.9 * half ], plinth, 1.7 * small / 5, { turned: true } ), fourfold( 'small pagoda', [ 0, 1.02 * half ], plinth, 1.9 * small / 5 ) ] } ),
		...[ 0, 1, 2, 3 ].map( ( side ) => moved( bones( { flights: [ flight( 'stair', [ 0, plinth, 1.15 * half ], [ 0, 1 ], 1.5 * plinth, 0, 5, 0.3 ) ], corbels: [ put( 'white lion', [ - 1, 1 ].map( ( e ) => [ e * 5.4, 0, 1.15 * half + 1.2 * plinth ] as const ), 0, 6 ) ] } ), [ 0, 0, 0 ], side * Math.PI / 2 ) ),
	);

}

// ---- the hall under roofs in layers
export interface LayeredHall { /** half its breadth inside the pillars, how high its walls */ half: number; high: number; plinth: number; /** along it from the middle to either end: where each roof ends, how high its ridge is over the walls */ sections: ReadonlyArray<readonly [ upto: number, ridge: number ]>; /** the layers down a slope: from how far out each begins to how far out it ends, shares of the half breadth, how steep, how far it lies under the one above */ layers: ReadonlyArray<readonly [ from: number, to: number, drop: number ]>; pillars: number; windows: number; gable?: boolean }
/** A hall whose roof is cut into layers: each slope into three, each lower and flatter than the one over it, and the ridge into lengths of which each slides out from under the next. */
export function layeredHall( { half: h, high, plinth: y0, sections, layers, pillars, windows }: LayeredHall ): Skeleton {

	const wall = y0 + high, long = sections[ sections.length - 1 ][ 0 ], inside = sections[ Math.max( 0, sections.length - 2 ) ][ 0 ], roofs: Roof[] = [], bars: Bar[] = [], corbels: Skeleton[ 'corbels' ] = [], bands: Skeleton[ 'bands' ] = [];
	sections.forEach( ( [ upto, ridge ], s ) => {

		const steep = [ 1.32, 0.98, 0.7, 0.6 ], share = layers.reduce( ( t, [ p, q ], j ) => t + ( q - p ) * h * steep[ j ], 0 );
		let y = wall + ridge;
		layers.forEach( ( [ a, b, drop ], i ) => {

			// ( along z: the ridge from the back to the front. A slope hangs a little between its ends )
			const run = ( b - a ) * h, falls = ( ridge - 0.2 ) * run * steep[ i ] / share - drop, x = b * h, foot = y - falls - drop, rise: Side[ 'rise' ] = [ [ - 0.35, - 0.12 ], [ 0, 0 ], [ 0.35 * run, 0.26 * falls ], [ 0.7 * run, 0.61 * falls ], [ run, falls ] ], over = i ? - 0.25 * i : 0, side = ( e: 1 | - 1 ): Side => ( { at: [ e * x, foot, 0 ], along: [ 0, 0, - e ], half: upto, rise, top: run, ends: [ { over }, { over } ], sweep: NO_SWEEP, lifted: STILL } );
			roofs.push( roof( i ? 'glazed skirt' : 'glazed roof', [ side( 1 ), side( - 1 ) ] ) );
			y = foot;

		} );
		// what closes its gable
		const top = roofs[ roofs.length - layers.length ], outermost = s === sections.length - 1, inset = outermost ? 0.5 : 0.25;
		for ( const which of [ 0, 1 ] as const ) { bars.push( ...gableBoards( 'gable board', top, which, inset, 0.36, 0 ) ); if ( outermost ) for ( let i = 1; i < layers.length; i ++ ) bars.push( ...gableBoards( 'gable board', roofs[ roofs.length - layers.length + i ], which, 1.3 + 0.35 * i, 0.36, 0 ) ); }
		for ( const e of [ 1, - 1 ] ) { const base = top.sides[ 0 ].at[ 1 ], w = layers[ 0 ][ 1 ] * h, z = e * ( upto - inset + 0.05 ); if ( outermost ) { corbels.push( put( 'gable field', [ [ 0, base, z ] ], e > 0 ? 0 : 2, 0.99 * w ), put( 'gold gable', [ [ 0, base, z ] ], e > 0 ? 0 : 2, 0.99 * w ) ); bands.push( along( 'gold line', e > 0 ? [ [ - w, z ], [ w, z ] ] : [ [ w, z ], [ - w, z ] ], base - 0.42, 0.42 ) ); } }

	} );
	const px = 0.86 * h, zs = spread( windows, - inside + 2 * inside / windows / 2, inside - 2 * inside / windows / 2 ), front = [ - 1, 1 ].flatMap( ( e ) => spread( pillars, - 0.84 * h, 0.84 * h ).map( ( x ) => [ x, y0, e * ( long - 1.1 ) ] as const ) ), sides = [ - 1, 1 ].flatMap( ( e ) => spread( windows + 1, - inside, inside ).map( ( z ) => [ e * 1.16 * h, y0, z ] as const ) );
	const windowsAt = [ put( 'crowned window', zs.map( ( z ) => [ px, y0 + 0.14 * high, - z ] as const ), 1, 0.68 * high / 4 ), put( 'crowned window', zs.map( ( z ) => [ - px, y0 + 0.14 * high, z ] as const ), 3, 0.68 * high / 4 ), put( 'crowned window', [ [ - 0.56 * h, y0 + 0.14 * high, inside ], [ 0.56 * h, y0 + 0.14 * high, inside ] ], 0, 0.68 * high / 4 ) ], door = put( 'crowned door', [ [ 0, y0, inside ] ], 0, 0.86 * high / 5 );
	corbels.push( put( 'white pillar', [ ...front, ...sides ], 0, high / 6 ), ...windowsAt, ...windowsAt.map( ( c ) => also( c, 'window leaves' ) ), door, also( door, 'door leaves' ), put( 'white lion', [ - 1, 1 ].map( ( e ) => [ e * 0.62 * h, 0, long + 2.6 ] as const ), 0, 2.2 ) );
	const beam = ( x: number, w: number, z0: number, z1: number ) => mass( 'red beam', oblong( x - w / 2, x + w / 2, z0, z1 ), wall - 0.5, 0.55 );
	return together( piled( { plan: { half: [ 1.3 * h, long + 0.8 ] }, foot: 0, widths: [ 1 ], ...coursed( [ [ 'mass', 'white plinth', y0, { beside: true } ], [ 'band', 'slab', 0.3 * y0, { set: - 0.2 } ], [ 'band', 'lotus', 0.3 * y0, { set: - 0.1 } ], [ 'band', 'slab', 0.4 * y0, { set: - 0.05 } ] ] ) } ), bones( { roofs, bars, corbels, bands: [ ...bands, along( 'white line', [ [ - px, inside ], [ px, inside ], [ px, - inside ], [ - px, - inside ] ], y0, 0.5, true ), along( 'gold line', [ [ - px, inside ], [ px, inside ], [ px, - inside ], [ - px, - inside ] ], wall - 0.6, 0.4, true ) ], flights: [ flight( 'stair', [ 0, y0, long + 0.7 ], [ 0, 1 ], 1.3 * y0, 0, 0.8 * h, 0.17 ) ], grounds: [ mass( 'white wall', about( 2 * px, 2 * inside ), y0, high ), beam( 1.16 * h, 0.34, - inside, inside ), beam( - 1.16 * h, 0.34, - inside, inside ), mass( 'red beam', about( 2.32 * h, 0.4, 0, long - 1.1 ), wall - 0.5, 0.55 ), mass( 'red beam', about( 2.32 * h, 0.4, 0, - long + 1.1 ), wall - 0.5, 0.55 ), ...[ 1, - 1 ].map( ( e ) => mass( 'red ceiling', oblong( - 1.1 * h, 1.1 * h, e > 0 ? inside : - long + 0.9, e > 0 ? long - 0.9 : - inside ), wall, 0.12 ) ) ] } ) );

}

// ---- the island of temples
export interface SplitGate { high: number; tiers: number; half: number; deep: number; gap: number; tower: { x: number; z: number; roofs: number; wide: number; base: number }; wall: readonly [ long: number, high: number ] }
/** A gate that is one tower cut through the middle and drawn apart, its two cut faces smooth; behind it a tower of thatch, eleven roofs over one another. */
export function splitGate( { high, tiers, half, deep, gap, tower, wall: [ long, wh ] }: SplitGate ): Skeleton {

	const { widths, high: each } = tapered( tiers, high, [ [ 0, 1 ], [ 0.25, 0.82 ], [ 0.5, 0.6 ], [ 0.75, 0.38 ], [ 1, 0.14 ] ] ), grounds: Skeleton[ 'grounds' ] = [], bands: Skeleton[ 'bands' ] = [], corbels: Skeleton[ 'corbels' ] = [], out: Skeleton[] = [], stair = 1.5;
	for ( const e of [ - 1, 1 ] as const ) {

		let y = stair;
		const box = ( w: number, d: number, more = 0 ): Corner[] => { const a = e * gap / 2, b = e * ( gap / 2 + w + more ); return oblong( Math.min( a, b ), Math.max( a, b ), - d / 2 - more, d / 2 + more ); };
		grounds.push( mass( 'tuff', box( 1.16 * half, 1.3 * deep ), 0, stair ) );
		widths.forEach( ( w, k ) => {

			const W = half * w, D = deep * ( 0.35 + 0.65 * w ), h = each * w, b = box( W, D ), line: Corner[] = e > 0 ? [ [ gap / 2, D / 2 ], [ gap / 2 + W, D / 2 ], [ gap / 2 + W, - D / 2 ], [ gap / 2, - D / 2 ] ] : [ [ - gap / 2, - D / 2 ], [ - gap / 2 - W, - D / 2 ], [ - gap / 2 - W, D / 2 ], [ - gap / 2, D / 2 ] ];
			grounds.push( mass( 'tuff', b, y, 0.16 * h ), mass( k % 2 ? 'tuff' : 'red wall', box( 0.93 * W, 0.92 * D ), y + 0.16 * h, 0.52 * h ), mass( 'tuff', box( W, D, 0.03 ), y + 0.68 * h, 0.14 * h ), mass( 'tuff', box( W, D, 0.1 ), y + 0.82 * h, 0.18 * h ) );
			bands.push( along( 'tuff line', line, y + 0.6 * h, 0.2 * h ) );
			const x = e * ( gap / 2 + W - 0.05 ), s = 0.62 * h;
			corbels.push( put( e > 0 ? 'right wing' : 'left wing', [ [ x, y + h, D / 2 - 0.1 ] ], 0, 1.35 * s ), put( e > 0 ? 'left wing' : 'right wing', [ [ x, y + h, - D / 2 + 0.1 ] ], 2, 1.35 * s ), put( e > 0 ? 'right wing' : 'left wing', [ [ x - e * 0.25 * W, y + h, D / 2 - 0.02 ] ], 0, 0.9 * s ) );
			if ( k < tiers - 2 ) corbels.push( put( k ? 'tuff face' : 'tuff panel', [ [ e * ( gap / 2 + 0.52 * W ), y + 0.42 * h, 0.46 * D ] ], 0, 0.5 * h ) );
			y += h;

		} );
		const x0 = gap / 2 + 1.05 * half, wall = ( a: number, b: number ) => oblong( Math.min( e * a, e * b ), Math.max( e * a, e * b ), - 0.35, 0.35 );
		grounds.push( mass( 'tuff', wall( x0, x0 + long ), 0, 0.3 * wh ), mass( 'red wall', wall( x0, x0 + long ), 0.3 * wh, 0.5 * wh ), mass( 'tuff', wall( x0, x0 + long + 0.1 ), 0.8 * wh, 0.2 * wh ), ...spread( Math.round( long / 3.4 ) + 1, x0 + 0.4, x0 + long - 0.4 ).flatMap( ( x ) => [ mass( 'tuff', about( 0.9, 1, e * x ), 0, 1.12 * wh ), mass( 'tuff', about( 1.15, 1.25, e * x ), 1.12 * wh, 0.14 * wh ) ] ) );
		corbels.push( put( 'wall crown', spread( Math.round( long / 3.4 ) + 1, x0 + 0.4, x0 + long - 0.4 ).map( ( x ) => [ e * x, 1.26 * wh, 0 ] as const ), 0, 0.42 * wh ), put( 'guardian', [ [ e * ( gap / 2 + 0.9 * half ), 0, 0.66 * deep + 1.4 ] ], 0, 2.1 ) );

	}
	out.push( bones( { grounds, bands, corbels, flights: [ flight( 'stair', [ 0, stair, 0.62 * deep ], [ 0, 1 ], 2.6, 0, gap + 0.8, 0.19 ) ] } ), bones( { grounds: [ mass( 'tuff', oblong( - gap / 2, gap / 2, - 0.62 * deep, 0.62 * deep ), 0, stair ) ] } ) );
	// the tower: a cell of wood on a high foot, roofs that shrink by one ratio
	const { x, z, roofs: n, wide, base } = tower, at: Corner = [ x, z ];
	out.push( piled( { plan: { half: [ 0.36 * wide, 0.36 * wide ], steps: [ [ 0.6, 0.18 ] ] }, at, foot: 0, widths: [ 1 ], ...coursed( [ [ 'mass', 'tuff', base, { beside: true } ], [ 'band', 'tuff line', 0.2 * base, { set: - 0.3 } ], [ 'mass', 'red wall', 0.4 * base ], [ 'band', 'tuff line', 0.4 * base, { set: - 0.2 } ] ] ) } ) );
	let y = base, w = wide;
	const roofs: Roof[] = [], cells: Skeleton[ 'grounds' ] = [];
	for ( let k = 0; k < n; k ++ ) {

		const c = 0.24 * w + ( k ? 0.02 : 0.05 ) * w, cell = k ? 0.115 * w + 0.36 : 1.9, last = k === n - 1, half = w / 2;
		cells.push( mass( 'cell', about( 2 * c, 2 * c, x, z ), y - 0.3, cell + 0.75 ) );
		y += cell;
		const deepIn = half - ( last ? 0 : 0.66 * c ), rise: Side[ 'rise' ] = [ [ - 0.12, - 0.1 ], [ 0, 0 ], [ 0.5 * half, 0.42 * half ], [ half, 0.98 * half ] ];
		roofs.push( roof( 'black roof', roofOver( about( w, w, x, z ), y, rise, last ? { as: 'hips' } : { as: 'skirt', upto: deepIn }, NO_SWEEP, STILL ), last ? 'hips' : 'skirt' ) );
		y += 0.62 * deepIn + 0.1; w *= 0.892;

	}
	out.push( bones( { roofs, grounds: cells, corbels: [ put( 'cell post', [ - 1, 1 ].flatMap( ( a ) => [ - 1, 1 ].map( ( b ) => [ x + a * 0.36 * wide, base, z + b * 0.36 * wide ] as const ) ), 0, 1.95 / 2 ), put( 'tower tip', [ [ x, y + 0.32 * w, z ] ], 0, 1 ) ] } ) );
	return together( ...out );

}

// ---- the house with a saddle for a roof
export interface SaddleHouse { long: number; deep: number; posts: readonly [ along: number, across: number ]; floor: number; wall: number; /** from the middle outward: half as long each is at its eave, how much higher its ends rise, how high its ridge is, where its eave lies over the wall's head */ roofs: ReadonlyArray<{ half: number; lift: number; ridge: number; foot: number; deep: number }>; porch: { wide: number; deep: number } }
/** A long house on posts whose walls are carved and painted all over, under roofs that sink in the middle and rise at their ends into horns, each roof out of the back of the last. */
export function saddleHouse( { long, deep, posts: [ n, m ], floor, wall, roofs, porch }: SaddleHouse ): Skeleton {

	const x = long / 2, z = deep / 2, head = floor + wall, out: Skeleton[] = [], bars: Bar[] = [], all: Roof[] = [];
	const saddle = ( half: number, d: number, foot: number, ridge: number, lift: number ): Roof => { const rise: Side[ 'rise' ] = [ [ - 0.9, - 0.62 ], [ 0, 0 ], [ 0.4 * d, 0.34 * ridge ], [ 0.75 * d, 0.7 * ridge ], [ d, ridge ] ], lifted = { corner: lift, over: half, past: true, bend: 2.5 }, one = ( e: 1 | - 1 ): Side => ( { at: [ 0, foot, e * d ], along: [ e, 0, 0 ], half, rise, top: d, ends: [ { hip: - 0.3 }, { hip: - 0.3 } ], sweep: NO_SWEEP, lifted } ); return roof( 'fibre roof', [ one( 1 ), one( - 1 ) ] ); };
	for ( const r of roofs ) { const one = saddle( r.half, r.deep, head + r.foot, r.ridge, r.lift ); all.push( one ); for ( const which of [ 0, 1 ] as const ) bars.push( ...gableBoards( 'gable mat', one, which, 0.35, 0.3, 0 ) ); }
	const poles = spread( n, - x + 0.4, x - 0.4 ).flatMap( ( px ) => spread( m, - z + 0.4, z - 0.4 ).map( ( pz ) => [ px, 0, pz ] as const ) ), wide = 1.2, panels = ( side: number, l: number, off: number ) => { const c = Math.round( l / wide ); return put( 'carved panel', spread( c, - l / 2 + l / c / 2, l / 2 - l / c / 2 ).map( ( u ) => side === 0 ? [ u, floor, off ] as const : side === 2 ? [ - u, floor, - off ] as const : side === 1 ? [ off, floor, - u ] as const : [ - off, floor, u ] as const ), side, wall / 2.6 ); }, every = ( c: Skeleton[ 'corbels' ][ number ], third: ( i: number ) => boolean, of: string ): Skeleton[ 'corbels' ][ number ] => ( { ...c, of, places: c.places.filter( ( _, i ) => third( i ) ) } ), front = panels( 0, long, z ), back = panels( 2, long, z ), windowed = ( i: number ) => i % 3 === 1;
	const first = all[ 0 ].sides[ 0 ], count = Math.round( long / wide ), eaves = spread( count, - x + x / count, x - x / count ).map( ( u ) => mass( 'house wall', oblong( u - x / count, u + x / count, - z + 0.05, z - 0.05 ), head + 0.1, Math.max( 0.1, onSide( first, Math.abs( u ) - x / count, roofs[ 0 ].deep - z )[ 1 ] - head - 0.2 ) ) );
	out.push( bones( { corbels: [ put( 'house post', poles, 0, floor / 2 ), every( front, ( i ) => ! windowed( i ), 'carved panel' ), every( front, windowed, 'carved window' ), every( back, ( i ) => ! windowed( i ), 'carved panel' ), every( back, windowed, 'carved window' ), every( front, ( i ) => ! windowed( i ), 'panel vines' ), every( front, windowed, 'window vines' ), every( back, ( i ) => ! windowed( i ), 'panel vines' ), every( back, windowed, 'window vines' ), ...[ panels( 1, deep, x ), panels( 3, deep, x ) ].flatMap( ( c ) => [ c, also( c, 'panel vines' ) ] ) ], bars, roofs: all, grounds: [ ...eaves, mass( 'house floor', about( long + 0.3, deep + 0.3 ), floor - 0.24, 0.26 ), mass( 'house inside', about( long - 0.2, deep - 0.2 ), floor, wall + 0.1 ), mass( 'house beam', about( long + 0.2, deep + 0.2 ), head - 0.12, 0.26 ) ], bands: [ along( 'carved line', [ [ - x, z ], [ x, z ], [ x, - z ], [ - x, - z ] ], floor - 0.42, 0.42, true ), along( 'carved line', [ [ - x, z ], [ x, z ], [ x, - z ], [ - x, - z ] ], head - 0.34, 0.4, true ) ] } ) );
	// the porch before its door, with a saddle of its own that looks to the front
	const { wide: pw, deep: pd } = porch, own = saddle( pd / 2 + 0.4, pw / 2, head - 0.35, 0.62 * pw, 0.5 * pw );
	out.push( moved( bones( { roofs: [ own ], bars: gableBoards( 'gable mat', own, 0, 0.35, 0.3, 0 ) } ), [ 0, 0, z + pd / 2 ], Math.PI / 2 ), bones( { corbels: [ put( 'porch post', [ - 1, 1 ].flatMap( ( e ) => [ [ e * ( pw / 2 - 0.2 ), 0, z + pd - 0.3 ] as const ] ), 0, ( head - 0.4 ) / 4 ), put( 'house door', [ [ 0, floor, z + 0.06 ] ], 0, 1 ) ], flights: [ flight( 'wood stair', [ 0, floor, z + 0.5 ], [ 0, 1 ], 2.4, 0, 1.5, 0.23 ) ] } ) );
	return together( ...out );

}
