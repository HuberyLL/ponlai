// A building of the city: a skeleton and a list of what it is made of. Nothing here knows what kind of building
// it is. Every thing in a skeleton has a name, its own or that of its sort, and the list says under that name
// what is taken for it; a list can leave out what its building does not have.
import { type Area, type Bar, type Bearing, type Build, type Facade, type Point, type Post, type Skeleton, type Structure, type Vec, type Wall, boundsOf, facesOfWalls, within } from '../../../render/building.ts';
import { type Fitting, type Look, type Member, drawn, drawnAlong, fitted, oblong, strip, tube } from '../Drawn.ts';
import { type FloorKit, floored } from '../Floors.ts';
import { type FrontKit, fronted, planeOfFront } from '../Fronts.ts';
import { type CoatedTimber, Y, jog, timber } from '../Laying.ts';
import { type Masonry, masoned } from '../Masonry.ts';
import { type PitchedKit, pitched } from '../Pitched.ts';
import { type RailKit, railed } from '../Rails.ts';
import { type Flat, type Skin, type Spread, skinned } from '../Skins.ts';
import { type StairKit, made, stepped } from '../Stairs.ts';
import { type Wear } from '../Wear.ts';

/** What is said for each name: `other` for those that are not in it, `null` for a name that gets nothing. */
export type By<T> = Readonly<Record<string, T | null>>;
const named = <T>( of: By<T> | undefined, ...names: ReadonlyArray<string | undefined> ): T | null | undefined => { if ( ! of ) return undefined; for ( const n of names ) if ( n !== undefined && of[ n ] !== undefined ) return of[ n ]; return of.other; };

/** What a wall is covered with: in front, behind, round its openings. `masonry`: it is laid of blocks, and `front` is then only what is put over them, if anything. */
export interface WallKit {
	masonry?: Masonry;
	front?: Skin;
	back?: Skin;
	/** the sides, the head and the sill of an opening; the ends and the top. As the front if not said; `null` for none */
	reveal?: Skin | null;
	top?: Skin | null;
	/** what the joints of a front in pieces show */
	bed?: Spread;
	/** other skins to a height over the wall's foot, the lowest first; `out`: how far one stands out before the rest */
	bands?: ReadonlyArray<{ upto: number; skin: Skin; out?: number; cap?: Member }>;
	/** along its head */
	coping?: Member;
	/** along its front at a height over its foot: a string course, a skirting */
	lines?: ReadonlyArray<{ at: number; member: Member; side?: 'front' | 'back' }>;
}
/** A post or a beam: a section of its own, or what the skeleton's sizes are cast or built of. `base`, `head`: what it stands on and what it ends in. */
export interface BearerKit { member?: Member; look?: Look; timber?: CoatedTimber; wear?: Wear; base?: Fitting; head?: Fitting; round?: number }

export interface CityKit {
	walls?: By<WallKit>;
	posts?: By<BearerKit>;
	bars?: By<BearerKit>;
	floors?: By<FloorKit>;
	flights?: By<StairKit>;
	roofs?: By<PitchedKit>;
	rails?: By<RailKit | { wall: WallKit; thick: number }>;
	fronts?: By<FrontKit>;
	/** a dim room behind each front, so that a pane has something to look into: how deep, how far its side walls stand past the front, how high it goes under and over it */
	rooms?: By<RoomKit>;
}
/** `open`: without walls at its sides, where a front goes on round a corner */
export interface RoomKit { deep: number; past?: number; under?: number; over?: number; wall: Spread; floor: Spread; open?: boolean }

