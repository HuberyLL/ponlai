// A building of the desert: a skeleton and a list of what it is made of, as in medieval Europe
// ( ../europe/Building.ts ), with what only this age has: faces covered with tile or patterned brick, honeycombs,
// domes in rows of glazed brick or lead, walls coated with mud by hand, lattices before the windows.
//
// What a list names one of these for is laid here; everything else in the skeleton, doors, columns, beams, roofs
// of tile, is laid the way Europe's is.
import { type Bearing, type StructureBuild as Build, type Carved, type Inlay, type InlayTint, type Point, type Structure, type ThinSheet, type MadeVec as Vec, growInlay, growSheet } from '../../../../packages/render/making.ts';
import { type Decay, type Floor, type Hole, type Honeycomb, type Panel, type Skeleton, type Spot, type Wall, alongRun, archArea, facesOfWalls, longOf, outlineOf, straightened, within } from '../../../../packages/render/building.ts';
import { X, Y, carved, from, jog, seenBy } from '../Laying.ts';
import { type Spread, skinned } from '../Skins.ts';
import type { FloorKit } from '../Floors.ts';
import { type By, type EuropeKit, housed } from '../europe/Building.ts';
import { type DomeSkin, type Frame, type Lay, combed, domeLaid, fieldLaid, isFar, keyed, roundLaid, vaultLaid } from './Fields.ts';
import { type Blind, type Filling, fillingIn } from './Fillings.ts';
import { type MudKit, mudded, outlineIn } from './Mud.ts';

/** The stones of an arch, as broad as `each`, with a joint; `turn`: which colour the next one has, by turns. */
export interface Ring { surface: string; tints: readonly InlayTint[]; turn: readonly number[]; each: number; joint: number; proud?: number; bed: Inlay[ 'bed' ] }
/** A wall whose faces are covered: with repeats of an inlay, or with one coat; `lining`: what is seen of its thickness in an opening, the same two; `faces`: which of its sides are seen, both where it stands free. */
export interface Faced { as: 'faced'; of: Inlay | Spread; ring?: Ring; lining: ThinSheet | Inlay; faces?: 'front' | 'back' | 'both' }
/** A row of pieces along the head of a wall, each alike: steps, leaves. `wide`, `high`, as it is drawn; `gap`: between two, a share of its breadth. */
export interface Crest { as: 'crest'; piece: Carved; wide: number; high: number; gap: number; sill?: Lay }
/** A floor covered from above ( with one coat, or with pieces ), from below, round its rim. */
export interface Paving { as: 'paving'; over?: Lay | Spread; under?: Lay; rim?: Lay }
export interface VaultLay { as: 'lined'; of: Inlay; seen?: 'inside' | 'outside' | 'both' }
export interface DesertKit extends Omit<EuropeKit, 'walls' | 'openings' | 'floors' | 'vaults'> {
	walls: By<NonNullable<EuropeKit[ 'walls' ][ string ]> | Faced | MudKit | Crest>;
	openings?: By<NonNullable<NonNullable<EuropeKit[ 'openings' ]>[ string ]> | Filling>;
	floors?: By<FloorKit | Paving>;
	vaults?: By<NonNullable<NonNullable<EuropeKit[ 'vaults' ]>[ string ]> | DomeSkin | VaultLay>;
	combs?: By<Honeycomb>;
	/** a band's name with ` level` after it is what lies across; the same on its side if not said */
	panels?: By<Lay>;
}
const named = <T>( of: By<T> | undefined, ...names: ReadonlyArray<string | undefined> ): T | null => { if ( ! of ) return null; for ( const n of names ) if ( n !== undefined && of[ n ] !== undefined ) return of[ n ]; return of.other ?? null; };
const isOwn = ( k: object | null, ...as: string[] ) => k !== null && 'as' in k && as.includes( k.as as string );
const up = ( a: Vec, k: number ): Vec => [ a[ 0 ], a[ 1 ] + k, a[ 2 ] ], /** What is kept by the place where it stands: looked for among all within three centimetres, since the same place worked out in two ways is not the same number. */
	placed = <T>( all: ReadonlyArray<readonly [ Vec, T ]>, p: Vec ): T | undefined => all.find( ( [ q ] ) => Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ) < 0.03 )?.[ 1 ];
