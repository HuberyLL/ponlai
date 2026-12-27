// The crowded town inside its walls: a house as narrow as its plot, whose storeys stand out over the street further
// than is wise, with all that was built on to it later; the passage over a street from one house to another, and
// the crane at the harbour. ( what the numbers mean: Houses.ts )
//
// One skeleton stands for all these houses. What makes one of them different from the next is what it has: props,
// a balcony, an outside stair, a turret at a corner, dormers, a beam to hoist by, a sign, a lantern.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type CarriedStorey, type Corner, type Opens, type Post, type Skeleton, bones, box, carried, evenly, married, ringOf, skeletonsTogether as together, wheel } from '../../../../packages/render/building.ts';
import { across, chimney, opens, pitched } from './Houses.ts';
import { laid, upright } from './Village.ts';

const DEG = Math.PI / 180;
export interface TownHouse {
	wide?: number;
	deep?: number;
	/** how high each storey is, from the street up, and how far each but the first stands out over the last, to the street alone or to the sides too */
	storeys?: readonly number[];
	out?: readonly number[];
	flanks?: readonly [ left: number, right: number ];
	pitch?: number;
	/** its gable to the street, or its eave; if the gable ends in a hip, how far in from the eaves this begins, metres */
	toward?: boolean;
	hip?: number;
	/** how many windows stand side by side, where the door is, a share of its width, and a shop's open front beside it */
	lights?: number;
	door?: number;
	shop?: boolean;
	/** what holds the first storey that stands out: struts from the wall, posts in the street, or nothing but its joists; and long props that somebody set against the house later */
	held?: 'struts' | 'posts' | 'joists';
	propped?: boolean;
	/** which storey has a balcony, which one a stair climbs to from outside, along the right side */
	balcony?: number;
	stair?: number;
	/** a small tower of so many sides on a corner of the front: from which storey up, how far over the eave */
	turret?: { side: 'left' | 'right'; from: number; over: number; sides?: number; broad?: number };
	dormers?: number;
	/** a beam that stands out of the gable with a rope over it */
	hoist?: boolean;
	sign?: string;
	lantern?: boolean;
	flue?: number;
}