/** The part of an area between two heights. */
export function between( { corners, holes }: Area, low: number, high: number ): Area | null {

	const cut = ( ring: ReadonlyArray<readonly [ number, number ]>, at: number, side: 1 | - 1 ) => ring.flatMap( ( p, i ) => { const q = ring[ ( i + 1 ) % ring.length ], a = side * ( p[ 1 ] - at ), b = side * ( q[ 1 ] - at ), x = ( a < 0 ) !== ( b < 0 ) ? [ [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * a / ( a - b ), at ] as const ] : []; return a < 0 ? x : [ p, ...x ]; } ), kept = ( ring: typeof corners ) => cut( cut( ring, low, 1 ), high, - 1 );
	const outer = kept( corners );
	return outer.length < 3 ? null : { corners: outer, holes: holes.map( kept ).filter( ( h ) => h.length > 2 && boundsOf( { corners: h } )[ 3 ] - boundsOf( { corners: h } )[ 2 ] > 1e-3 ) };

}

const near = ( a: Vec, b: Vec ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 2 ] - b[ 2 ] ) < 0.02;
/** Walls that stand on one another as one, from the lowest one's foot. */
function heaped( walls: readonly Wall[] ): Wall[] {

	const out: Wall[] = [];
	for ( const w of [ ...walls ].sort( ( a, b ) => a.from[ 1 ] - b.from[ 1 ] ) ) {

		const level = ( { head }: Wall ) => head.every( ( [ , h ] ) => Math.abs( h - head[ 0 ][ 1 ] ) < 1e-3 ), k = w.about ? - 1 : out.findIndex( ( q ) => ! q.about && level( q ) && Math.abs( q.thick - w.thick ) < 1e-3 && near( q.from, w.from ) && near( q.to, w.to ) && Math.abs( q.from[ 1 ] + q.head[ 0 ][ 1 ] - w.from[ 1 ] ) < 0.03 );
		if ( k < 0 ) { out.push( w ); continue; }
		const q = out[ k ], by = w.from[ 1 ] - q.from[ 1 ];
		out[ k ] = { ...q, head: w.head.map( ( [ a, h ] ) => [ a, h + by ] as const ), holes: [ ...q.holes ?? [], ...( w.holes ?? [] ).map( ( h ) => ( { ...h, foot: h.foot + by, head: h.head + by } ) ) ] };

	}
	return out;

}
/** Those that begin at one height together: only these can turn a corner into one another. */
const levelsOf = ( walls: readonly Wall[] ): Wall[][] => { const by = new Map<number, Wall[]>(); for ( const w of walls ) { const k = Math.round( w.from[ 1 ] * 50 ); by.set( k, [ ...by.get( k ) ?? [], w ] ); } return [ ...by.values() ]; };