const isInlay = ( v: object ): v is Inlay => 'pieces' in v;

const RINGS = new Map<string, Inlay>();
/** The ring of an arch as an inlay, its springing at 0: the same number of stones inside and outside, one in the middle. */
function ringIn( { surface, tints, turn, each, joint, bed }: Ring, { arch = 'arc', wide, rise = wide / 2, ring = 0.24 }: Hole ): Inlay {

	const key = keyed( [ surface, tints, turn, each, joint, arch, wide, rise, ring ] ).toString();
	let one = RINGS.get( key );
	if ( one ) return one;
	const lines = [ 0, ring ].map( ( out ) => { const right = outlineOf( { as: arch, wide, rise }, out, 0.02 ), line: Point[] = [ ...right.map( ( [ x, y ] ): Point => [ - x, y ] ), ...right.slice( 0, - 1 ).reverse() ], run = [ 0 ]; for ( let i = 1; i < line.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( line[ i ][ 0 ] - line[ i - 1 ][ 0 ], line[ i ][ 1 ] - line[ i - 1 ][ 1 ] ) ); return ( t: number ): Point => { const s = t * run[ run.length - 1 ]; let i = 1; while ( i < run.length - 1 && run[ i ] < s ) i ++; const k = ( s - run[ i - 1 ] ) / Math.max( 1e-9, run[ i ] - run[ i - 1 ] ); return [ line[ i - 1 ][ 0 ] + ( line[ i ][ 0 ] - line[ i - 1 ][ 0 ] ) * k, line[ i - 1 ][ 1 ] + ( line[ i ][ 1 ] - line[ i - 1 ][ 1 ] ) * k ]; }; } );
	let long = 0;
	for ( let k = 1; k <= 40; k ++ ) { const a = lines[ 0 ]( ( k - 1 ) / 40 ), b = lines[ 0 ]( k / 40 ); long += Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); }
	const n = 2 * Math.round( ( long / each - 1 ) / 2 ) + 1;
	one = { surface, tints, bed: { ...bed, deep: 0.004 }, joint, edge: [ 0.004, 0.0015 ], leans: 0.004, differ: 0.14, size: [ 0.01, 0.01 ], pieces: Array.from( { length: n }, ( _, k ) => { const [ a, b ] = [ k / n, ( k + 1 ) / n ], m = ( a + b ) / 2, mid = Math.abs( k - ( n - 1 ) / 2 ); return { line: [ lines[ 0 ]( a ), lines[ 1 ]( a ), lines[ 1 ]( m ), lines[ 1 ]( b ), lines[ 0 ]( b ), lines[ 0 ]( m ) ], tint: turn[ mid % turn.length ] }; } ) };
	RINGS.set( key, one );
	return one;

}

