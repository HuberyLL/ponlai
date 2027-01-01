// What the first builders put up that has no long ridge over two rows of posts: a hall whose ridge climbs from the
// ground to a front as high as a tree, a hut of the bones of great beasts, a room of stone without a corner in it.
// Each is planned from numbers and says nothing of what it is made of.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Floor, type Panel, type Post, type Roof, type Side, type Skeleton, type Vault, type Wall, bones, moved, roundRun, skeletonsTogether as together, walledAs } from '../../../../packages/render/building.ts';
import { bankAt } from './Bank.ts';
import { put } from '../Put.ts';
import { DEG, type Hand, door, lying, setAlong, upright, wallOf } from './Planning.ts';

export interface Wedge { /** its front, how far it runs back to a point, how high its front is */ wide: number; long: number; high: number; /** how far the front leans out for each metre up */ leans: number; /** the roof goes on so far before the front */ hood?: number; foot?: number; /** how much its slopes hang through, a share of its height */ sag?: number; /** plaited stuff so high at the foot of the front, what is painted over it: names from below, and how high each is, shares of the rest */ skirt?: number; bands?: ReadonlyArray<readonly [ of: string, share: number ]>; door?: { at: number; wide: number; high: number }; post?: number }
/** A hall like half a hull set on its stern: two slopes that begin as a point on the ground and end in a front that leans out over whoever stands before it. */
export function wedgeHall( { wide, long, high, leans, hood = 1, foot = 0.2, sag = 0.03, skirt = 2.4, bands = [ [ 'painted', 1 ] ], door: way = { at: - 0.9, wide: 0.75, high: 1.15 }, post: R = 0.15 }: Wedge ): Skeleton {

	// ( seen from above each slope is a triangle: its eave runs from the point at the back to a corner of the front, and the ridge is where the slope's own end is cut away )
	const half = wide / 2, E = Math.hypot( long, half ), c = long / E, s = half / E, up = high - foot;
	let top = half * c, cut = 0;
	for ( let i = 0; i < 12; i ++ ) { cut = s / c - leans * up / top / c; top = half / ( c + cut * s ); }
	const rise = Array.from( { length: 9 }, ( _, k ) => [ top * k / 8, foot + up * ( k / 8 - sag * Math.sin( Math.PI * k / 8 ) ) ] as const ), slope = ( e: 1 | - 1 ): Side => ( { at: [ 0, 0, e * half / 2 ], along: [ e * c, 0, s ], half: E / 2, rise, top, ends: e > 0 ? [ { hip: c / s }, { hip: cut } ] : [ { hip: cut }, { hip: c / s } ], sweep: { out: 0, up: 0, reach: 0 }, lifted: { corner: 0, over: 1 }, single: true } );
	const roof: Roof = { sides: [ slope( 1 ), slope( - 1 ) ], closing: 'gables', purlins: [], rafter: 0.1, thick: 0.4 };
	const face = ( y: number ) => long / 2 - hood + leans * ( y - foot ), open = ( y: number ) => Math.max( 0, half * ( 1 - ( y - foot ) / up - hood / long ) - 0.16 ), ridge = ( x: number ) => foot + up * Math.min( 1, ( x + long / 2 ) / ( long + leans * up ) );
	const posts: Post[] = [], bars: Bar[] = [], panels: Panel[] = [];
	for ( const x of [ - 0.12, 0.16, 0.4 ].map( ( t ) => t * long ) ) { const y = ridge( x ) - 0.55; posts.push( upright( [ x, - 0.4, 0 ], [ x, y, 0 ], R ) ); const h = 0.45 * y, z = half * ( ( x + long / 2 ) / long ) * ( 1 - h / ( y + 0.55 ) ); bars.push( lying( [ x + R + 0.09, h, - z ], [ x + R + 0.09, h, z ], 0.09, 'tie' ) ); }
	bars.push( lying( [ - long / 2 + 0.6, ridge( - long / 2 + 0.6 ) - 0.12, 0 ], [ long / 2 + leans * up + 0.9, high + 0.9 * up / ( long + leans * up ) - 0.12, 0 ], 0.8 * R, 'ridge pole' ) );
	const n = Math.hypot( 1, leans ), out: Vec = [ 1 / n, - leans / n, 0 ], tip = foot + up * ( 1 - hood / long - 0.16 / half ), whole = tip - skirt, shares = bands.reduce( ( a, b ) => a + b[ 1 ], 0 );
	let y0 = skirt;
	for ( const [ of, share ] of bands ) {

		const y1 = y0 + whole * share / shares, w0 = open( y0 ), w1 = open( y1 ), v = ( y1 - y0 ) * n;
		// ( a pattern is laid from the middle of its band )
		panels.push( { of, at: [ face( ( y0 + y1 ) / 2 ), ( y0 + y1 ) / 2, 0 ], along: [ 0, 0, - 1 ], out, area: { corners: [ [ - w0, - v / 2 ], [ w0, - v / 2 ], [ w1, v / 2 ], [ - w1, v / 2 ] ], holes: [] } } );
		bars.push( lying( [ face( y0 ) + 0.09, y0, - w0 - 0.2 ], [ face( y0 ) + 0.09, y0, w0 + 0.2 ], 0.055, 'frieze' ) );
		y0 = y1;

	}
	// ( it stands upright under a front that leans out: the slopes close in on it sooner )
	const w = open( 0.1 ), under = ( z: number ) => foot + up * ( 1 - hood / long - ( Math.abs( z ) + 0.16 ) / half ) / ( 1 + leans * up / long ), wall = wallOf( 'skirt', [ face( foot ), w ], [ face( foot ), - w ], 0, ( q ) => Math.max( 0.05, Math.min( skirt + 0.05, under( q - w ) ) ), 0.08, [ door( w + way.at, way.wide, way.high ) ], 'gable' );
	return moved( bones( { posts, bars, panels, walls: [ wall ], roofs: [ roof ] } ), [ 0, 0, 0 ], - Math.PI / 2 );

}