function walled( s: Structure, walls: readonly Wall[], kit: WallKit ): void {

	const { masonry, front, back, reveal = front, top = front, bed, bands = [], coping, lines = [] } = kit;
	// ( bricks go up through all storeys, in one bond )
	if ( masonry ) for ( const level of levelsOf( heaped( walls ) ) ) masoned( s, level, masonry );
	const put = ( face: Flat, skin: Skin, out = 0 ) => {

		const f = out ? { ...face, at: [ 0, 1, 2 ].map( ( e ) => face.at[ e ] + face.out[ e ] * out ) as Vec } : face;
		if ( bed && skin.as !== 'spread' ) skinned( s, { ...f, at: [ 0, 1, 2 ].map( ( e ) => f.at[ e ] - f.out[ e ] * ( skin.as === 'set' ? skin.back : skin.thick ) ) as Vec }, bed );
		skinned( s, f, skin );

	};
	for ( const face of facesOfWalls( walls ) ) {

		if ( face.as === 'front' || face.as === 'back' ) {

			const own = face.as === 'front' ? front : back, over = masonry ? own?.thick ?? 0 : 0;
			let low = - 1;
			if ( face.as === 'front' ) for ( const { upto, skin, out = 0, cap } of bands ) { const area = between( face.area, low, upto ); if ( area ) { put( { ...face, area, ends: [ face.ends[ 0 ], face.ends[ 1 ], 0, 0 ] }, skin, out + ( masonry ? skin.thick : 0 ) ); if ( cap ) drawn( s, 'band', cap, from( face, 0, upto, out ), from( face, face.long, upto, out ), face.out, { most: 3 } ); } low = upto; }
			const area = low > 0 ? between( face.area, low, 1e6 ) : face.area;
			if ( own && area ) put( { ...face, area }, own, over );
			for ( const { at, member, side = 'front' } of lines ) if ( side === face.as ) drawn( s, 'line', member, from( face, 0, at ), from( face, face.long, at ), face.out, { most: 3 } );

		} else {

			const own = face.as === 'end' ? front : face.as === 'top' ? top : reveal;
			if ( own && ! masonry && ! ( face.as === 'top' && coping ) ) put( face, own );

		}

	}
	if ( coping ) for ( const chain of chains( walls ) ) drawnAlong( s, 'coping', coping, chain.line, { closed: chain.closed, most: 2.5, joint: 0.005 } );

}
const from = ( f: Flat, a: number, b: number, c = 0 ): Vec => [ 0, 1, 2 ].map( ( e ) => f.at[ e ] + f.along[ e ] * a + f.up[ e ] * b + f.out[ e ] * c ) as Vec;
/** The upper outer edges of walls as lines that turn their corners. */
function chains( walls: readonly Wall[] ): Array<{ line: Vec[]; closed: boolean }> {

	const edges = facesOfWalls( walls ).filter( ( f ) => f.as === 'front' ).flatMap( ( f ) => { const roof = f.area.corners.slice( 2 ).map( ( [ a, b ] ) => from( f, a, b ) ).reverse(); return [ roof ]; } ), out: Array<{ line: Vec[]; closed: boolean }> = [], near = ( a: Vec, b: Vec ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ) < 0.02;
	while ( edges.length ) {

		let line = edges.shift()!;
		for ( let found = true; found; ) { found = false; for ( let i = 0; i < edges.length; i ++ ) { if ( near( line[ line.length - 1 ], edges[ i ][ 0 ] ) ) line = [ ...line, ...edges[ i ].slice( 1 ) ]; else if ( near( edges[ i ][ edges[ i ].length - 1 ], line[ 0 ] ) ) line = [ ...edges[ i ].slice( 0, - 1 ), ...line ]; else continue; edges.splice( i, 1 ); found = true; break; } }
		const closed = line.length > 3 && near( line[ 0 ], line[ line.length - 1 ] );
		out.push( { line: closed ? line.slice( 0, - 1 ) : line, closed } );

	}
	return out;

}