/** What is seen of a wall's thickness in an opening: a sheet round its outline, from the face to so deep. */
function lined( s: Structure, look: ThinSheet | Inlay, hole: Hole, frame: Frame, deep: number ): void {

	const ring = outlineIn( hole, 0, 0.001 ), m = ring.length, run = [ 0 ];
	for ( let i = 0; i < m; i ++ ) { const [ a, b ] = ring[ i ], [ p, q ] = ring[ ( i + 1 ) % m ]; run.push( run[ i ] + Math.hypot( p - a, q - b ) ); }
	const all = run[ m ], on = ( t: number ): Spot => { let i = 0; while ( i < m - 1 && run[ i + 1 ] < t ) i ++; const k = Math.max( 0, Math.min( 1, ( t - run[ i ] ) / Math.max( 1e-9, run[ i + 1 ] - run[ i ] ) ) ), a = ring[ i ], b = ring[ ( i + 1 ) % m ]; return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * k, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * k ]; }, fine = Math.min( 0.2, deep / 2 );
	// (an arch that begins at the wall's foot has no sill: it stands on the ground, on columns, in the air)
	const bare = hole.arch && hole.rise && hole.foot < 0.02 ? run[ 1 ] : 0, long = all - bare, form = [ deep, keyed( { ...hole, at: 0, ring: 0 } ) ];
	if ( isInlay( look ) ) {

		// (repeats side by side round it, each piece bent with the outline; what they stand out they stand into the opening)
		const [ W, H ] = look.size, nu = Math.max( 1, Math.round( long / W ) ), k = long / nu / W, nv = Math.ceil( deep / H / k ), flat = isFar( s ), laid = ( u: number, v: number, o: number ): Vec => { const t = Math.max( bare, Math.min( all, bare + u ) ), [ x, y ] = on( t ), a = on( Math.max( bare, t - 0.03 ) ), b = on( Math.min( all, t + 0.03 ) ), l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1; return [ x - ( b[ 1 ] - a[ 1 ] ) / l * o, y + ( b[ 0 ] - a[ 0 ] ) / l * o, - v ]; };
		s.place( s.kind( 'tiled reveal', [ flat ? 1 : 0, ...form ], 1, ( mesh, seed ) => { for ( let i = 0; i < nu; i ++ ) for ( let j = 0; j < nv; j ++ ) growInlay( mesh, look, seed + i * nv + j, { flat, fine: 0.12, laid: ( u, v, o ) => laid( ( i + 0.5 ) * W * k + u * k, ( j + 0.5 ) * H * k + v * k, o ), within: ( _, v ) => Math.min( deep / k - ( j + 0.5 ) * H - v, ( j + 0.5 ) * H + v ) } ); }, look ), from( frame.at, frame.along, hole.at ), frame.along, Y );
		return;

	}
	s.place( s.kind( 'reveal', form, 1, ( mesh, seed ) => growSheet( mesh, { ...look, unshut: true, along: Math.min( 0.12, long / 24 ), fine, waves: [] }, [ long, deep ], ( u, v ) => { const [ x, y ] = on( bare + long / 2 - u ); return [ x, y, - ( v + deep / 2 ) ]; }, seed ), look ), from( frame.at, frame.along, hole.at ), frame.along, Y );

}

