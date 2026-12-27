// A house of the first builders: a skeleton and a list of what it is made of. What only they have is laid here, round
// wood as it grew, roofs of grass and bark, walls of staves, mats, bark and shells, floors of poles, the things
// that stand about; everything else goes the way the other kinds' does ( ../others/Building.ts ).
//
// Nothing of theirs is cut to fit, so in the end every place where two sticks meet is found and tied ( Ties.ts ).
import { type Bearing, type StructureBuild as Build, type Bundle, type Mat, type Structure, type MadeVec as Vec, growBundle, weaveMat } from '../../../../packages/render/making.ts';
import { type Decay, type Floor, type Post, type Skeleton, type Wall, headAt } from '../../../../packages/render/building.ts';
import { type Aged, type Sort, aged } from '../Aged.ts';
import { X, Y, carved, from, jog } from '../Laying.ts';
import type { By } from '../europe/Building.ts';
import { CORE } from '../europe/Masonries.ts';
import { EUROPE_WOODS } from '../europe/Woods.ts';
import { type OthersKit, roofNetted, stood } from '../others/Building.ts';
import { type Banked, banked } from './Bank.ts';
import { type TribeRoof, bedOf, jointed, roofed } from './Covers.ts';
import { type Stick, type Wood, stuck } from './Sticks.ts';
import type { Thing } from './Things.ts';
import { type TieKit, jointsIn, tied } from './Ties.ts';
import { type TribeWall, walled } from './Walls.ts';

/** Posts and beams as they grew. `straight`: how far one strays, against its kind; `smoked`: how much older it looks; `free`: nothing is tied to it; `weed`: what grows on it where it stands in water, whose top is at 0. */
export interface Stuck { as: 'stick'; wood: Wood; straight?: number; smoked?: number; free?: boolean; weed?: Bundle; variants?: number }
/** A floor of poles side by side: `apart`, from one to the next, a share of their thickness. */
export interface Sticked { as: 'sticks'; wood: Wood; r: number; apart: number; most?: number }
export interface Matting { as: 'matting'; mat: Mat; wide: number; long: number }
/** Shells and found stones stand in a wall that is laid by the entry `under`; `core`: how far its faces lie behind the whole wall's. */
export interface Behind { under?: string; core?: number }
type Walling = ( TribeWall & Behind ) | NonNullable<OthersKit[ 'walls' ][ string ]>;
export interface TribeKit extends Omit<OthersKit, 'walls' | 'posts' | 'bars' | 'floors' | 'roofs'> {
	walls: By<Walling>;
	posts?: By<NonNullable<NonNullable<OthersKit[ 'posts' ]>[ string ]> | Stuck | Thing>;
	bars?: By<NonNullable<NonNullable<OthersKit[ 'bars' ]>[ string ]> | Stuck>;
	floors?: By<NonNullable<NonNullable<OthersKit[ 'floors' ]>[ string ]> | Banked | Sticked | Matting>;
	roofs?: By<NonNullable<NonNullable<OthersKit[ 'roofs' ]>[ string ]> | TribeRoof>;
	ties?: TieKit;
}

const named = <T>( of: By<T> | undefined, ...names: ReadonlyArray<string | undefined> ): T | null => { if ( ! of ) return null; for ( const n of names ) if ( n !== undefined && of[ n ] !== undefined ) return of[ n ]; return of.other ?? null; };
const isOwn = <T extends { as: string }>( k: object | null, ...as: Array<T[ 'as' ]> ): k is T => k !== null && 'as' in k && as.includes( k.as as T[ 'as' ] );
const less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], long = ( v: Readonly<Vec> ) => Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] );