function posted( s: Structure, { foot, head, radius, wide, way = [ 1, 0, 0 ] }: Post, { member, look, timber: wood, wear, base, head: top, round = 0.006 }: BearerKit ): void {

	const out: Vec = [ - way[ 2 ], 0, way[ 0 ] ], long = Math.hypot( head[ 0 ] - foot[ 0 ], head[ 1 ] - foot[ 1 ], head[ 2 ] - foot[ 2 ] );
	if ( member ) drawn( s, 'post', member, foot, head, out );
	else if ( look ) drawn( s, 'post', made( look, `${ radius } ${ wide?.join( ' ' ) ?? '' } ${ round }`, () => [ strip( look, wide ? oblong( - wide[ 1 ], wide[ 1 ], - wide[ 0 ], wide[ 0 ] ) : tube( radius, 0, 0, 28 ), wear, wide ? round : 0, { fine: 0.02, along: 0.06 } ) ] ), foot, head, out );
	else if ( wood ) s.place( timber( s, 'post', wood, 6, Math.round( long * 100 ) / 100 ), [ 0, 1, 2 ].map( ( e ) => ( foot[ e ] + head[ e ] ) / 2 ) as Vec, Y, out, { older: jog( s, 0.1 ) } );
	if ( base ) fitted( s, 'base', base, foot, way, Y );
	if ( top ) fitted( s, 'cap', top, head, way, Y );

}
function barred( s: Structure, { from: a, to: b, high, wide, round: turned }: Bar, { member, look, timber: wood, wear, round = 0.006 }: BearerKit ): void {

	const d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], long = Math.hypot( ...d ), flat = Math.hypot( d[ 0 ], d[ 2 ] ), out: Vec = flat > 1e-6 ? [ - d[ 2 ] / flat, 0, d[ 0 ] / flat ] : [ 0, 0, 1 ];
	if ( member ) drawn( s, 'beam', member, a, b, out );
	else if ( look ) drawn( s, 'beam', made( look, `beam ${ high } ${ wide } ${ round } ${ turned }`, () => [ strip( look, turned ? tube( high / 2, 0, 0, 20 ) : oblong( - wide / 2, wide / 2, - high / 2, high / 2 ) as readonly Point[], wear, turned ? 0 : round, { fine: 0.02, along: 0.06 } ) ] ), a, b, out );
	else if ( wood ) { const up: Vec = flat > 1e-6 ? [ - d[ 0 ] * d[ 1 ], flat * flat, - d[ 2 ] * d[ 1 ] ] : [ 0, 0, 1 ], l = Math.hypot( ...up ); s.place( timber( s, 'beam', wood, 6, Math.round( long * 100 ) / 100 ), [ 0, 1, 2 ].map( ( e ) => ( a[ e ] + b[ e ] ) / 2 ) as Vec, d.map( ( v ) => v / long ) as Vec, up.map( ( v ) => v / l ) as Vec, { older: jog( s, 0.1 ) } ); }

}

/** The inside of a box behind a front. */
function roomed( s: Structure, front: Facade, { deep, sides: [ past, right ], under = 0.8, over = 0.3, wall, floor, open }: NonNullable<ReturnType<typeof clearedFor>> ): void {

	const { at, along, up, out } = planeOfFront( front ), w = front.across[ front.across.length - 1 ] + past + right, h = front.up[ front.up.length - 1 ] + under + over, back: Vec = [ - out[ 0 ], - out[ 1 ], - out[ 2 ] ], left: Vec = [ - along[ 0 ], - along[ 1 ], - along[ 2 ] ], down: Vec = [ - up[ 0 ], - up[ 1 ], - up[ 2 ] ], put = ( a: number, b: number, c: number ): Vec => [ 0, 1, 2 ].map( ( e ) => at[ e ] + along[ e ] * a + up[ e ] * b - out[ e ] * c ) as Vec, over2 = ( l: number, t: number ): Area => ( { corners: [ [ 0, 0 ], [ l, 0 ], [ l, t ], [ 0, t ] ], holes: [] } );
	skinned( s, { at: put( - past, - under, deep ), along, up, out, area: over2( w, h ) }, wall );
	if ( ! open ) skinned( s, { at: put( - past, - under, 0.12 ), along: back, up, out: along, area: over2( deep - 0.12, h ) }, wall );
	if ( ! open ) skinned( s, { at: put( w - past, - under, deep ), along: out, up, out: left, area: over2( deep - 0.12, h ) }, wall );
	skinned( s, { at: put( - past, - under, 0.12 ), along, up: back, out: up, area: over2( w, deep - 0.12 ) }, floor );
	skinned( s, { at: put( - past, h - under, deep ), along, up: out, out: down, area: over2( w, deep - 0.12 ) }, wall );

}