/** Covers walls that stand on one another or beside one another in the same way. */
function facedIn( s: Structure, name: string, { of, ring, lining, faces }: Faced, given: readonly Wall[], blind: ( at: Vec ) => number | undefined ): void {

	// (the arches of an arcade spring where its wall begins: a hole as high as nothing is none, so it is given a finger's breadth)
	const walls = given.map( ( w ): Wall => ( { ...w, holes: w.holes?.map( ( h ) => h.arch && h.rise && h.head - h.foot < 0.02 ? { ...h, head: h.foot + 0.02 } : h ) } ) ), rounds = walls.filter( ( w ) => w.about && Math.abs( w.about.turn ) > 6.28 ), others = walls.filter( ( w ) => ! rounds.includes( w ) ).flatMap( ( w ) => w.about ? straightened( w, 0.4, 1 ).map( ( q ): Wall => ( { ...w, ...q, about: undefined } ) ) : [ w ] );
	/** the arches over the openings of a face, their stones and what is seen inside them; gives what is left out of the face */
	const opened = ( hole: Hole, at: number, frame: Frame, deep: number, under: Vec, back = false ): Spot[] => {

		const mine = { ...hole, at }, stones = ring && hole.arch && hole.rise && ! hole.round ? hole.ring ?? 0.24 : 0;
		if ( ! back ) lined( s, lining, mine, frame, Math.min( deep, blind( under ) ?? deep ) );
		if ( stones && ring ) { const one = ringIn( ring, hole ); s.place( s.kind( 'arch ring', [ isFar( s ) ? 1 : 0, keyed( [ hole.wide, hole.rise, hole.arch, stones ] ) ], 1, ( mesh, seed ) => growInlay( mesh, one, seed, { flat: isFar( s ) } ), one ), from( from( frame.at, frame.along, at, frame.up, hole.head ), frame.out, ring.proud ?? 0.004 ), frame.along, frame.up ); }
		if ( hole.round ) return Array.from( { length: 24 }, ( _, k ): Spot => { const a = 2 * Math.PI * k / 24; return [ at + hole.wide / 2 * Math.cos( a ), hole.head + hole.wide / 2 * Math.sin( a ) ]; } );
		return hole.arch && hole.rise ? stones ? [ [ at - hole.wide / 2, hole.foot ], [ at + hole.wide / 2, hole.foot ], [ at + hole.wide / 2, hole.head ], ...outlineOf( { as: hole.arch, wide: hole.wide, rise: hole.rise }, stones, 0.1 ).map( ( [ x, y ] ): Spot => [ at + x, hole.head + y ] ), ...outlineOf( { as: hole.arch, wide: hole.wide, rise: hole.rise }, stones, 0.1 ).slice( 0, - 1 ).reverse().map( ( [ x, y ] ): Spot => [ at - x, hole.head + y ] ), [ at - hole.wide / 2, hole.head ] ] : archArea( { arch: hole.arch, wide: hole.wide, foot: hole.foot, spring: hole.head, rise: hole.rise }, at ) : [ [ at - hole.wide / 2, hole.foot ], [ at + hole.wide / 2, hole.foot ], [ at + hole.wide / 2, hole.head ], [ at - hole.wide / 2, hole.head ] ];

	};
	for ( const w of rounds ) {

		// (unrolled, 0 at its front)
		const [ x, z ] = w.about!.at, R = Math.abs( longOf( w ) / w.about!.turn ) + w.thick / 2, high = w.head[ 0 ][ 1 ], y = w.from[ 1 ], holes = ( w.holes ?? [] ).map( ( h ) => { const p = alongRun( w, h.at ).at, a = Math.atan2( p[ 0 ] - x, p[ 2 ] - z ), out: Vec = [ Math.sin( a ), 0, Math.cos( a ) ]; return opened( h, 0, { at: [ x + R * out[ 0 ], y, z + R * out[ 2 ] ], along: [ out[ 2 ], 0, - out[ 0 ] ], up: Y, out }, w.thick, up( p, h.foot ) ).map( ( [ u, v ] ): Spot => [ u + a * R, v ] ); } ), area = { corners: [ [ - Math.PI * R, 0 ], [ Math.PI * R, 0 ], [ Math.PI * R, high ], [ - Math.PI * R, high ] ] as Spot[], holes };
		if ( isInlay( of ) ) { roundLaid( s, name, { of }, [ x, z ], R, y, area, - ( y % of.size[ 1 ] ) ); if ( w.as === 'free' ) roundLaid( s, `${ name } back`, { of }, [ x, z ], R - w.thick, y, area, 0 ); continue; }
		const n = seenBy( s, { ...of.look, fine: of.cell } );
		s.place( s.kind( `${ name } round`, [ R, high, keyed( holes ) ], 2, ( mesh, seed ) => growSheet( mesh, { ...n, unshut: true }, [ 2 * Math.PI * R, high ], ( u, v ) => [ R * Math.sin( u / R ), high / 2 - v, R * Math.cos( u / R ) ], seed, holes.length ? ( u, v ) => - within( area, u, high / 2 - v ) : undefined ), of.look ), [ x, y, z ], X, Y );

	}
	if ( ! others.length ) return;
	const all = others.flatMap( ( w ) => ( w.holes ?? [] ).map( ( h ) => [ up( alongRun( w, h.at ).at, h.foot ), { h, t: w.thick } ] as const ) );
	for ( const free of [ false, true ] ) for ( const face of facesOfWalls( others.filter( ( w ) => ( w.as !== 'wall' || faces === 'both' ) === free ) ) ) {

		if ( [ 'jamb', 'head', 'sill' ].includes( face.as ) || ( ! free && ( face.as === 'top' || face.as === ( faces === 'back' ? 'front' : 'back' ) ) ) ) continue;
		const frame: Frame = face, main = face.as === ( faces === 'back' ? 'back' : 'front' ), holes = face.holes.map( ( [ a0, a1, b0, b1 ] ) => { const mid = ( a0 + a1 ) / 2, base = from( from( face.at, face.along, mid, Y, b0 ), face.out, 0 ); for ( const [ p, { h, t } ] of all ) if ( Math.abs( a1 - a0 - h.wide ) < 0.05 ) { const here = from( base, face.out, - t / 2 ); if ( placed( [ [ p, true ] ], here ) ) return opened( { ...h, foot: b0, head: b0 + h.head - h.foot }, mid, frame, t, here, ! main ); } return [ [ a0, b0 ], [ a1, b0 ], [ a1, b1 ], [ a0, b1 ] ] as Spot[]; } ), area = { corners: face.area.corners, holes };
		if ( isInlay( of ) ) fieldLaid( s, name, { of }, frame, area, [ 0, - ( ( face.at[ 1 ] % of.size[ 1 ] ) + of.size[ 1 ] ) % of.size[ 1 ] ] );
		else skinned( s, { ...face, area }, of );

	}

}