/** What of a line across an outline lies within it. */
function within( corners: Floor[ 'corners' ], [ x, z ]: readonly [ number, number ], [ u, v ]: readonly [ number, number ] ): Array<readonly [ number, number ]> {

	const at: number[] = [];
	corners.forEach( ( [ a, b ], i ) => { const [ c, d ] = corners[ ( i + 1 ) % corners.length ], p = - ( a - x ) * v + ( b - z ) * u, q = - ( c - x ) * v + ( d - z ) * u; if ( ( p < 0 ) !== ( q < 0 ) ) { const t = p / ( p - q ); at.push( ( a + ( c - a ) * t - x ) * u + ( b + ( d - b ) * t - z ) * v ); } } );
	at.sort( ( a, b ) => a - b );
	return Array.from( { length: at.length >> 1 }, ( _, k ) => [ at[ 2 * k ], at[ 2 * k + 1 ] ] as const );

}
function sticked( s: Structure, name: string, { corners, holes, top, way }: Floor, { wood, r, apart, most = 4 }: Sticked ): Stick[] {

	const sticks: Stick[] = [], l = Math.hypot( way[ 0 ], way[ 2 ] ), u = [ way[ 0 ] / l, way[ 2 ] / l ] as const, side = [ - u[ 1 ], u[ 0 ] ] as const, off = corners.map( ( [ x, z ] ) => x * side[ 0 ] + z * side[ 1 ] ), lo = Math.min( ...off ), hi = Math.max( ...off ), n = Math.max( 1, Math.round( ( hi - lo ) / ( 2 * r * apart ) ) );
	for ( let k = 0; k < n; k ++ ) {

		const o = lo + ( k + 0.5 ) * ( hi - lo ) / n, base = [ side[ 0 ] * o, side[ 1 ] * o ] as const, q = r * ( 1 + jog( s, 0.14 ) );
		let runs = within( corners, base, u );
		for ( const h of holes ) for ( const [ a, b ] of within( h, base, u ) ) runs = runs.flatMap( ( [ p, e ] ) => a >= e || b <= p ? [ [ p, e ] as const ] : [ ...a > p + 0.1 ? [ [ p, a ] as const ] : [], ...b < e - 0.1 ? [ [ b, e ] as const ] : [] ] );
		for ( const [ a, b ] of runs ) {

			const e = 0.05 + jog( s, 0.05 ), line: Vec[] = [ a - e, b + e ].map( ( t ): Vec => [ base[ 0 ] + u[ 0 ] * t, top - r + jog( s, 0.12 * r ), base[ 1 ] + u[ 1 ] * t ] ), laid = jointed( s, name, wood, line, q, { most } );
			if ( k % 7 === 3 || k === 0 || k === n - 1 ) sticks.push( ...laid );

		}

	}
	return sticks;

}
function matted( s: Structure, name: string, { corners, top }: Floor, { mat, wide, long: tall }: Matting ): void {

	const xs = corners.map( ( c ) => c[ 0 ] ), zs = corners.map( ( c ) => c[ 1 ] ), k = s.bearing.coarse ?? 1, seen: Mat = { ...mat, width: wide, height: tall, billow: 0.012, rows: Math.max( 1, Math.round( mat.rows / k ) ), columns: Math.max( 2, Math.round( mat.columns / k ) ) }, [ x0, x1, z0, z1 ] = [ Math.min( ...xs ), Math.max( ...xs ), Math.min( ...zs ), Math.max( ...zs ) ];
	const nx = Math.max( 1, Math.round( ( x1 - x0 ) / wide ) ), nz = Math.max( 1, Math.round( ( z1 - z0 ) / tall ) ), inside = ( x: number, z: number ) => within( corners, [ x0 - 1, z ], [ 1, 0 ] ).some( ( [ a, b ] ) => x - x0 + 1 > a - 0.05 && x - x0 + 1 < b + 0.05 );
	for ( let i = 0; i < nx; i ++ ) for ( let j = 0; j < nz; j ++ ) {

		const x = x0 + ( i + 0.5 ) * ( x1 - x0 ) / nx, z = z0 + ( j + 0.5 ) * ( z1 - z0 ) / nz;
		if ( [ - 0.42, 0.42 ].some( ( a ) => [ - 0.42, 0.42 ].some( ( b ) => ! inside( x + a * wide, z + b * tall ) ) ) ) continue;
		s.place( s.kind( name, [ wide, tall ], 3, ( mesh, seed ) => weaveMat( mesh, seen, seed ), { ...seen, long: [ wide, tall ] } ), [ x + jog( s, 0.05 ), top + 0.012 + 0.008 * ( ( i + j ) % 2 ), z + jog( s, 0.05 ) ], [ 1, 0, jog( s, 0.05 ) ], Y, { older: jog( s, 0.2 ) } );

	}

}

function set( s: Structure, name: string, { foot, head, way = X }: Post, { of, high, climbs, variants = 2, thin = Math.min( 0.03, 0.25 * high ) }: Thing ): void {

	const d = less( head, foot ), size = long( d ) / high, side: Vec = [ way[ 0 ], way[ 1 ], way[ 2 ] ];
	for ( const [ k, one ] of of.entries() ) {

		// ( however far away it is seen from, a bowl keeps its wall and a ladder its rungs )
		const kind = carved( s, of.length > 1 ? `${ name } ${ k }` : name, one, variants, thin );
		// ( what climbs is drawn along x; the rest stands: its y is the way from its foot to its head )
		if ( climbs ) s.place( kind, foot, d, side, { size, older: jog( s, 0.12 ) } );
		else { const t = ( side[ 0 ] * d[ 0 ] + side[ 1 ] * d[ 1 ] + side[ 2 ] * d[ 2 ] ) / ( d[ 0 ] ** 2 + d[ 1 ] ** 2 + d[ 2 ] ** 2 ); s.place( kind, foot, from( side, d, - t ), d, { size, older: jog( s, 0.12 ) } ); }

	}

}

