// A building of medieval Europe: a skeleton and a list of what it is made of. Nothing here knows what kind of
// building it is. Every thing in a skeleton has a name, its own or that of its sort, and the list says under
// that name what is taken for it; `other` stands for what it does not name.
import { type Bearing, type Build, type Carved, type Decay, type Log, type Point, type Post, type Structure, type Swelled, type Vec, type Wall, shortened, straightened } from '../../../render/building.ts';
import { type Sort, aged } from '../Aged.ts';
import { type FloorKit, floored } from '../Floors.ts';
import { type CoatedTimber, X, Y, carved, from, jog, timber } from '../Laying.ts';
import { type Masonry, masoned } from '../Masonry.ts';
import { type RailKit, railed } from '../Rails.ts';
import { type PoleRail, type RoundWall, poled, poles, roundWalls, trunks } from '../RoundWood.ts';
import { swelled } from '../SetDown.ts';
import { type StairKit, stepped } from '../Stairs.ts';
import { type CopingKit, type CorbelKit, type Course, type CoverKit, type WinderKit, banded, coped, corbelled, weathered, wound } from '../Stones.ts';
import { type VaultKit, vaulted } from '../Vaults.ts';
import { type Cladding, walled } from '../Walled.ts';
import { type RoofKit, covered } from './Coverings.ts';
import { type FrameKit, beamed, framedUp, posted } from './Frames.ts';
import { type Chain, type Group, type Hauled, chained, grouped, hauled } from './Hung.ts';
import { CORE } from './Masonries.ts';
import { EUROPE_WOODS } from './Woods.ts';
import { type OpeningKit, opened } from './Openings.ts';

/** What is said for each name: `other` for those that are not in it, `null` for nothing at all. */
export type By<T> = Readonly<Record<string, T | null>>;
const named = <T>( of: By<T> | undefined, ...names: ReadonlyArray<string | undefined> ): T | null => { if ( ! of ) return null; for ( const n of names ) if ( n !== undefined && of[ n ] !== undefined ) return of[ n ]; return of.other ?? null; };

/** A column of round stones between a foot and a capital, drawn for a shaft `radius` thick and laid as large as the skeleton's; `high`: how high the two are, drawn. */
export interface Column { as: 'column'; look: Omit<Carved, 'form'>; radius: number; foot: Carved; head: Carved; high: readonly [ foot: number, head: number ]; drum: number; sides?: number }
/** Something that stands on its own foot: a pinnacle, a cross, a weathercock. As it is drawn it is so high. */
export interface Finial { as: 'finial'; of: Carved | CoatedTimber; high: number }

type WallsOf = Masonry | FrameKit | Cladding | RoundWall;
export interface EuropeKit {
	walls: By<WallsOf>;
	/** what lies on the heads of walls that stand free and of gables that go up past the roof */
	copings?: By<CopingKit>;
	openings?: By<OpeningKit>;
	roofs?: By<RoofKit>;
	/** ( a log is a whole stem, as thick as the skeleton says ) */
	posts?: By<CoatedTimber | Column | Finial | Group | Log>;
	bars?: By<Chain | CoatedTimber | Hauled | Log>;
	floors?: By<FloorKit>;
	flights?: By<StairKit>;
	rails?: By<RailKit | PoleRail>;
	vaults?: By<VaultKit & { seen?: 'inside' | 'outside' | 'both' }>;
	bands?: By<Course>;
	corbels?: By<CorbelKit>;
	covers?: By<CoverKit>;
	windings?: By<WinderKit>;
}
const isFrame = ( k: object ): k is FrameKit => 'pattern' in k;

/** The things of one sort by what is taken for them, in the order they come. */
function sorted<T, K>( all: readonly T[], kitOf: ( one: T ) => K | null ): Map<K, T[]> {

	const out = new Map<K, T[]>();
	for ( const one of all ) { const kit = kitOf( one ); if ( kit === null ) continue; const has = out.get( kit ); if ( has ) has.push( one ); else out.set( kit, [ one ] ); }
	return out;

}

function wallsOf( s: Structure, walls: readonly Wall[], kit: WallsOf ): void {

	const meet = ( a: Vec, b: Vec ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ) < 0.02;
	if ( isFrame( kit ) ) { walls = walls.flatMap( ( w ) => w.about ? straightened( w, 0.77, 3 ).map( ( q ) => ( { ...w, ...q, about: undefined, posts: undefined } as Wall ) ) : [ w ] ); for ( const w of walls ) framedUp( s, w, kit, { last: ! walls.some( ( q ) => meet( q.from, w.to ) ) } ); return; }
	if ( 'as' in kit && kit.as !== 'skins' ) roundWalls( s, walls, kit );
	else if ( 'as' in kit ) walled( s, walls, kit );
	else masoned( s, walls, kit );

}