/** A house in a street, which looks to the front. Its ground stands about the origin; its storeys come out toward + z. */
export function townhouse( { wide = 4.6, deep = 7.5, storeys = [ 2.7, 2.5, 2.4 ], out = [ 0.45, 0.4 ], flanks = [ 0, 0 ], pitch = 58, toward = true, hip = 0, lights = 2, door = 0.75, shop = false, held = 'struts', propped = false, balcony, stair, turret, dormers = 0, hoist = false, sign, lantern = false, flue = 0.7 }: TownHouse = {} ): Skeleton {

	const n = storeys.length, outs = storeys.map( ( _, k ) => k ? out[ Math.min( out.length, k ) - 1 ] ?? 0 : 0 ), sum = ( all: readonly number[], to: number ) => all.slice( 0, to ).reduce( ( a, b ) => a + b, 0 ), y = ( k: number ) => sum( storeys, k ), z = ( k: number ) => deep / 2 + sum( outs, k + 1 ), left = ( k: number ) => - wide / 2 - k * flanks[ 0 ], right = ( k: number ) => wide / 2 + k * flanks[ 1 ], high = y( n ), top = n - 1, W = right( top ) - left( top ), D = z( top ) + deep / 2, peak = ( toward ? W : D ) / 2 * Math.tan( pitch * DEG );
	/** where the windows of a storey stand, and how wide they are */
	const rowOf = ( k: number ) => { const w = right( k ) - left( k ), light = Math.min( 1.15, w / lights - 0.45 ); return { w, light, at: evenly( lights, w, w / lights / 2 ).filter( ( x ) => turretAt( k, x ) ) }; };
	const turretAt = ( k: number, x: number ) => turret && k >= turret.from ? Math.abs( x - ( turret.side === 'left' ? 0 : W ) ) > ( turret.broad ?? 0.95 ) + 0.55 : true;
	const main = carried( { on: box( wide, deep ), of: 'wall', thick: 0.2, storeys: storeys.map( ( h, k ): CarriedStorey => {

		const { w, light, at } = rowOf( k ), d = z( k ) + deep / 2, side = evenly( Math.max( 1, Math.round( deep / 3.4 ) ), d, 1.7 );
		const front: Opens[] = k === 0 ? [ opens( 'housedoor', door * w, 1.05, 0, h - 0.62 ), ...shop ? [ opens( 'stall', door > 0.5 ? 0.36 * w : 0.66 * w, 0.42 * w, 0.85, h - 1.5 ) ] : at.filter( ( x ) => Math.abs( x - door * w ) > 0.55 + light / 2 + 0.2 ).map( ( x ) => opens( 'bars', x, Math.min( 0.85, light ), 1, h - 1.7 ) ) ] : balcony === k ? [ opens( 'housedoor', w / 2, 0.95, 0.02, h - 0.5 ), ...at.filter( ( x ) => Math.abs( x - w / 2 ) > 0.55 + light / 2 ).length ? [ opens( 'casement', at.filter( ( x ) => Math.abs( x - w / 2 ) > 0.55 + light / 2 ), light, 0.95, h - 1.45 ) ] : [] ] : at.length ? [ opens( 'casement', at, light, 0.95, h - 1.45 ) ] : [];
		return { high: h, of: k ? 'upper' : 'foot', ...k ? { floor: 0.26, out: [ outs[ k ], flanks[ 1 ], 0, flanks[ 0 ] ] } : {}, opens: [ front, stair === k ? [ opens( 'housedoor', d - 1.3, 0.95, 0.02, h - 0.5 ) ] : [ opens( 'casement', side, 0.8, 0.95, h - 1.5 ) ], undefined, k ? [ opens( 'casement', side, 0.8, 0.95, h - 1.5 ) ] : undefined ] };

	} ), roof: pitched( hip && toward ? { as: 'half', upto: hip, over: 0.25 } : { as: 'gables', over: 0.25 }, pitch, 0.32, { toward, purlins: [ 0.28 * ( toward ? W : D ) ], rafter: 0.12 } ), gable: { of: 'gable', out: toward && ! hip ? 0.12 : 0, opens: toward ? [ hoist ? opens( 'housedoor', W / 2, 0.9, 0.12, 1.35 ) : opens( 'casement', W / 2, 0.8, 0.45, 0.85 ), ...peak > 3.6 && ! hip ? [ opens( 'bars', W / 2, 0.45, 0.58 * peak, 0.5 ) ] : [] ] : [ opens( 'casement', D / 2, 0.7, 0.5, 0.8 ) ] } } );
	const posts: Post[] = [], bars: Bar[] = [], floors: Skeleton[ 'floors' ] = [], flights: Skeleton[ 'flights' ] = [], rails: Skeleton[ 'rails' ] = [];

	// ---- what holds it up
	const span = ( k: number ) => evenly( Math.max( 2, Math.round( ( right( k ) - left( k ) ) / 1.6 ) + 1 ), right( k ) - left( k ), 0.14 ).map( ( x ) => x + left( k ) );
	for ( let k = 1; k < n; k ++ ) if ( outs[ k ] > 0.3 && ( k > 1 || held === 'struts' ) ) for ( const x of span( k - 1 ) ) {

		// (none before a window or the door under it)
		const row = rowOf( k - 1 ), s = x - left( k - 1 );
		if ( k === 1 && ( Math.abs( s - door * wide ) < 0.72 || shop ) && s > 0.3 && s < row.w - 0.3 || row.at.some( ( v ) => Math.abs( s - v ) < row.light / 2 + 0.1 ) ) continue;
		bars.push( { as: 'strut', of: 'brace', from: [ x, y( k ) - 0.26 - 1.35 * outs[ k ], z( k - 1 ) + 0.02 ], to: [ x, y( k ) - 0.3, z( k ) - 0.1 ], high: 0.17, wide: 0.15, bow: 0.09, off: [ 0, - 0.7, 0.7 ] } );

	}
	if ( held === 'posts' && n > 1 ) { const f = z( 1 ) - 0.12, xs = [ left( 1 ) + 0.14, right( 1 ) - 0.14 ]; for ( const x of xs ) posts.push( upright( x, f, 0, y( 1 ) - 0.44, 0.115, { of: 'crooked' } ) ); bars.push( laid( [ left( 1 ) - 0.12, y( 1 ) - 0.35, f ], [ right( 1 ) + 0.12, y( 1 ) - 0.35, f ], 0.19 ), ...xs.map( ( x, i ): Bar => ( { ...laid( [ x, y( 1 ) - 1.15, f ], [ x + ( i ? - 0.75 : 0.75 ), y( 1 ) - 0.46, f ], 0.12 ), as: 'strut' } ) ) ); }
	// (from the street to under the second storey: a tree with its bark on, a plank between its head and the wall)
	if ( propped ) for ( const x of [ left( 0 ) + 0.5, right( 0 ) - 0.75 ] ) { if ( Math.abs( x - left( 0 ) - door * wide ) < 0.8 ) continue; const k = Math.min( 1, top ), Y1 = y( k ) + ( k < top ? storeys[ k ] - 0.35 : 0.8 ), Z1 = z( k ) + 0.05; bars.push( { ...laid( [ x, 0, Z1 + 0.42 * Y1 ], [ x + 0.12, Y1 - 0.06, Z1 + 0.05 ], 0.17 ), as: 'strut' } ); }

	// ---- what has been built on
	const deck = ( x0: number, x1: number, z0: number, z1: number, at: number, of = 'gallery' ) => floors.push( { as: 'floor', of, corners: [ [ x0, z1 ], [ x1, z1 ], [ x1, z0 ], [ x0, z0 ] ], holes: [], top: at, thick: 0.16, way: x1 - x0 > z1 - z0 ? [ 0, 0, 1 ] : [ 1, 0, 0 ] } );
	if ( balcony && balcony < n ) {

		const Z0 = z( balcony ) + 0.02, Z1 = Z0 + 0.85, half = Math.min( ( right( balcony ) - left( balcony ) ) / 2 - 0.1, 1.45 ), mid = ( right( balcony ) + left( balcony ) ) / 2, Y0 = y( balcony ) + 0.02;
		deck( mid - half, mid + half, Z0, Z1, Y0 );
		rails.push( { as: 'rail', line: [ [ mid - half + 0.06, Y0, Z0 ], [ mid - half + 0.06, Y0, Z1 - 0.07 ], [ mid + half - 0.06, Y0, Z1 - 0.07 ], [ mid + half - 0.06, Y0, Z0 ] ], high: 0.95 } );
		for ( const e of [ - 1, 1 ] ) bars.push( { as: 'strut', of: 'brace', from: [ mid + e * ( half - 0.12 ), Y0 - 1.05, Z0 - outs[ balcony ] ], to: [ mid + e * ( half - 0.12 ), Y0 - 0.18, Z1 - 0.12 ], high: 0.14, wide: 0.12, bow: 0.07, off: [ 0, - 0.7, 0.7 ] } );

	}
	if ( stair && stair < n ) {

		const Y1 = y( stair ) + 0.02, X = right( stair ) + 0.02, Z1 = - deep / 2 + 2.05, run = Math.min( 0.95 * Y1, deep + 1.4 ), Z0 = - deep / 2 + 0.55, Zf = Z1 + run, X1 = X + 1, count = Math.round( Y1 / 0.21 );
		deck( X, X1, Z0, Z1, Y1 );
		flights.push( { from: [ X + 0.52, 0, Zf ], to: [ X + 0.52, Y1, Z1 + 0.02 ], wide: 0.9, count, open: true } );
		for ( const [ a, b ] of [ [ X1 - 0.08, Z0 + 0.1 ], [ X1 - 0.08, Z1 - 0.1 ] ] ) posts.push( upright( a, b, 0, Y1 - 0.17, 0.09, { of: 'crooked' } ) );
		rails.push( { as: 'rail', line: [ [ X1 - 0.06, 0.06, Zf - 0.06 ], [ X1 - 0.06, Y1, Z1 + 0.02 ] ], high: 0.9 }, { as: 'rail', line: [ [ X1 - 0.06, Y1, Z1 ], [ X1 - 0.06, Y1, Z0 + 0.06 ], [ X, Y1, Z0 + 0.06 ] ], high: 0.9 } );

	}
	const parts: Skeleton[] = [ bones( { posts, bars, floors, flights, rails } ) ];
	if ( turret && turret.from < n ) {

		const { side, from: k, over, sides = 8, broad = 0.95 } = turret, e = side === 'left' ? - 1 : 1, x = e < 0 ? left( top ) + 0.35 : right( top ) - 0.35, f = z( top ) - 0.25, each = 2 * broad * Math.tan( Math.PI / sides ), ring = ringOf( sides, each ).map( ( [ a, b ] ): Corner => [ x + a, f + b ] ), foot = y( k ) + 0.02;
		// (a side whose middle lies within the house is not built until it stands over the eave)
		const outer = ring.map( ( [ a, b ], i ) => { const [ u, v ] = ring[ ( i + 1 ) % sides ], mx = ( a + u ) / 2, mz = ( b + v ) / 2; return mz > z( top ) + 0.05 || ( e < 0 ? mx < left( top ) - 0.05 : mx > right( top ) + 0.05 ) ? 'turret' : null; } );
		const lit = ( h: number ) => Array.from( { length: sides }, () => [ opens( 'casement', each / 2, Math.min( 0.6, each - 0.3 ), 0.95, h - 1.5 ) ] );
		const tower = carried( { on: ring, of: outer, thick: 0.14, storeys: [ ...storeys.slice( k ).map( ( h, i ): CarriedStorey => ( { high: h, ...i ? { out: 0.012 } : { floor: 0.22 }, opens: lit( h ) } ) ), { high: over, of: 'turret', out: 0.012, opens: over > 1.9 ? lit( over ) : undefined } ], roof: pitched( { as: 'hips' }, 72, 0.25, { flatter: [ 0.45, 48 ], of: 'turret', rafter: 0.08, cover: 0.08, purlins: [] } ) }, foot ), point = Math.max( ...tower.roofs[ 0 ].sides.map( ( s ) => s.at[ 1 ] + s.rise[ s.rise.length - 1 ][ 1 ] ) );
		// (its point is closed by a cap)
		parts.push( tower, bones( { posts: [ { of: 'knob', foot: [ x, point - 0.3, f ], head: [ x, point + 0.6, f ], radius: 0.1, corner: false } ] } ) );
		// (brackets that spread from the corner post below)
		const root: Vec = [ x - e * 0.32, foot - 1.35, k ? z( k - 1 ) - 0.02 : f ];
		parts.push( bones( { bars: ring.flatMap( ( [ a, b ], i ): Bar[] => outer[ i ] || outer[ ( i + sides - 1 ) % sides ] ? [ { as: 'strut', of: 'brace', from: [ root[ 0 ] + 0.12 * ( a - x ), root[ 1 ], root[ 2 ] + 0.12 * ( b - f ) ], to: [ x + 0.86 * ( a - x ), foot - 0.24, f + 0.86 * ( b - f ) ], high: 0.13, wide: 0.12 } ] : [] ) } ) );

	}
	if ( hoist && toward ) { const Y = high + Math.min( 2.15, 0.5 * peak ), Z = z( top ) + 0.12; parts.push( bones( { bars: [ { as: 'beam', of: 'beam', from: [ 0.0 + ( right( top ) + left( top ) ) / 2, Y, Z - 1.6 ], to: [ ( right( top ) + left( top ) ) / 2, Y, Z + 1.05 ], high: 0.2, wide: 0.17 }, { as: 'tie', of: 'rope', from: [ ( right( top ) + left( top ) ) / 2, Y - 0.1, Z + 0.88 ], to: [ ( right( top ) + left( top ) ) / 2, y( 1 ) + 0.55, Z + 0.88 ], high: 0.03, wide: 0.03 } ], posts: [ { of: 'tackle', foot: [ ( right( top ) + left( top ) ) / 2, y( 1 ) + 0.4, Z + 0.88 ], head: [ ( right( top ) + left( top ) ) / 2, y( 1 ) + 1.4, Z + 0.88 ], radius: 0.1, corner: false, way: [ 0, 0, 1 ] } ] } ) ); }
	const irons = ( of: string, x: number, at: number, k: number ): Post => ( { of, foot: [ x, at, z( k ) + 0.01 ], head: [ x, at + 1, z( k ) + 0.01 ], radius: 0.05, corner: false, way: [ 0, 0, 1 ] } );
	parts.push( bones( { posts: [ ...sign ? [ irons( sign, left( Math.min( 1, top ) ) + 0.3, y( Math.min( 1, top ) ) + ( top ? 0.75 : 1.9 ), Math.min( 1, top ) ) ] : [], ...lantern ? [ irons( 'lantern', left( 0 ) + ( door > 0.5 ? door * wide - 0.72 : door * wide + 0.72 ), Math.min( 1.95, storeys[ 0 ] - 0.65 ), 0 ) ] : [] ] } ) );
	if ( flue ) parts.push( toward ? chimney( [ right( top ) - 0.24 * W, - deep / 2 + ( 1 - flue ) * D ], high + 0.2, 0.42 * W * Math.tan( pitch * DEG ) + 0.7 + peak * 0.12, [ 0.75, 0.6 ] ) : chimney( [ left( top ) + flue * W, z( top ) - D / 2 ], high + peak - 1.1, 2.1, [ 0.85, 0.62 ] ) );

	// ---- windows in the roof
	if ( ! dormers ) return together( main, ...parts );
	// (as large as there is room for below the ridge)
	const slope = Math.tan( pitch * DEG ), inset = 0.45, room = 0.86 * peak - inset * slope + 0.15, broad = Math.min( 1.35, 0.55 * room + 0.25 ), low = Math.min( 1.45, room - broad / 2 * slope ), of = { of: 'gable', thick: 0.14, front: [] as Opens[] }, roof = { pitch: Math.max( 45, pitch - 6 ), eave: 0.16, rafter: 0.1, cover: 0.1 }, small = ( at: Corner, turn: number ): Skeleton => across( at, high + inset * slope - 0.15, broad, Math.min( 3, ( toward ? W : D ) / 2 - inset ), low, roof, { ...of, turn, storeys: [ { high: low, opens: [ [ opens( 'casement', broad / 2, broad - 0.55, low - 0.95, 0.7 ) ] ] } ] } );
	const over = toward ? evenly( dormers, D, D / dormers / 2 ).flatMap( ( s ) => [ small( [ right( top ) - inset, z( top ) - s ], Math.PI / 2 ), small( [ left( top ) + inset, z( top ) - s ], - Math.PI / 2 ) ] ) : evenly( dormers, W, W / dormers / 2 ).map( ( s ) => small( [ left( top ) + s, z( top ) - inset ], 0 ) );
	return together( married( main, ...over ), ...parts );

}