function planted( dry: Structure, wet: Structure, name: string, p: Post, { wood, straight, smoked = 0, weed, variants }: Stuck ): Stick[] {

	const put = { straight, older: smoked + jog( dry, 0.14 ), variants }, { foot, head, radius } = p;
	if ( ! weed || foot[ 1 ] > - 0.9 ) return [ stuck( dry, name, wood, [ foot, head ], radius, { ...put, held: 1 } ) ];
	// ( dark below the line that the water reaches, and what grows there round it )
	const line = 0.16 + jog( dry, 0.06 ), t = ( line - foot[ 1 ] ) / ( head[ 1 ] - foot[ 1 ] ), at = from( foot, less( head, foot ), t ), n = Math.round( 90 * radius );
	stuck( wet, `${ name } foot`, wood, [ foot, from( at, Y, 0.03 ) ], radius * 1.04, { ...put, older: 0.32 + jog( wet, 0.1 ), held: 1, straight: 0.3 } );
	for ( let k = 0; k < n; k ++ ) { const a = 2 * Math.PI * ( k + wet.rng() ) / n, o: Vec = [ Math.cos( a ), 0, Math.sin( a ) ], y = line - 0.03 - 0.34 * wet.rng(), q = from( foot, less( head, foot ), ( y - foot[ 1 ] ) / ( head[ 1 ] - foot[ 1 ] ) ); wet.place( wet.kind( 'weed', [], 6, ( mesh, seed ) => growBundle( mesh, weed, seed ), weed ), from( q, o, radius * 0.96 ), [ 0.35 * o[ 0 ], - 1, 0.35 * o[ 2 ] ], o, { size: 0.5 + 0.9 * wet.rng(), older: jog( wet, 0.3 ) } ); }
	return [ stuck( dry, name, wood, [ at, head ], radius, { ...put, held: 1, straight: 0.6 } ) ];

}

/** The wall behind another's face; one that stands by itself is shorter and lower than what it is hidden by. */
function behind( w: Wall, of: string, core: number, alone: boolean ): Wall {

	const thick = w.thick - 2 * core, d = less( w.to, w.from ), l = long( d );
	if ( ! alone || ! core || w.about ) return { ...w, of, thick };
	return { ...w, of, thick, from: from( w.from, d, core / l ), to: from( w.to, d, - core / l ), head: w.head.map( ( [ x, y ] ) => [ Math.max( 0, Math.min( l - 2 * core, x - core ) ), Math.max( 0.05, y - 0.05 ) ] as const ), holes: w.holes?.map( ( h ) => ( { ...h, at: h.at - core } ) ) };

}

/** What is left of a wall that lies behind others' faces: rain washes it down as far as they have fallen. */
function washed( w: Wall, { aging }: Aged ): Wall {

	if ( w.about || ! aging.decay.fallen ) return w;
	const d = less( w.to, w.from ), l = long( d ), n = Math.max( 2, Math.ceil( l / 0.2 ) );
	return { ...w, head: Array.from( { length: n + 1 }, ( _, k ) => { const x = l * k / n, p = from( w.from, d, k / n ), least = Math.min( ...[ - 0.2, 0, 0.2 ].map( ( s ) => aging.standing( p[ 0 ] + s * d[ 0 ] / l, p[ 2 ] + s * d[ 2 ] / l ) ) ); return [ x, Math.max( 0.06, Math.min( headAt( w.head, x ), least - w.from[ 1 ] - 0.12 ) ) ] as const; } ) };

}