/** A post of stone, or what stands for one. */
function raised( s: Structure, post: Post, kit: Column | Finial ): void {

	const { foot, head, radius, way = X } = post, high = head[ 1 ] - foot[ 1 ], name = post.of ?? 'post';
	if ( kit.as === 'finial' ) { s.place( 'size' in kit.of ? timber( s, name, kit.of, 2 ) : carved( s, name, kit.of, 2 ), foot, way, Y, { size: high / kit.high, older: jog( s, 0.08 ) } ); return; }
	const size = radius / kit.radius, [ low, top ] = kit.high.map( ( v ) => v * size ), room = high - low - top, n = Math.max( 1, Math.round( room / kit.drum ) ), each = room / n, R = Math.round( radius * 1000 ) / 1000, { sides } = kit;
	s.place( carved( s, `${ name } foot`, kit.foot, 2 ), foot, way, Y, { size, older: jog( s, 0.1 ) } );
	const ring = sides ? Array.from( { length: sides }, ( _, k ): Point => { const a = ( k + 0.5 ) * 2 * Math.PI / sides; return [ R / Math.cos( Math.PI / sides ) * Math.cos( a ), R / Math.cos( Math.PI / sides ) * Math.sin( a ) ]; } ) : [], long = Math.round( ( each - 0.004 ) * 1000 ) / 1000;
	for ( let k = 0; k < n; k ++ ) s.place( carved( s, `${ name } drum`, { ...kit.look, form: sides ? { kind: 'run', straight: true, long, line: ring } : { kind: 'turned', line: [ [ - long / 2, 0 ], [ - long / 2, R ], [ - long / 2, R ], [ long / 2, R ], [ long / 2, R ], [ long / 2, 0 ] ] } }, 4 ), from( foot, Y, low + ( k + 0.5 ) * each ), Y, sides ? [ way[ 2 ], 0, - way[ 0 ] ] : [ Math.cos( 7 * k ), 0, Math.sin( 7 * k ) ], { older: jog( s, 0.1 ) } );
	s.place( carved( s, `${ name } head`, kit.head, 2 ), from( foot, Y, high - top ), way, Y, { size, older: jog( s, 0.06 ) } );

}
const isLog = ( k: object ): k is Log => 'knots' in k && 'cracks' in k;
const isStanding = ( k: object ): k is Column | Finial | Group => 'as' in k;

/** A gable that goes up past its roof as far as the outer faces of the walls it meets, for what is laid on its head: the wall itself ends where their middles meet. */
function outToOut( w: Wall, walls: readonly Wall[] ): Wall {

	if ( w.as !== 'parapet' || w.about ) return w;
	const l = Math.hypot( w.to[ 0 ] - w.from[ 0 ], w.to[ 2 ] - w.from[ 2 ] ), d: Vec = [ ( w.to[ 0 ] - w.from[ 0 ] ) / l, 0, ( w.to[ 2 ] - w.from[ 2 ] ) / l ];
	const [ a, b ] = [ w.from, w.to ].map( ( p ) => { const q = walls.find( ( o ) => o !== w && o.as !== 'parapet' && [ o.from, o.to ].some( ( v ) => Math.hypot( v[ 0 ] - p[ 0 ], v[ 2 ] - p[ 2 ] ) < 0.02 ) && Math.abs( ( o.to[ 0 ] - o.from[ 0 ] ) * d[ 2 ] - ( o.to[ 2 ] - o.from[ 2 ] ) * d[ 0 ] ) > 0.1 ); return q ? q.thick / 2 : 0; } );
	if ( ! a && ! b ) return w;
	const head = w.head.map( ( [ s, h ] ): readonly [ number, number ] => [ s + a, h ] ), n = head.length, level = ( i: number, j: number ) => Math.abs( head[ i ][ 1 ] - head[ j ][ 1 ] ) < 1e-4;
	return { ...w, from: from( w.from, d, - a ), to: from( w.to, d, b ), head: [ ...a ? [ [ 0, head[ 0 ][ 1 ] ] as const ] : [], ...head.slice( a && level( 0, 1 ) ? 1 : 0, b && level( n - 1, n - 2 ) ? n - 1 : n ), ...b ? [ [ l + a + b, head[ n - 1 ][ 1 ] ] as const ] : [] ], holes: w.holes?.map( ( h ) => ( { ...h, at: h.at + a } ) ) };

}

/** With its stacks built down to the ground, where a chimney is told only from the roof up: what is left when the roof has fallen in. */
function grounded( house: Swelled ): Swelled {

	const stacks = house.walls.filter( ( w ) => w.of === 'chimney' ), under = ( w: Wall ) => stacks.some( ( o ) => o.from[ 1 ] < w.from[ 1 ] - 0.01 && Math.hypot( o.from[ 0 ] - w.from[ 0 ], o.from[ 2 ] - w.from[ 2 ] ) < 0.4 );
	return { ...house, walls: house.walls.map( ( w ) => w.of !== 'chimney' || w.from[ 1 ] < 0.5 || under( w ) ? w : { ...w, from: [ w.from[ 0 ], 0, w.from[ 2 ] ], to: [ w.to[ 0 ], 0, w.to[ 2 ] ], head: w.head.map( ( [ s, h ] ): readonly [ number, number ] => [ s, h + w.from[ 1 ] ] ), holes: w.holes?.map( ( h ) => ( { ...h, foot: h.foot + w.from[ 1 ], head: h.head + w.from[ 1 ] } ) ) } ) };

}