/** A row of pieces along the heads of walls. */
function crested( s: Structure, name: string, { piece, wide, high, gap, sill }: Crest, walls: readonly Wall[] ): void {

	for ( const w of walls ) {

		const tall = Math.max( ...w.head.map( ( h ) => h[ 1 ] ) ), size = tall / high, long = longOf( w ), n = Math.max( 1, Math.round( long / ( wide * size * ( 1 + gap ) ) ) );
		for ( let k = 0; k < n; k ++ ) { const { at, along } = alongRun( w, ( k + 0.5 ) * long / n ), out: Vec = [ along[ 2 ], 0, - along[ 0 ] ], front = w.out && w.out[ 0 ] * out[ 0 ] + w.out[ 2 ] * out[ 2 ] < 0; s.place( carved( s, name, piece, 3 ), at, front ? along : [ - along[ 0 ], 0, - along[ 2 ] ], Y, { size, older: jog( s, 0.08 ) } ); }
		if ( sill && ! w.about ) for ( const face of facesOfWalls( [ { ...w, head: [ [ 0, 0.16 * tall ], [ long, 0.16 * tall ] ], holes: [] } ] ) ) fieldLaid( s, `${ name } sill`, sill, face, face.area );

	}

}

/** Covers a floor from above, from below, round its rim. */
function pavedIn( s: Structure, name: string, { over, under, rim }: Paving, { corners, holes, top, thick }: Floor ): void {

	if ( over ) { const frame: Frame = { at: [ 0, top, 0 ], along: X, up: [ 0, 0, - 1 ], out: Y }, area = { corners: corners.map( ( [ x, z ] ): Spot => [ x, - z ] ), holes: holes.map( ( h ) => h.map( ( [ x, z ] ): Spot => [ x, - z ] ) ) }; if ( 'as' in over ) skinned( s, { ...frame, area }, over ); else fieldLaid( s, name, over, frame, area ); }
	if ( under ) fieldLaid( s, `${ name } under`, under, { at: [ 0, top - thick, 0 ], along: X, up: [ 0, 0, 1 ], out: [ 0, - 1, 0 ] }, { corners, holes } );
	if ( rim ) { const turn = Math.sign( corners.reduce( ( t, [ x, z ], i ) => { const [ u, w ] = corners[ ( i + 1 ) % corners.length ]; return t + x * w - u * z; }, 0 ) ); corners.forEach( ( [ x, z ], i ) => { const [ u, w ] = corners[ ( i + 1 ) % corners.length ], l = Math.hypot( u - x, w - z ), d: Vec = [ ( u - x ) / l, 0, ( w - z ) / l ], out: Vec = [ turn * d[ 2 ], 0, - turn * d[ 0 ] ], along: Vec = [ out[ 2 ], 0, - out[ 0 ] ], same = along[ 0 ] * d[ 0 ] + along[ 2 ] * d[ 2 ] > 0; fieldLaid( s, `${ name } rim`, rim, { at: [ same ? x : u, top - thick, same ? z : w ], along, up: Y, out }, { corners: [ [ 0, 0 ], [ l, 0 ], [ l, thick ], [ 0, thick ] ], holes: [] } ); } ); }

}

function panelled( s: Structure, { of, at, along, out, area, round }: Panel, all: By<Lay> ): void {

	const base = of.replace( / level$/, '' ), level = base !== of && all[ of ] === undefined, kit = named( all, of, base );
	if ( ! kit ) return;
	const lay = { ...kit, proud: kit.proud ?? 0.012, turned: level ? ! kit.turned : kit.turned };
	if ( round ) { const ys = area.corners.map( ( c ) => c[ 1 ] ); roundLaid( s, base, lay, [ at[ 0 ] - out[ 0 ] * round, at[ 2 ] - out[ 2 ] * round ], round, at[ 1 ], area, Math.min( ...ys ) ); return; }
	fieldLaid( s, base, lay, { at, along, up: Y, out }, area );

}