/** How much of the room behind a front is free: it ends at the first wall behind it and beside it, at the floors under and over it, and gives way where it would stand before or close behind the opening of another. `null` where nothing is left. */
function clearedFor( front: Facade, { walls, floors, fronts }: Skeleton, kit: RoomKit ): RoomKit & { sides: readonly [ number, number ] } | null {

	const { at, along, up, out } = planeOfFront( front ), w = front.across[ front.across.length - 1 ], h = front.up[ front.up.length - 1 ], free = 0.6, past = kit.past ?? 0.4, sides = [ past, past ], put = ( a: number, b: number, c: number ): Vec => [ 0, 1, 2 ].map( ( e ) => at[ e ] + along[ e ] * a + up[ e ] * b - out[ e ] * c ) as Vec;
	if ( Math.abs( out[ 1 ] ) > 0.5 ) return null;
	let { deep, under = 0.8, over = 0.3 } = kit;
	/** how far it is from a place to the near face of the next wall, a level way */
	const clear = ( [ x, y, z ]: Vec, [ dx, , dz ]: Vec, least: number ) => { let far = Infinity; for ( const { from: p, to: q, thick, head, holes = [] } of walls ) {

		const [ ux, uz ] = [ q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ], den = dx * uz - dz * ux, l = Math.hypot( ux, uz );
		if ( Math.abs( den ) < 0.2 * l || y < p[ 1 ] || y > p[ 1 ] + Math.max( ...head.map( ( v ) => v[ 1 ] ) ) ) continue;
		const t = ( ( p[ 0 ] - x ) * uz - ( p[ 2 ] - z ) * ux ) / den, v = ( ( p[ 0 ] - x ) * dz - ( p[ 2 ] - z ) * dx ) / den * l;
		if ( t < least || v < 0 || v > l || holes.some( ( o ) => Math.abs( v - o.at ) < o.wide / 2 && y - p[ 1 ] > o.foot && y - p[ 1 ] < o.head ) ) continue;
		far = Math.min( far, t - thick / 2 * l / Math.abs( den ) );

	} return far; };
	const back: Vec = [ - out[ 0 ], 0, - out[ 2 ] ], left: Vec = [ - along[ 0 ], 0, - along[ 2 ] ];
	for ( const a of [ 0.1, 0.5, 0.9 ] ) deep = Math.min( deep, clear( put( a * w, 0.6 * h, 0.1 ), back, 0.3 ) + 0.09 );
	const into = Math.min( 0.6, 0.5 * deep );
	sides[ 0 ] = Math.min( past, clear( put( w / 2, 0.6 * h, into ), left, 0.1 ) - w / 2 - 0.01 );
	sides[ 1 ] = Math.min( past, clear( put( w / 2, 0.6 * h, into ), along, 0.1 ) - w / 2 - 0.01 );
	const [ x, , z ] = put( w / 2, 0, into );
	for ( const { corners, top, thick } of floors ) if ( within( { corners, holes: [] }, x, z ) > 0 ) { if ( top <= at[ 1 ] + 0.05 ) under = Math.min( under, at[ 1 ] - top - 0.012 ); else if ( top - thick >= at[ 1 ] + 0.6 * h ) over = Math.min( over, top - thick - at[ 1 ] - h - 0.012 ); }
	for ( const o of fronts ) {

		if ( o === front ) continue;
		const q = planeOfFront( o ), ow = o.across[ o.across.length - 1 ], oh = o.up[ o.up.length - 1 ], box = [ [ 1e9, - 1e9 ], [ 1e9, - 1e9 ], [ 1e9, - 1e9 ] ];
		for ( const u of [ 0, ow ] ) for ( const v of [ 0, oh ] ) for ( const d of [ - 0.1, free ] ) { const p = [ 0, 1, 2 ].map( ( e ) => q.at[ e ] + q.along[ e ] * u + q.up[ e ] * v - q.out[ e ] * d - at[ e ] ); [ along, up, out ].forEach( ( axis, k ) => { const t = ( p[ 0 ] * axis[ 0 ] + p[ 1 ] * axis[ 1 ] + p[ 2 ] * axis[ 2 ] ) * ( k === 2 ? - 1 : 1 ); box[ k ][ 0 ] = Math.min( box[ k ][ 0 ], t ); box[ k ][ 1 ] = Math.max( box[ k ][ 1 ], t ); } ); }
		const [ [ a0, a1 ], [ b0, b1 ], [ c0, c1 ] ] = box;
		if ( b1 < - 0.05 || b0 > h + 0.05 || c1 < 0.01 || c0 > deep || a1 < - sides[ 0 ] || a0 > w + sides[ 1 ] ) continue;
		if ( a0 > w - 0.02 ) sides[ 1 ] = Math.min( sides[ 1 ], Math.max( 0, a0 - w - 0.01 ) ); else if ( a1 < 0.02 ) sides[ 0 ] = Math.min( sides[ 0 ], Math.max( 0, - a1 - 0.01 ) ); else if ( c0 > 0.35 ) deep = Math.min( deep, c0 - 0.01 );

	}
	return deep < 0.35 ? null : { ...kit, deep, under, over, sides: [ sides[ 0 ], sides[ 1 ] ] };

}