/** Houses that no two builders would have made alike: what each of them has. */
export const CROOKED = {
	narrow: { wide: 3.6, deep: 7, storeys: [ 2.6, 2.4, 2.35, 2.1 ], out: [ 0.55, 0.45, 0.35 ], pitch: 62, lights: 1, door: 0.68, hoist: true, held: 'struts', flue: 0.65 },
	shop: { wide: 5.2, deep: 7.5, storeys: [ 2.8, 2.5, 2.3 ], out: [ 0.6, 0.5 ], pitch: 56, lights: 2, door: 0.8, shop: true, held: 'posts', sign: 'boot', hip: 1.1, lantern: true },
	inn: { wide: 6.4, deep: 8, storeys: [ 2.7, 2.5 ], out: [ 0.7 ], pitch: 54, toward: false, lights: 3, door: 0.5, dormers: 2, sign: 'jug', lantern: true, balcony: 1, held: 'struts', flue: 0.8 },
	corner: { wide: 5, deep: 7, storeys: [ 2.9, 2.6, 2.4 ], out: [ 0.45, 0.45 ], pitch: 60, lights: 2, door: 0.3, turret: { side: 'right', from: 1, over: 1.6 }, held: 'joists', sign: 'fish', flue: 0.5 },
	propped: { wide: 4.4, deep: 7, storeys: [ 2.3, 2.3, 2.2 ], out: [ 0.75, 0.6 ], pitch: 50, lights: 2, door: 0.72, held: 'joists', propped: true, stair: 1, toward: true, dormers: 1, flue: 0.7 },
} as const satisfies Readonly<Record<string, TownHouse>>;