/** The outline of a hut of hides from its foot to its crown, shares of its radius and of its height. */
const HUT = [ [ 1, 0 ], [ 0.985, 0.2 ], [ 0.91, 0.45 ], [ 0.74, 0.7 ], [ 0.5, 0.87 ], [ 0.24, 0.97 ], [ 0, 1 ] ] as const;
export interface BoneHut { radius: number; high: number; /** rows of jaws round its foot, each stood on the last */ rows?: number; /** how far the way in reaches round it, degrees */ gap?: number; /** bones laid on the hides */ over?: number }
/** Hides over a dome of poles; round it jaws stood in one another in rows, tusks for a doorway, long bones laid all over so that the wind takes nothing. Its door toward + z. */
export function boneHut( { radius: R, high, rows = 4, gap = 46, over = 96 }: BoneHut ): Skeleton {

	const at = ( t: number ) => { let k = 1; while ( k < HUT.length - 1 && HUT[ k ][ 1 ] < t ) k ++; const [ a, b ] = [ HUT[ k - 1 ], HUT[ k ] ], q = ( t - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ); return 0.94 * R * ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * q ); }, vault: Vault = { of: 'hides', as: 'dome', corners: [ [ - 0.94 * R, 0.94 * R ], [ 0.94 * R, 0.94 * R ], [ 0.94 * R, - 0.94 * R ], [ - 0.94 * R, - 0.94 * R ] ], spring: 0, rise: high, thick: 0.02, line: HUT.map( ( [ r, y ] ) => [ 0.94 * r * R, y * high ] as const ), seen: 'both' };
	const ring = ( r: number, y: number, g = gap ) => Array.from( { length: 33 }, ( _, k ): Vec => { const a = ( 90 + g / 2 + ( 360 - g ) * k / 32 ) * DEG; return [ r * Math.cos( a ), y, r * Math.sin( a ) ]; } ), all: Skeleton[] = [ bones( { vaults: [ vault ] } ) ], row = 0.34;
	// ( one row chin down, the next chin up, their branches in one another )
	for ( let j = 0; j < rows; j ++ ) { const y = j * row, r = at( Math.min( 0.9, ( y + 0.2 ) / high ) ) + 0.2; all.push( setAlong( 'jaw', ring( r, j % 2 ? y + 0.56 : y - 0.04, gap + 6 * ( j % 2 ) ), 0.46, j % 2 ? - 0.6 : 0.6, { turn: j % 2 ? 90 : 90, lean: 0.12 } ) ); }
	all.push( setAlong( 'leg bone', ring( R + 0.16, - 0.1, gap - 8 ).slice( 0, 3 ), 0.24, 1.3, { turn: 90 } ), setAlong( 'leg bone', ring( R + 0.16, - 0.1, gap - 8 ).slice( - 3 ), 0.24, 1.3, { turn: 90 } ) );
	const posts: Post[] = [ - 1, 1 ].flatMap( ( e ) => [ put( 'tusk', [ e * 0.92, - 0.15, R + 0.3 ], 1.98, e > 0 ? 0 : 180 * DEG ), put( 'tusk', [ e * 1, - 0.15, R + 0.95 ], 2.02, ( e > 0 ? 5 : 175 ) * DEG ) ] );
	for ( let k = 0; k < over; k ++ ) {

		// ( spread as the seeds of a sunflower are, the way in left free; each lies on the slope, up it or across )
		const t = 0.5 + 0.48 * ( 1 - Math.sqrt( ( k + 0.5 ) / over ) ), a = k * 2.39996, of = k % 6 === 1 ? 'tusk' : k % 2 === 0 ? 'shoulder blade' : 'leg bone', size = { tusk: 1.25, 'shoulder blade': 0.92, 'leg bone': 0.95 }[ of ] * ( 1 + 0.2 * Math.sin( k * 4.3 ) ), twist = 1.15 * Math.sin( k * 3.7 );
		if ( Math.sin( a ) > 0.8 && t < 0.74 ) continue;
		const e = 0.03, r = at( t ), up = [ ( at( Math.min( 1, t + e ) ) - r ), e * high ], l = Math.hypot( up[ 0 ], up[ 1 ] ), [ c, s ] = [ Math.cos( a ), Math.sin( a ) ], way: Vec = [ Math.cos( twist ) * up[ 0 ] / l * c - Math.sin( twist ) * s, Math.cos( twist ) * up[ 1 ] / l, Math.cos( twist ) * up[ 0 ] / l * s + Math.sin( twist ) * c ], out: Vec = [ up[ 1 ] / l * c, - up[ 0 ] / l, up[ 1 ] / l * s ], mid = ( q: number, o: number ): Vec => [ r * c + way[ 0 ] * q + out[ 0 ] * o, t * high + way[ 1 ] * q + out[ 1 ] * o, r * s + way[ 2 ] * q + out[ 2 ] * o ];
		posts.push( { of, foot: mid( - size / 2, 0.1 ), head: mid( size / 2, 0.1 ), radius: 0.06, corner: false, way: of === 'shoulder blade' ? [ way[ 1 ] * out[ 2 ] - way[ 2 ] * out[ 1 ], way[ 2 ] * out[ 0 ] - way[ 0 ] * out[ 2 ], way[ 0 ] * out[ 1 ] - way[ 1 ] * out[ 0 ] ] : out } );

	}
	// ( before the way in a short passage of hides between the tusks )
	const arc: Vault = { of: 'hides', as: 'barrel', corners: [ [ 0.86, R - 0.35 ], [ 0.86, R + 1 ], [ - 0.86, R + 1 ], [ - 0.86, R - 0.35 ] ], spring: 0, rise: 1.62, thick: 0.02, seen: 'both' };
	all.push( bones( { vaults: [ arc ] } ) );
	return together( ...all, bones( { posts } ) );

}