/** Puts up a building. What a list has nothing for is left out. */
export function built( build: Build, bearing: Bearing, seed: number, house: Skeleton, kit: CityKit ): void {

	// ( each sort of thing draws its own lots: with other windows every brick stays where it was )
	const own = ( k: number ) => build.structure( bearing, seed * 64 + k ), walls = own( 0 ), rest = own( 1 ), floors = own( 2 ), stairs = own( 3 ), rails = own( 4 ), fronts = own( 5 );
	const groups = new Map<WallKit, Wall[]>();
	for ( const w of house.walls ) { const k = named( kit.walls, w.of, w.as ); if ( k ) groups.set( k, [ ...groups.get( k ) ?? [], w ] ); }
	for ( const [ k, of ] of groups ) walled( walls, of, k );
	for ( const p of house.posts ) { const k = named( kit.posts, p.of ); if ( k ) posted( rest, p, k ); }
	for ( const b of house.bars ) { const k = named( kit.bars, b.of, b.as ); if ( k ) barred( rest, b, k ); }
	for ( const f of house.floors ) { const k = named( kit.floors, f.of, f.as ); if ( k ) floored( floors, f, k ); }
	for ( const r of house.roofs ) { const k = named( kit.roofs, r.of ); if ( k ) pitched( rest, r, k ); }
	for ( const f of house.flights ) { const k = named( kit.flights, f.of ); if ( k ) stepped( stairs, f, k ); }
	for ( const r of house.rails ) {

		const k = named( kit.rails, r.of, r.as );
		if ( ! k ) continue;
		if ( ! ( 'wall' in k ) ) { railed( rails, r, k ); continue; }
		// ( a rail one cannot see through is a low wall, its outer face on the line )
		walled( rails, r.line.slice( 1 ).flatMap( ( b, i ): Wall[] => { const a = r.line[ i ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), out: Vec = [ - ( b[ 2 ] - a[ 2 ] ) / l, 0, ( b[ 0 ] - a[ 0 ] ) / l ], off = ( p: Vec ): Vec => [ p[ 0 ] - out[ 0 ] * k.thick / 2, Math.min( a[ 1 ], b[ 1 ] ), p[ 2 ] - out[ 2 ] * k.thick / 2 ]; return l < 0.02 ? [] : [ { as: 'wall', from: off( a ), to: off( b ), thick: k.thick, out, head: [ [ 0, r.high + a[ 1 ] - Math.min( a[ 1 ], b[ 1 ] ) ], [ l, r.high + b[ 1 ] - Math.min( a[ 1 ], b[ 1 ] ) ] ] } ]; } ), k.wall );

	}
	for ( const f of house.fronts ) {

		const k = named( kit.fronts, f.of ), room = named( kit.rooms, f.of );
		if ( k ) fronted( fronts, f, k );
		const free = room && ( room.open ? { ...room, sides: [ room.past ?? 0, room.past ?? 0 ] as const } : clearedFor( f, house, room ) );
		if ( free ) roomed( rest, f, free );

	}

}
