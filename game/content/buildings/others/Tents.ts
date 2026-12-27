// Tents as skeletons: the round one of felt over a folding wall, the pointed one of poles and hides, the long black
// one that hangs from its poles and ropes; and what else is a cloth on poles: a stall, an awning, a sail, a banner.
//
// A tent is a few poles and one large cloth. Where the poles are is planned here; how the cloth lies over them or
// hangs between them follows from that ( render/building/plan/Hung.ts ).
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Cord, type Hung, type Opens, type Post, type Skeleton, awning, bones, carried, curtain, edgeOf, onCloth, overPoles, sail, tautOf, skeletonsTogether as together } from '../../../../packages/render/building.ts';

const RAD = Math.PI / 180;
/** A place round the middle, `a` degrees to the right of the front. */
const round = ( r: number, a: number, y: number, [ x, z ]: readonly [ number, number ] = [ 0, 0 ] ): Vec => [ x + r * Math.sin( a * RAD ), y, z + r * Math.cos( a * RAD ) ];
const mix = ( a: Vec, b: Vec, t: number ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
const pole = ( of: string, from: Vec, to: Vec, thick: number ): Bar => ( { as: 'strut', of, from, to, high: thick, wide: thick, round: true } ), upright = ( of: string, [ x, y, z ]: Vec, high: number, thick: number ): Post => ( { of, foot: [ x, y, z ], head: [ x, y + high, z ], radius: thick / 2, corner: false } );
/** A peg in the ground that leans away from what pulls at it. */
const peg = ( [ x, , z ]: Vec, [ a, , b ]: Vec, long = 0.42 ): Bar => { const l = Math.hypot( x - a, z - b ) || 1; return pole( 'peg', [ x - 0.12 * ( x - a ) / l, - 0.62 * long, z - 0.12 * ( z - b ) / l ], [ x + 0.06 * ( x - a ) / l, 0.38 * long, z + 0.06 * ( z - b ) / l ], 0.045 ); };
/** A rope from a place down to a peg so far out. */
const guy = ( from: Vec, way: readonly [ number, number ], far: number, thick = 0.016 ): { rope: Cord; peg: Bar } => { const l = Math.hypot( ...way ) || 1, to: Vec = [ from[ 0 ] + way[ 0 ] / l * far, 0.08, from[ 2 ] + way[ 1 ] / l * far ]; return { rope: { from, to, thick, slack: 0.012 * far, of: 'guy' }, peg: peg( to, from ) }; };

export interface Yurt { /** how far from its middle its wall stands, how high that is, how high its crown lies and how wide that is */ radius?: number; wall?: number; top?: number; crown?: number; poles?: number; /** from where to where its cover is off, degrees from the front to the right */ bare?: readonly [ number, number ] }
/** The round tent of the steppe: a folding wall in a ring, a door in it, poles from its head up to a crown, felt over all, ropes round it. */
export function yurt( { radius: R = 2.9, wall = 1.5, top = 2.42, crown = 0.66, poles = 66, bare }: Yurt = {} ): Skeleton {

	const door = 0.86, gap = Math.asin( ( door / 2 - 0.03 ) / R ) / RAD, [ from, to ] = bare ? [ bare[ 1 ], bare[ 0 ] + 360 ] : [ 0, 360 ], step = 360 / poles, rise = ( r: number, off: number ) => { const t = ( R - r ) / ( R - crown ); return wall + off + ( top - wall ) * ( t + 0.13 * Math.sin( Math.PI * Math.min( 1, t ) ) ); };
	const opens: Opens[] = [ { as: 'feltdoor', at: 0, wide: door, foot: 0.02, high: 1.36 } ], stands = Array.from( { length: poles }, ( _, k ) => ( k + 0.5 ) * step ), within = ( a: number ) => ! bare || ( a >= from && a <= to ) || ( a + 360 >= from && a + 360 <= to );
	/** the angles at which a cover is held, from one to another */
	const angles = ( a: number, b: number, by: number ) => { const n = Math.max( 1, Math.round( ( b - a ) / by ) ); return Array.from( { length: n + 1 }, ( _, k ) => a + ( b - a ) * k / n ); };
	const slope = ( a: number, out: number, far = 0.1 ): Vec[] => Array.from( { length: 7 }, ( _, k ) => { const t = k / 6, r = crown - 0.02 + ( R + far + 0.02 - crown ) * t; return round( r, a, rise( r, out ) - ( t === 1 ? 0.02 : 0 ) ); } ), side = ( a: number, out: number ): Vec[] => [ round( R + out, a, wall + 0.03 ), round( R + out + 0.015, a, wall * 0.55 ), round( R + out + 0.03, a, 0.02 ) ];
	const roof: Hung = bare ? overPoles( angles( from, to, 2 * step ).map( ( a ) => slope( a, 0.05 ) ), { of: 'felt roof', between: 3 } ) : overPoles( angles( 0, 360, 2 * step ).slice( 0, - 1 ).map( ( a ) => slope( a, 0.05 ) ), { of: 'felt roof', closed: true, between: 3 } );
	const walls = ( bare ? [ [ from, to ] ] : [ [ gap, 180 ], [ 180, 360 - gap ] ] ).map( ( [ a, b ] ) => overPoles( angles( a, b, 9 ).map( ( v ) => side( v, 0.045 ) ), { of: 'felt wall', between: 3 } ) );
	const ring = ( y: number, out: number, of: string, thick: number ): Cord => { const at = angles( bare ? from : gap, bare ? to : 360 - gap, 5 ).map( ( a ) => round( R + out, a, y ) ); return { from: at[ 0 ], by: at.slice( 1, - 1 ), to: at[ at.length - 1 ], thick, of }; };
	const over = [ 24, 66, 114, 156, 204, 246, 294, 336 ].filter( ( a ) => within( a ) ).map( ( a ): Cord => ( { of: 'band', from: round( crown + 0.1, a, rise( crown + 0.1, 0.085 ) ), by: [ 0.35, 0.7 ].map( ( t ) => { const r = crown + ( R - crown ) * t; return round( r, a + 5 * t, rise( r, 0.085 ) ); } ).concat( [ round( R + 0.11, a + 5, wall + 0.02 ) ] ), to: round( R + 0.1, a + 5, 0.05 ), thick: 0.018 } ) );
	// (a strip with an ornament along the head of the wall, and a square of felt that is drawn over the crown from behind)
	const trim = curtain( angles( bare ? from : 0, bare ? to : 360, 6 ).map( ( a ) => round( R + 0.115, a, wall + 0.04 ) ), 0.24, { of: 'frieze', folds: { apart: 0.5, deep: 0.006 } } ), y = ( x: number, z: number ) => { const r = Math.hypot( x, z ); return r < crown ? top + 0.17 * ( 1 - ( r / crown ) ** 2 ) + 0.05 : rise( r, 0.1 ); }, flap: Hung = { of: 'crown flap', size: [ 1.7, 1.3 ], held: Array.from( { length: 5 }, ( _, j ) => Array.from( { length: 6 }, ( _q, i ) => { const at = ( p: number ): Vec => { const x = 0.85 - 1.7 * p, z = - 0.06 - 1.2 * j / 4; return [ - x, y( x, z ), z ]; }; return { on: [ i / 6, 1 - j / 4 ] as const, at: at( i / 6 ), to: { on: [ ( i + 1 ) / 6, 1 - j / 4 ] as const, at: at( ( i + 1 ) / 6 ) } }; } ) ).flat(), ropes: [ - 1, 1 ].map( ( e ): Cord => ( { of: 'guy', from: [ 0.83 * e, y( 0.83, 0.06 ), - 0.1 ], by: [ [ 1.7 * e, rise( 1.75, 0.1 ), - 0.4 ] ], to: round( R + 0.12, e * 80, wall - 0.1 ), thick: 0.012 } ) ) };
	return together(
		carried( { on: { round: R }, of: 'lattice', thick: 0.05, storeys: [ { high: wall, opens: [ opens ] } ] } ),
		bones( {
			bars: stands.map( ( a ) => ( { ...pole( 'roof pole', round( R - 0.03, a, wall - 0.05 ), round( crown - 0.03, a, top - 0.01 ), 0.042 ), bow: 0.05 } ) ),
			posts: [ { of: 'crown', foot: [ 0, top - 0.06, 0 ], head: [ 0, top + 0.24, 0 ], radius: 0.06, corner: false }, ...[ - 1, 1 ].map( ( e ) => upright( 'crown post', [ 0.42 * e, 0, 0 ], top, 0.075 ) ) ],
			cloths: [ roof, ...walls.map( ( w, i ) => i ? w : { ...w, ropes: [ ring( wall - 0.12, 0.13, 'band', 0.022 ), ring( 0.62 * wall, 0.12, 'band', 0.022 ), ring( 0.24 * wall, 0.13, 'band', 0.022 ), ...over ] } ), trim, flap ],
			floors: bare ? [ { as: 'floor', of: 'rug', corners: Array.from( { length: 24 }, ( _, k ) => { const [ x, , z ] = round( R - 0.12, 15 * k, 0 ); return [ x, z ] as const; } ), holes: [], top: 0.03, thick: 0.03, way: [ 1, 0, 0 ] } ] : [],
		} ),
	);

}

/** The pointed tent of the plains: poles that lean together and cross, a cover of hides round them, laced up in front, two flaps on poles of their own that turn with the wind. It leans back a little: it is steeper behind. */
export function tipi( { radius: R = 2.6, cross = 5.3, back = 0.62, poles = 15, over = 2.1 }: { radius?: number; /** how high the poles cross, and how far behind the middle */ cross?: number; back?: number; poles?: number; over?: number } = {} ): Skeleton {

	const deep = 1.12 * R, foot = ( a: number, k = 1 ): Vec => [ k * R * Math.sin( a * RAD ), 0, k * deep * Math.cos( a * RAD ) ], apex = ( a: number ): Vec => [ 0.11 * Math.sin( ( a + 105 ) * RAD ), cross, - back + 0.11 * Math.cos( ( a + 105 ) * RAD ) ], at = ( a: number, t: number, off = 0 ): Vec => { const f = foot( a ), p = apex( a ), q = mix( f, p, t ); return [ q[ 0 ] + off * Math.sin( a * RAD ), q[ 1 ] + 0.25 * off, q[ 2 ] + off * Math.cos( a * RAD ) ]; };
	const stands = Array.from( { length: poles }, ( _, k ) => 360 * ( k + 0.5 ) / poles ), beyond = 1 + over / Math.hypot( R, cross ), head = 0.93, laced = 0.72, m = 12;
	/** the edges of the cover in front: apart over the lacing, where the smoke goes out, and below it, where one goes in */
	const front = ( e: number ): Vec[] => Array.from( { length: m + 1 }, ( _, k ) => { const t = head * ( 1 - k / m ), p = at( 0, t, 0.06 ), y = p[ 1 ] / cross, gape = y > laced ? 0.05 + 1.5 * ( y - laced ) : y < 0.2 ? 0.34 * Math.sqrt( 1 - y / 0.2 ) + 0.01 : 0.004; return [ e * gape, p[ 1 ], p[ 2 ] + ( e > 0 ? 0.012 : 0 ) ]; } );
	const cover = overPoles( [ front( 1 ), ...stands.map( ( a ) => Array.from( { length: m + 1 }, ( _, k ) => at( a, head * ( 1 - k / m ), 0.055 + ( k === m ? 0.04 : 0 ) ) ) ), front( - 1 ) ], { of: 'hides', between: 4, sags: 0.004 } );
	const flaps = [ - 1, 1 ].map( ( e ) => { const low = at( 0, laced * 1.0, 0.06 ), high = at( 0, head, 0.06 ), tip: Vec = [ e * 1.12, cross * 1.09, high[ 2 ] + 0.42 ], out: Vec = [ e * 0.95, cross * 0.72, low[ 2 ] + 0.36 ], a: Vec = [ e * 0.33, high[ 1 ], high[ 2 ] ], b: Vec = [ e * 0.06, low[ 1 ], low[ 2 ] ]; return { stick: pole( 'flap pole', foot( e * 128, 1.18 ), [ tip[ 0 ], tip[ 1 ] + 0.1, tip[ 2 ] - 0.05 ], 0.055 ), cloth: sail( e > 0 ? [ a, tip, out, b ] : [ tip, a, b, out ], { of: 'flap', rim: 7, ropes: [ { of: 'guy', from: out, to: [ e * 1.5, 0.06, deep + 1.5 ], thick: 0.012, slack: 0.05 } ] } ) }; } );
	const pins = Array.from( { length: 15 }, ( _, k ): Bar => { const y = 0.215 + ( laced - 0.23 ) * k / 14, p = at( 0, y, 0.085 ); return pole( 'pin', [ - 0.13, p[ 1 ], p[ 2 ] ], [ 0.13, p[ 1 ] + 0.01, p[ 2 ] + 0.005 ], 0.016 ); } );
	const door = curtain( [ at( 0, 0.235, 0.1 ), at( 0, 0.235, 0.1 ) ].map( ( p, k ): Vec => [ p[ 0 ] + ( k ? 0.4 : - 0.3 ), p[ 1 ], p[ 2 ] ] ), [ at( 0, 0.02, 0.2 ), at( 0, 0.02, 0.16 ) ].map( ( p, k ): Vec => [ p[ 0 ] + ( k ? 0.52 : - 0.24 ), p[ 1 ], p[ 2 ] ] ), { of: 'door flap', folds: { apart: 0.6, deep: 0.02 } } );
	return bones( { bars: [ ...stands.map( ( a, k ) => pole( 'tent pole', foot( a ), at( a, beyond + 0.05 * Math.sin( 5 * k ) ), 0.085 ) ), ...flaps.map( ( f ) => f.stick ), ...pins, ...Array.from( { length: 22 }, ( _, k ) => ( k + 0.5 ) * 360 / 22 ).filter( ( a ) => Math.abs( a - 180 ) < 168 ).map( ( a ) => peg( foot( a, 1.05 ), [ 0, 0, 0 ], 0.36 ) ) ], cloths: [ cover, ...flaps.map( ( f ) => f.cloth ), door ] } );

}

/** The black tent of the desert: a roof of strips of goat's hair that hangs from a row of poles and is pulled out to all sides by ropes; a wall of the same behind and at one end, open in front, a curtain between the two halves. */
export function blackTent( { poles = 3, bay = 3.3, deep = 5.2, high = 2.45, front = 1.75, rear = 1.35, ends = 1.3, open = 'front' }: { poles?: number; bay?: number; deep?: number; high?: number; front?: number; rear?: number; ends?: number; open?: 'front' | 'none' } = {} ): Skeleton {

	const long = ( poles + 1 ) * bay, x = ( k: number ) => ( k + 1 ) * bay - long / 2, u = ( v: number ) => 0.5 + v / long, zs = [ - deep / 2, deep / 2 ] as const, ks = Array.from( { length: poles }, ( _, k ) => k ), tall = ( k: number ) => high - 0.12 * Math.abs( k - ( poles - 1 ) / 2 );
	const roof: Hung = {
		of: 'black roof', size: [ long, deep ], cell: 0.22, sags: 0.03, rim: 3.2, bands: ks.map( ( k ) => ( { along: u( x( k ) ), pull: 2.2 } ) ),
		held: [ ...ks.map( ( k ) => ( { on: [ u( x( k ) - 0.16 ), 0.5 ] as const, at: [ x( k ) - 0.16, tall( k ), 0 ] as Vec, to: { on: [ u( x( k ) + 0.16 ), 0.5 ] as const, at: [ x( k ) + 0.16, tall( k ), 0 ] as Vec } } ) ), ...ks.flatMap( ( k ) => [ { on: [ u( x( k ) ), 0 ] as const, at: [ x( k ), rear, zs[ 0 ] - 0.1 ] as Vec }, { on: [ u( x( k ) ), 1 ] as const, at: [ x( k ), front, zs[ 1 ] + 0.1 ] as Vec } ] ), ...[ 0, 1 ].flatMap( ( e ) => [ 0, 0.5, 1 ].map( ( v ) => ( { on: [ e, v ] as const, at: [ ( e ? 1 : - 1 ) * ( long / 2 + ( v === 0.5 ? 0.15 : 0 ) ), v === 0.5 ? ends + 0.25 : v ? ends + 0.1 : ends - 0.1, ( v - 0.5 ) * ( deep + 0.1 ) ] as Vec } ) ) ) ],
	};
	const lines = [ ...ks.flatMap( ( k ) => [ guy( [ x( k ), rear, zs[ 0 ] - 0.1 ], [ 0, - 1 ], 3.2 ), guy( [ x( k ), front, zs[ 1 ] + 0.1 ], [ 0, 1 ], 4 ) ] ), ...[ - 1, 1 ].flatMap( ( e ) => [ guy( [ e * ( long / 2 + 0.15 ), ends + 0.25, 0 ], [ e, 0 ], 3.3 ), guy( [ e * long / 2, ends + 0.1, deep / 2 + 0.05 ], [ e, 1 ], 3.2 ), guy( [ e * long / 2, ends - 0.1, - deep / 2 - 0.05 ], [ e, - 1 ], 2.9 ) ] ) ];
	// (what hangs down begins where the roof's edge has come to)
	const down = ( top: Vec[], out: readonly [ number, number ], of: string ) => curtain( top.map( ( [ a, b, c ] ): Vec => [ a, b - 0.02, c ] ), top.map( ( [ a, , c ] ): Vec => [ a + out[ 0 ], 0.02, c + out[ 1 ] ] ), { of, folds: { apart: 0.55, deep: 0.055 } } ), net = tautOf( roof ), mid = u( x( Math.floor( poles / 2 ) ) );
	const inner = Array.from( { length: 9 }, ( _, k ) => onCloth( net, mid, 0.02 + 0.93 * k / 8 ) ).map( ( [ a, b, c ] ): Vec => [ a, b - 0.03, c ] );
	return bones( {
		posts: [ ...ks.map( ( k ) => upright( 'tent post', [ x( k ), 0, 0 ], tall( k ) - 0.03, 0.09 ) ), ...ks.flatMap( ( k ) => [ upright( 'tent post', [ x( k ), 0, zs[ 0 ] - 0.05 ], rear - 0.02, 0.07 ), upright( 'tent post', [ x( k ), 0, zs[ 1 ] + 0.05 ], front - 0.02, 0.07 ) ] ), ...[ - 1, 1 ].map( ( e ) => upright( 'tent post', [ e * ( long / 2 + 0.08 ), 0, 0 ], ends + 0.23, 0.07 ) ) ],
		bars: [ ...lines.map( ( l ) => l.peg ), ...ks.map( ( k ) => pole( 'cap', [ x( k ) - 0.2, tall( k ) - 0.05, 0 ], [ x( k ) + 0.2, tall( k ) - 0.05, 0 ], 0.07 ) ) ],
		cloths: [ { ...roof, ropes: lines.map( ( l ) => l.rope ) }, down( edgeOf( roof, 'one', 24 ).reverse(), [ 0, - 0.35 ], 'back wall' ), down( edgeOf( roof, 'begins', 10 ), [ - 0.3, 0 ], 'end wall' ), down( edgeOf( roof, 'ends', 10 ).reverse(), [ 0.3, 0 ], 'end wall' ), ...open === 'none' ? [ down( edgeOf( roof, 'other', 24 ), [ 0, 0.3 ], 'back wall' ) ] : [ down( edgeOf( roof, 'other', 10, 0, 0.3 ), [ 0, 0.25 ], 'back wall' ) ], { ...curtain( inner, inner.map( ( [ a, , c ] ): Vec => [ a, 0.02, c ] ), { of: 'divider', folds: { apart: 0.5, deep: 0.05 } } ) } ],
		floors: [ { as: 'floor', of: 'rug', corners: [ [ 0.3, 2 ], [ long / 2 - 0.7, 2 ], [ long / 2 - 0.7, - 1.9 ], [ 0.3, - 1.9 ] ], holes: [], top: 0.025, thick: 0.025, way: [ 1, 0, 0 ] } ],
	} );

}

/** A stall of the market: four poles, a cloth over a ridge, a strip of it hanging down all round, a table. */
export function stall( { wide = 2.6, deep = 2, high = 2.1, ridge = 0.55 }: { wide?: number; deep?: number; high?: number; ridge?: number } = {} ): Skeleton {

	const w = wide / 2, d = deep / 2, corner = ( e: number, f: number ): Vec => [ e * w, high, f * d ], roof: Hung = { of: 'stall roof', size: [ wide, deep + 0.4 ], sags: 0.05, rim: 8, held: [ { on: [ 0, 0.5 ], at: [ - w, high + ridge, 0 ], to: { on: [ 1, 0.5 ], at: [ w, high + ridge, 0 ] } }, { on: [ 0, 0 ], at: corner( - 1, - 1 ) }, { on: [ 1, 0 ], at: corner( 1, - 1 ) }, { on: [ 1, 1 ], at: corner( 1, 1 ) }, { on: [ 0, 1 ], at: corner( - 1, 1 ) } ] };
	const skirt = ( line: Vec[] ) => curtain( line, 0.26, { of: 'stall skirt', folds: { apart: 0.3, deep: 0.015 } } ), slab = ( y: number, x0: number, x1: number, z0: number, z1: number ): Skeleton => bones( { floors: [ { as: 'floor', of: 'table', corners: [ [ x0, z1 ], [ x1, z1 ], [ x1, z0 ], [ x0, z0 ] ], holes: [], top: y, thick: 0.05, way: [ 0, 0, 1 ] } ] } );
	return together( slab( 0.86, - w + 0.1, w - 0.1, 0.1, d - 0.05 ), bones( {
		posts: [ - 1, 1 ].flatMap( ( e ) => [ ...[ - 1, 1 ].map( ( f ) => upright( 'tent post', [ e * w, 0, f * d ], high, 0.07 ) ), upright( 'tent post', [ e * w, high, 0 ], ridge, 0.06 ), ...[ 0.16, d - 0.12 ].map( ( z ) => upright( 'leg', [ e * ( w - 0.2 ), 0, z ], 0.82, 0.07 ) ) ] ),
		bars: [ pole( 'spar', [ - w, high + ridge - 0.03, 0 ], [ w, high + ridge - 0.03, 0 ], 0.06 ), ...[ - 1, 1 ].map( ( e ) => pole( 'spar', [ e * w, high - 0.04, - d ], [ e * w, high - 0.04, d ], 0.055 ) ), ...[ - 1, 1 ].map( ( f ) => pole( 'spar', [ - w, high - 0.04, f * d ], [ w, high - 0.04, f * d ], 0.055 ) ) ],
		cloths: [ roof, skirt( edgeOf( roof, 'other', 10 ) ), skirt( edgeOf( roof, 'one', 10 ).reverse() ) ],
	} ) );

}

/** Side by side what else is made this way: an awning before a wall on two arms, a stall, a square of canvas on four ropes over a yard, a sail on its yard full of wind, a banner. */
export function hungCloths(): Skeleton {

	const shade = awning( [ - 7.4, 2.9, - 1.2 ], [ - 4.4, 2.9, - 1.2 ], [ 0, - 0.75, 1.7 ], { skirt: 0.28 } ), square = sail( [ [ 0.6, 3.1, - 1.6 ], [ 4.2, 2.2, - 1.8 ], [ 4.4, 3.2, 1.7 ], [ 0.4, 2.3, 1.6 ] ], { of: 'shade', rim: 3.4, sags: 0.02 } ), poles: Array<readonly [ Vec, readonly [ number, number ] ]> = [ [ [ 0.6, 3.1, - 1.6 ], [ - 1, - 1 ] ], [ [ 4.2, 2.2, - 1.8 ], [ 1, - 1 ] ], [ [ 4.4, 3.2, 1.7 ], [ 1, 1 ] ], [ [ 0.4, 2.3, 1.6 ], [ - 1, 1 ] ] ], stays = poles.map( ( [ p, way ] ) => guy( p, way, 1.5 ) );
	const lateen = sail( [ [ 6.2, 4.6, - 0.5 ], [ 9.4, 4.2, - 0.5 ], [ 9.2, 0.7, 0.3 ], [ 6.4, 0.7, 0.3 ] ], { of: 'sail', yard: true, blown: [ 0, 0.05, 0.42 ], rim: 9, ropes: [ { of: 'guy', from: [ 9.2, 0.7, 0.3 ], to: [ 9.7, 0.05, - 0.6 ], thick: 0.02 }, { of: 'guy', from: [ 6.4, 0.7, 0.3 ], to: [ 5.9, 0.05, - 0.6 ], thick: 0.02 } ] } ), flag = curtain( [ [ 11.02, 3.9, 0 ], [ 11.02, 2.9, 0 ] ], [ [ 13, 3.75, 0.25 ], [ 12.95, 2.75, 0.3 ] ], { of: 'banner', blown: [ 0, - 0.05, 0.1 ], folds: { apart: 0.75, deep: 0.07 }, rim: 0.4 } );
	return together( stall(), bones( {
		posts: [ ...poles.map( ( [ p ] ) => upright( 'tent post', [ p[ 0 ], 0, p[ 2 ] ], p[ 1 ] + 0.05, 0.08 ) ), upright( 'mast', [ 7.8, 0, - 0.62 ], 5.1, 0.15 ), upright( 'mast', [ 11, 0, 0 ], 4.1, 0.08 ) ],
		bars: [ pole( 'spar', [ 6, 4.65, - 0.52 ], [ 9.6, 4.2, - 0.52 ], 0.1 ), ...[ 0, 1 ].map( ( k ) => pole( 'spar', [ k ? - 4.4 : - 7.4, 2.05, - 1.2 ], shade.heads[ k ], 0.045 ) ), pole( 'spar', shade.heads[ 0 ], shade.heads[ 1 ], 0.045 ), ...stays.map( ( l ) => l.peg ) ],
		walls: [ { as: 'wall', of: 'house', from: [ - 8.4, 0, - 1.4 ], to: [ - 3.4, 0, - 1.4 ], thick: 0.4, head: [ [ 0, 3.6 ], [ 5, 3.6 ] ], out: [ 0, 0, 1 ] } ],
		cloths: [ ...shade.cloths, { ...square, ropes: stays.map( ( l ) => l.rope ) }, lateen, flag ],
	} ) );

}