/** A passage over a street from one house to another. It lies along x, its middle over the origin, `from` its left end to its right `to`. */
export function overway( { gap = 3.4, wide = 1.7, foot = 3.1, high = 2.15, pitch = 46, lights = 2 }: { gap?: number; wide?: number; foot?: number; high?: number; pitch?: number; lights?: number } = {} ): Skeleton {

	const at = evenly( lights, gap, gap / lights / 2 ), h = gap / 2;
	return together( carried( { on: box( gap, wide ), of: [ 'upper', null, 'upper', null ], thick: 0.16, storeys: [ { high, floor: 0.24, opens: [ [ opens( 'casement', at, 0.7, 0.9, high - 1.35 ) ], undefined, [ opens( 'casement', at, 0.7, 0.9, high - 1.35 ) ] ] } ], roof: pitched( { as: 'gables', over: 0 }, pitch, 0.25, { purlins: [], rafter: 0.1 } ) }, foot ), bones( {
		bars: [ - 1, 1 ].flatMap( ( e ): Bar[] => [ { as: 'beam', of: 'beam', from: [ - h - 0.25, foot - 0.37, e * ( wide / 2 - 0.12 ) ], to: [ h + 0.25, foot - 0.37, e * ( wide / 2 - 0.12 ) ], high: 0.25, wide: 0.2 }, ...[ - 1, 1 ].map( ( d ): Bar => ( { as: 'strut', of: 'brace', from: [ d * h, foot - 1.45, e * ( wide / 2 - 0.12 ) ], to: [ d * ( h - 0.95 ), foot - 0.48, e * ( wide / 2 - 0.12 ) ], high: 0.18, wide: 0.15, bow: 0.11, off: [ d * 0.7, - 0.7, 0 ] } ) ) ] ),
	} ) );

}