export interface StoneRoom { /** inside */ long: number; wide: number; corner: number; thick: number; high: number; door: { wide: number; high: number }; /** a way in between two walls: how long, how wide it is */ passage?: readonly [ long: number, wide: number ]; /** earth lies against it from outside, level with its head and then down to the ground, so far out */ bank?: number; holds?: Hand[ 'holds' ] }
/** A room of dry stone with round corners, its door toward + z: a hearth in the middle, beds to both sides, shelves over against the door. */
export function stoneRoom( { long, wide, corner, thick, high, door: way, passage, bank, holds = [] }: StoneRoom ): Skeleton {

	const X = long / 2 + thick / 2, Z = wide / 2 + thick / 2, r = corner + thick / 2, walls: Wall[] = [], head = ( l: number, odd: number ) => Array.from( { length: 7 }, ( _, k ) => [ l * k / 6, high * ( 1 - 0.09 * ( 0.5 + 0.5 * Math.sin( 2.1 * k + 7 * odd ) ) ) ] as const );
	const flat = ( a: Corner, b: Corner, odd: number, holes: Wall[ 'holes' ] = [] ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); walls.push( { ...walledAs( { from: [ a[ 0 ], 0, a[ 1 ] ], to: [ b[ 0 ], 0, b[ 1 ] ], thick, head: head( l, odd ), holes }, 'wall' ), as: 'free' } ); }, bent = ( [ x, z ]: Corner, from: number, odd: number ) => walls.push( { ...walledAs( roundRun( [ x, z ], r, { thick, head: head( r * Math.PI / 2, odd ) }, { foot: 0, from, turn: - Math.PI / 2 } ), 'wall' ), as: 'free' } );
	flat( [ - X + r, Z ], [ X - r, Z ], 1, [ door( X - r, way.wide, way.high ) ] );
	bent( [ X - r, Z - r ], Math.PI / 2, 2 );
	flat( [ X, Z - r ], [ X, - Z + r ], 3 );
	bent( [ X - r, - Z + r ], 0, 4 );
	flat( [ X - r, - Z ], [ - X + r, - Z ], 5 );
	bent( [ - X + r, - Z + r ], - Math.PI / 2, 6 );
	flat( [ - X, - Z + r ], [ - X, Z - r ], 7 );
	bent( [ - X + r, Z - r ], Math.PI, 8 );
	const out = Z + thick / 2, run = passage?.[ 0 ] ?? 0, half = ( passage?.[ 1 ] ?? 0 ) / 2, ring = ( o: number ): Corner[] => [ [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ], [ - 1, 1 ] ].flatMap( ( [ e, f ], q ) => Array.from( { length: 7 }, ( _, k ): Corner => { const u = ( 90 - 90 * q - 15 * k ) * DEG; return [ e * ( X - r ) + ( r + o ) * Math.cos( u ), f * ( Z - r ) + ( r + o ) * Math.sin( u ) ]; } ) );
	// ( the walls of the passage sink with the bank they stand in )
	const falls = ( d: number ) => Math.max( 0.3, 0.98 * high * bankAt( d / ( bank ?? run ) ) ), way2 = passage ? [ - 1, 1 ].map( ( e ) => { const w = wallOf( 'wall', [ e * ( half + 0.25 ), e > 0 ? out + run : out - 0.05 ], [ e * ( half + 0.25 ), e > 0 ? out - 0.05 : out + run ], 0, ( q ) => falls( e > 0 ? run - q : q ), 0.5, [], 'free' ); return w; } ) : [];
	const floors: Floor[] = bank ? [ { as: 'floor', of: 'bank', corners: ring( thick / 2 + bank ), holes: [ ring( 0.15 - thick / 2 ), [ [ - half - 0.36, 0 ], [ half + 0.36, 0 ], [ half + 0.36, out + run + 9 ], [ - half - 0.36, out + run + 9 ] ] ], top: 0.95 * high, thick: high, way: [ 1, 0, 0 ] } ] : [];
	return bones( { floors, walls: [ ...walls, ...way2 ], posts: holds.map( ( [ of, x, z, h, turn = 0 ] ) => put( of, [ x * long / 2, 0, z * wide / 2 ], h, turn * DEG ) ) } );

}