/** Lays a building; `seed` and `decay` as everywhere. */
export function builtByHand( build: Build, bearing: Bearing, seed: number, house: Skeleton, kit: TribeKit, decay?: Decay ): void {

	let k = 0;
	const old = decay && aged( house, decay, seed ), next = ( sort: Sort, more: Partial<Bearing> = {} ) => build.structure( { ...old ? old.bearing( bearing, sort ) : bearing, ...more }, ( seed + 16384 ) * 64 + k ++ ), { walls, posts, bars, floors, roofs, ties } = kit, sticks: Stick[] = [];
	const wallOf = ( w: Wall ) => named( walls, w.of, w.as ), own = house.walls.filter( ( w ) => isOwn<TribeWall>( wallOf( w ), 'staves', 'mats', 'bark', 'shells', 'found' ) ), under: Wall[] = [];
	for ( const one of new Set( own.map( ( w ) => wallOf( w ) as TribeWall & Behind ) ) ) { const all = own.filter( ( w ) => wallOf( w ) === one ); sticks.push( ...walled( next( 'walls' ), all[ 0 ].of ?? 'wall', one, all ) ); if ( one.under ) under.push( ...all.map( ( w ) => { const core = behind( w, one.under!, one.core ?? 0, one.as === 'found' && !! one.both ); return old ? washed( core, old ) : core; } ) ); }
	const stuckPosts = house.posts.filter( ( p ) => isOwn<Stuck>( named( posts, p.of ), 'stick' ) ), things = house.posts.filter( ( p ) => isOwn<Thing>( named( posts, p.of ), 'thing' ) );
	if ( stuckPosts.length ) { const s = next( 'posts' ), wet = next( 'posts', { damp: 0.9 } ); for ( const p of stuckPosts ) { const one = named( posts, p.of ) as Stuck, laid = planted( s, wet, p.of ?? 'post', p, one ); if ( ! one.free ) sticks.push( ...laid ); } }
	if ( things.length ) { const s = next( 'posts' ); for ( const p of things ) set( s, p.of!, p, named( posts, p.of ) as Thing ); }
	const stuckBars = house.bars.filter( ( b ) => isOwn<Stuck>( named( bars, b.of, b.as ), 'stick' ) );
	if ( stuckBars.length ) { const s = next( 'bars' ); for ( const b of stuckBars ) { const one = named( bars, b.of, b.as ) as Stuck, d = less( b.to, b.from ), up = b.off ?? Y, line: Vec[] = b.bow ? Array.from( { length: 13 }, ( _, i ) => { const t = i / 12; return from( from( b.from, d, t ), up, 4 * b.bow! * t * ( 1 - t ) ); } ) : [ b.from, b.to ], laid = stuck( s, b.of ?? b.as, one.wood, line, b.high / 2, { straight: one.straight ?? 0.8, older: ( one.smoked ?? 0 ) + jog( s, 0.14 ), variants: one.variants } ); if ( ! one.free ) sticks.push( laid ); } }
	const ownFloors = house.floors.filter( ( f ) => isOwn<Banked | Sticked | Matting>( named( floors, f.of, f.as ), 'bank', 'sticks', 'matting' ) );
	if ( ownFloors.length ) { const s = next( 'floors' ); for ( const f of ownFloors ) { const one = named( floors, f.of, f.as ) as Banked | Sticked | Matting; if ( one.as === 'sticks' ) sticks.push( ...sticked( s, f.of ?? 'floor pole', f, one ) ); else if ( one.as === 'bank' ) banked( s, 'bank', f, one ); else matted( s, f.of ?? 'floor mat', f, one ); } }
	const ownRoofs = house.roofs.filter( ( r ) => isOwn<TribeRoof>( named( roofs, r.of ), 'grass', 'bark' ) );
	if ( ownRoofs.length ) { const s = next( 'roofs' ); for ( const r of ownRoofs ) { const one = named( roofs, r.of ) as TribeRoof, net = named( kit.nets, r.of ); sticks.push( ...roofed( s, r, one ) ); if ( net ) roofNetted( s, 'net', net, { ...r, rafter: bedOf( one ) } ); } }
	if ( ties && sticks.length ) tied( next( 'bars' ), jointsIn( sticks ), ties );
	stood( build, bearing, seed, { ...house, walls: [ ...house.walls.filter( ( w ) => ! own.includes( w ) ), ...under ], posts: house.posts.filter( ( p ) => ! stuckPosts.includes( p ) && ! things.includes( p ) ), bars: house.bars.filter( ( b ) => ! stuckBars.includes( b ) ), floors: house.floors.filter( ( f ) => ! ownFloors.includes( f ) ), roofs: house.roofs.filter( ( r ) => ! ownRoofs.includes( r ) ) }, kit as OthersKit, decay );
	// ( what has come down lies at its foot )
	const stones = own.map( wallOf ).find( ( w ) => isOwn<Extract<TribeWall, { as: 'found' }>>( w, 'found' ) ) as Extract<TribeWall, { as: 'found' }> | undefined;
	old?.settled( build, bearing, ( seed + 16384 ) * 64 + 56, { ...EUROPE_WOODS.frame.beam, size: [ 1, 0.024, 0.18 ] }, stones?.stone ?? CORE );

}