/** Lays a building; `seed` and `decay` as in Europe: what time does is done to what is laid as Europe lays it, not to coats and coverings. */
export function erected( build: Build, bearing: Bearing, seed: number, house: Skeleton, kit: DesertKit, decay?: Decay ): void {

	let k = 0;
	const next = () => build.structure( bearing, ( seed + 4096 ) * 64 + k ++ ), { walls, openings, floors, vaults, combs, panels } = kit, wallOf = ( w: Wall ) => named( walls, w.of, w.as ), openingOf = ( o: Skeleton[ 'openings' ][ number ] ) => named( openings, o.of && `${ o.of } ${ o.as }`, o.as ), floorOf = ( f: Floor ) => named( floors, f.of, f.as ), vaultKit = ( v: Skeleton[ 'vaults' ][ number ] ) => named( vaults, v.of, v.as );
	// (openings that do not go through, by the place where they stand: how deep they are)
	const niches = house.openings.filter( ( o ) => o.as === 'niche' || isOwn( openingOf( o ), 'blind' ) || ( openingOf( o ) as { back?: object } | null )?.back ).map( ( o ) => { const one = openingOf( o ); return [ from( o.at, o.out, - o.thick / 2 ), isOwn( one, 'blind' ) ? ( one as Blind ).set + 0.03 : 0.45 ] as const; } ), deepAt = ( p: Vec ) => placed( niches, p ), blind = ( p: Vec ) => deepAt( p ) !== undefined;
	const groups = new Map<object, Wall[]>();
	for ( const w of house.walls ) { const one = wallOf( w ); if ( isOwn( one, 'faced', 'mud', 'crest' ) ) { const has = groups.get( one! ); if ( has ) has.push( w ); else groups.set( one!, [ w ] ); } }
	for ( const [ one, all ] of groups ) {

		const s = next(), name = all[ 0 ].of ?? 'wall', own = one as Faced | MudKit | Crest;
		if ( own.as === 'mud' ) mudded( s, name, own, all, ( w, h ) => blind( up( alongRun( w, h.at ).at, h.foot ) ) );
		else if ( own.as === 'crest' ) crested( s, name, own, all );
		else facedIn( s, name, own, all, deepAt );

	}
	const fills = house.openings.filter( ( o ) => isOwn( openingOf( o ), 'rope', 'screen', 'latticed', 'oriel', 'blind' ) ), muds = new Set( house.walls.filter( ( w ) => isOwn( wallOf( w ), 'mud' ) ).map( ( w ) => w.of ) );
	if ( fills.length ) { const s = next(); for ( const o of fills ) fillingIn( s, o, openingOf( o ) as Filling ); }
	const paved = house.floors.filter( ( f ) => isOwn( floorOf( f ), 'paving' ) );
	if ( paved.length ) { const s = next(); for ( const f of paved ) pavedIn( s, f.of ?? 'floor', floorOf( f ) as Paving, f ); }
	const domes = house.vaults.filter( ( v ) => isOwn( vaultKit( v ), 'domed', 'shell', 'lined' ) );
	if ( domes.length ) { const s = next(); for ( const v of domes ) { const one = vaultKit( v ) as DomeSkin | VaultLay, seen = one.seen ?? v.seen ?? ( one.as === 'lined' ? 'inside' : 'outside' ), name = v.of ?? 'vault'; if ( one.as === 'lined' ) { vaultLaid( s, name, one, v ); continue; } for ( const side of [ 'inside', 'outside' ] ) if ( seen === side || seen === 'both' ) domeLaid( s, side === 'inside' ? `${ name } inside` : name, one, v, side === 'inside' ); } }
	if ( house.combs.length ) { const s = next(); for ( const c of house.combs ) { const one = named( combs, c.of ); if ( one ) combed( s, c.of ?? 'comb', one, c ); } }
	if ( panels && house.panels.length ) { const s = next(); for ( const p of house.panels ) panelled( s, p, panels ); }
	housed( build, bearing, seed, { ...house, walls: house.walls.filter( ( w ) => ! isOwn( wallOf( w ), 'faced', 'mud', 'crest' ) ), openings: house.openings.filter( ( o ) => ! fills.includes( o ) && ! ( o.as === 'niche' && muds.has( o.of ) ) ), floors: house.floors.filter( ( f ) => ! paved.includes( f ) ), vaults: house.vaults.filter( ( v ) => ! domes.includes( v ) ), combs: [], panels: [] }, kit as unknown as EuropeKit, decay );

}