/** Lays a building. Each sort of thing is a structure of its own, and a building's `seed` leaves it room for 64 of them. `decay`: what time has done to it since. */
export function housed( build: Build, bearing: Bearing, seed: number, whole: Swelled, kit: EuropeKit, decay?: Decay ): void {

	let k = 0;
	if ( whole.swells ) bearing = swelled( bearing, whole.swells );
	if ( decay?.fallen ) whole = grounded( whole );
	const old = decay && aged( whole, decay, seed ), house = decay?.crooked || whole.swells ? { ...whole, bars: shortened( whole.bars, 2.2 ) } : whole, next = ( sort: Sort ) => build.structure( old ? old.bearing( bearing, sort ) : bearing, seed * 64 + k ++ ), { walls, copings, openings, roofs, posts, bars, floors, flights, rails, vaults, bands, corbels, covers, windings } = kit;
	for ( const [ one, all ] of sorted( house.walls, ( w ) => named( walls, w.of, w.as ) ) ) wallsOf( next( 'walls' ), all, one );
	for ( const [ one, all ] of sorted( house.walls.filter( ( w ) => w.as === 'free' || w.as === 'parapet' ), ( w ) => named( copings, w.of, w.as ) ) ) coped( next( 'copings' ), 'coping', one, all.map( ( w ) => outToOut( w, house.walls ) ) );
	for ( const [ one, all ] of sorted( house.openings, ( o ) => named( openings, o.of && `${ o.of } ${ o.as }`, o.as ) ) ) { const s = next( 'openings' ); for ( const o of all ) opened( s, o, one ); }
	for ( const [ one, all ] of sorted( house.corbels, ( c ) => named( corbels, c.of ) ) ) { const s = next( 'corbels' ); for ( const c of all ) corbelled( s, c.of, one, c.places ); }
	for ( const [ one, all ] of sorted( house.bands, ( b ) => named( bands, b.of ) ) ) { const s = next( 'bands' ); for ( const { of, on, at, inside } of all ) banded( s, of, one, on, at, { sides: inside ? [ - 1, 1, 0 ] : [ - 1, 0 ] } ); }
	if ( house.slopes.length ) { const one = named( covers, 'slope' ); if ( one ) weathered( next( 'slopes' ), 'cover', one, house.slopes ); }
	for ( const [ one, all ] of sorted( house.posts, ( p ) => named( posts, p.of ) ) ) { const s = next( 'posts' ); if ( isLog( one ) ) trunks( s, all, one ); else if ( isStanding( one ) ) for ( const p of all ) if ( one.as === 'group' ) grouped( s, p.foot, p.way ?? X, ( p.head[ 1 ] - p.foot[ 1 ] ) / one.high, one ); else raised( s, p, one ); else posted( s, all, one ); }
	for ( const [ one, all ] of sorted( house.bars, ( b ) => named( bars, b.of, b.as ) ) ) {

		const s = next( 'bars' );
		if ( isLog( one ) ) poles( s, all, one );
		else if ( ! ( 'as' in one ) ) beamed( s, all, one );
		else for ( const b of all ) if ( one.as === 'chain' ) chained( s, b, one ); else hauled( s, b, one );

	}
	for ( const [ one, all ] of sorted( house.floors, ( f ) => named( floors, f.of, f.as ) ) ) { const s = next( 'floors' ); for ( const f of all ) floored( s, f, one ); }
	for ( const [ one, all ] of sorted( house.flights, ( f ) => named( flights, f.of ) ) ) { const s = next( 'flights' ); for ( const f of all ) stepped( s, f, one ); }
	for ( const [ one, all ] of sorted( house.rails, ( r ) => named( rails, r.of, r.as ) ) ) { const s = next( 'rails' ); for ( const r of all ) if ( 'as' in one ) poled( s, r, one ); else railed( s, r, one ); }
	for ( const [ one, all ] of sorted( house.vaults, ( v ) => named( vaults, v.of, v.as ) ) ) { const s = next( 'vaults' ), { seen = 'inside', ...stones } = one; for ( const v of all ) vaulted( s, v, stones, seen ); }
	for ( const [ one, all ] of sorted( house.windings, () => named( windings, 'winding' ) ) ) { const s = next( 'windings' ); for ( const w of all ) wound( s, 'winder', one, w ); }
	for ( const [ one, all ] of sorted( house.roofs, ( r ) => named( roofs, r.of ) ) ) { const s = next( 'roofs' ); for ( const r of all ) covered( s, r, one ); }
	old?.settled( build, bearing, seed * 64 + 56, { ...EUROPE_WOODS.frame.beam, size: [ 1, 0.024, 0.18 ] }, CORE );

}