/** A crane at a harbour: a house of boards on a frame, a beam that leans out of it over the water, a wheel at its side in which two men walk to wind the rope. */
export function crane( { side = 4, high = 3.4, reach = 4.6, up = 7.4, pitch = 48, radius = 1.75 }: { side?: number; high?: number; reach?: number; up?: number; pitch?: number; radius?: number } = {} ): Skeleton {

	const h = side / 2, head: Vec = [ 0, up, h + reach ], root: Vec = [ 0, 0.9, - h + 0.7 ], along = ( t: number, x: number ): Vec => [ x * ( 1 - 0.75 * t ), root[ 1 ] + ( head[ 1 ] - root[ 1 ] ) * t, root[ 2 ] + ( head[ 2 ] - root[ 2 ] ) * t ], axle = radius + 0.55, x = h + 1.2;
	const body = carried( { on: box( side, side ), of: 'breast', thick: 0.1, storeys: [ { high, opens: [ [ opens( 'bare', h, 1.3, 0.1, high - 0.2 ) ], [ opens( 'bare', h, 0.6, axle - 0.3, 0.6 ) ], [ opens( 'housedoor', 0.7 * side, 1, 0, 1.95 ) ] ] } ], roof: pitched( { as: 'gables', over: 0.25 }, pitch, 0.4, { toward: true, purlins: [ 0.9 ], purlin: 0.16 } ), gable: { of: 'breast', opens: [ opens( 'bare', h, 1.1, 0, 1.5 ) ] } } );
	return together( body, wheel( [ x, axle, 0 ], [ 1, 0, 0 ], { radius, wide: 1.1, n: 22, treads: true } ), bones( {
		posts: [ upright( x + 1.05, 0, 0, axle - 0.24, 0.14 ), ...box( side - 0.3, side - 0.3 ).map( ( [ a, b ] ) => upright( a, b, - 0.4, high - 0.02, 0.14 ) ), { of: 'tackle', foot: [ 0, 2.5, h + reach - 0.05 ], head: [ 0, 4, h + reach - 0.05 ], radius: 0.1, corner: false, way: [ 0, 0, 1 ] } ],
		bars: [ ...[ - 0.42, 0.42 ].map( ( e ): Bar => ( { as: 'beam', of: 'trunk', from: along( 0, e ), to: along( 1, e ), high: 0.27, wide: 0.27 } ) ), ...[ 0.45, 0.68, 0.88 ].map( ( t ): Bar => ( { as: 'beam', of: 'beam', from: along( t, - 0.5 ), to: along( t, 0.5 ), high: 0.14, wide: 0.12 } ) ), { ...laid( [ 0, high - 0.15, h - 0.05 ], [ 0, high - 0.15, h - 0.04 ], 0.1 ), from: [ - h + 0.1, high - 0.15, h - 0.2 ], to: [ h - 0.1, high - 0.15, h - 0.2 ], high: 0.24, wide: 0.24 }, { as: 'tie', of: 'rope', from: [ 0, up + 0.1, h + reach - 0.05 ], to: [ 0, 2.65, h + reach - 0.05 ], high: 0.03, wide: 0.03 }, { as: 'tie', of: 'rope', from: [ 0, up + 0.12, h + reach - 0.12 ], to: [ 0, axle + 0.22, 0.1 ], high: 0.03, wide: 0.03 }, { as: 'strut', of: 'trunk', from: [ - h + 0.3, 0.2, h - 0.15 ], to: along( 0.5, - 0.42 ), high: 0.18, wide: 0.18 }, { as: 'strut', of: 'trunk', from: [ h - 0.3, 0.2, h - 0.15 ], to: along( 0.5, 0.42 ), high: 0.18, wide: 0.18 } ],
	} ) );

}
