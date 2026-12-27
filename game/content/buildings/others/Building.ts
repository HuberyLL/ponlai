// A building of one of the five small kinds: a skeleton and a list of what it is made of, laid as the desert's are
// ( ../desert/Building.ts ), with what only these have: cloths hung between poles, walls of crossing rods, domes and
// keel-shaped roofs under shingles or straw, coats raised in ribs, nets of ropes.
//
// What a list names one of these for is laid here; everything else in the skeleton is laid the way the desert's and
// medieval Europe's is.
import { type Bearing, type MasonryBlock as Block, type StructureBuild as Build, type LaidRope, type Structure, type ThinSheet, type MadeVec as Vec, growSheet, layRope, limp } from '../../../../packages/render/making.ts';
import { type Cord, type Decay, type Held, type Hung, type Roof, type Skeleton, type Wall, alongRun, reachAt, levelsOn, longOf, offCloth, onCloth, rowOn, tautOf, tipOf } from '../../../../packages/render/building.ts';
import { mulberry32, noise3 } from '../../../../packages/render/data.ts';
import { X, Y, block, from, jog, seenBy } from '../Laying.ts';
import { type DesertKit, erected } from '../desert/Building.ts';
import { isFar, keyed } from '../desert/Fields.ts';
import { type HouseKit, housed } from '../china/Building.ts';
import type { By } from '../europe/Building.ts';
import { strawTop } from '../europe/Coverings.ts';
import { type Braced, type Lace, type Sash, type Swinging, braced, laced, windowed } from './Windows.ts';
import { type Net, type Rows, type Shaped, piped, rowsLaid, shapedLaid } from './Rows.ts';

/** What a cloth is of. `looks`: by turns, strip after strip. `strip`: how broad the loom made it, whether its strips run along the cloth or across it, how far one lies on the next; one piece if not said. `scallop`: its free side is cut in rounds. `creased`: how high the creases stand where it is pulled at one place, metres. */
export interface ClothKit { looks: readonly ThinSheet[]; strip?: { wide: number; along: boolean; lap: number }; scallop?: { wide: number; deep: number }; creased?: number }
/** A rope: its look from afar, and what it is laid of where one stands before it. */
export interface CordKit { look: ThinSheet; laid?: LaidRope }
/** A wall of two layers of rods that cross and fold up. `apart`: from one rod to the next along the wall; `leans`: how far a rod goes along it from its foot to its head. */
export interface Folding { as: 'folding'; look: ThinSheet; thick: number; apart: number; leans: number; tie?: number }
/** Slabs set aslant in rows, each row the other way: `lean` radians. */
export interface Slanted { as: 'slanted'; block: Block; rows: number; lean: number }
export interface OthersKit extends Omit<DesertKit, 'walls' | 'vaults' | 'openings' | 'bars'> {
	walls: By<NonNullable<DesertKit[ 'walls' ][ string ]> | Folding | Slanted>;
	vaults?: By<NonNullable<NonNullable<DesertKit[ 'vaults' ]>[ string ]> | Rows | Shaped>;
	cloths?: By<ClothKit>;
	cords?: By<CordKit>;
	/** ropes over a roof, by the roof's name */
	/** ( a window of panes, two leaves that swing, the doors of a barn: Windows.ts ) */
	openings?: By<NonNullable<NonNullable<DesertKit[ 'openings' ]>[ string ]> | Sash | Swinging | Braced>;
	bars?: By<NonNullable<NonNullable<DesertKit[ 'bars' ]>[ string ]> | Lace>;
	/** a house of posts and ties is laid as the houses of the far east are, of what this says */
	framed?: HouseKit;
	nets?: By<Net>;
}
const named = <T>( of: By<T> | undefined, ...names: ReadonlyArray<string | undefined> ): T | null => { if ( ! of ) return null; for ( const n of names ) if ( n !== undefined && of[ n ] !== undefined ) return of[ n ]; return of.other ?? null; };
const isOwn = ( k: object | null, ...as: string[] ) => k !== null && 'as' in k && as.includes( k.as as string );

/** The places where a cloth is pulled at one point, on it, in metres. */
const pointsOf = ( held: readonly Held[], [ long, wide ]: Hung[ 'size' ] ) => held.filter( ( h ) => ! h.to || Math.hypot( ( h.to.on[ 0 ] - h.on[ 0 ] ) * long, ( h.to.on[ 1 ] - h.on[ 1 ] ) * wide ) < 0.6 ).map( ( h ) => ( { x: h.on[ 0 ] * long, y: h.on[ 1 ] * wide } ) );

/** Lays a cloth as it hangs. */
export function clothLaid( s: Structure, name: string, { looks, strip, scallop, creased = 0.012 }: ClothKit, n: Hung ): void {

	const net = tautOf( n ), { size: [ long, wide ], folds } = n, pulls = pointsOf( n.held, n.size ), own = s.rng() * 90, across = strip && ! strip.along, whole = across ? long : wide, count = strip ? Math.max( 1, Math.round( whole / strip.wide ) ) : 1, each = whole / count, lap = strip && count > 1 ? strip.lap : 0;
	/** how far it stands off the net there: its folds, and the creases that run away from where it is pulled */
	const off = ( x: number, y: number ) => {

		let h = 0;
		if ( folds ) { const t = y / wide, a = x / folds.apart + 0.35 * noise3( x / folds.apart * 0.6, own, 3.1 ), w = Math.sin( 2 * Math.PI * a ); h += folds.deep * Math.min( 1, 0.25 + 1.1 * t ) * ( w + 0.3 * noise3( x / folds.apart * 2.3, y * 0.8, own ) ); }
		for ( const p of pulls ) { const d = Math.hypot( x - p.x, y - p.y ); if ( d < 2.2 ) h += creased * Math.exp( - d / 0.55 ) * Math.min( 1, d / 0.12 ) * Math.sin( 9 * Math.atan2( y - p.y, x - p.x ) + 2.5 * noise3( d * 1.7, own, p.x ) ); }
		return h;

	};
	for ( let i = 0; i < count; i ++ ) {

		const look = looks[ i % looks.length ], k = seenBy( s, look ), a = i * each, b = ( i + 1 ) * each + ( i < count - 1 ? lap : 0 ), [ x0, x1, y0, y1 ] = across ? [ a, b, 0, wide ] : [ 0, long, a, b ], l = x1 - x0, w = y1 - y0;
		// (cells as small as its folds and creases ask for, however far away it is seen from)
		const fine = Math.min( k.fine, w / 4, folds ? folds.apart / 7 : 1 ), hole = scallop ? ( _u: number, v: number ) => { const y = v + w / 2 + y0, t = Math.abs( Math.sin( Math.PI * ( _u + l / 2 + x0 ) / scallop.wide ) ); return y - ( wide - scallop.deep * ( 1 - Math.sqrt( t ) ) ); } : undefined;
		s.place( s.kind( name, [ keyed( [ n.held, n.size, n.rim ?? 0, n.bands ?? 0, n.sags ?? 0, n.blown ?? 0, folds ?? 0 ] ), i ], 1, ( mesh, seed ) => growSheet( mesh, { ...k, fine, along: Math.min( k.along ?? k.fine, l / 4, folds ? folds.apart / 7 : 1 ), unshut: true }, [ l, w ], ( u, v ) => {

			const x = u + l / 2 + x0, y = v + w / 2 + y0, t = [ x / long, y / wide ] as const, p = onCloth( net, ...t ), under = across ? x > ( i + 1 ) * each : y > ( i + 1 ) * each, h = off( x, y ) + ( under ? - 0.004 : 0 );
			return Math.abs( h ) < 1e-5 ? p : from( p, offCloth( net, ...t ), h );

		}, seed, hole ), look ), [ 0, 0, 0 ], X, Y );

	}

}

/** A rope from one place to another, its middle hanging. */
export function corded( s: Structure, name: string, { look, laid }: CordKit, { from: a, by, to: b, thick, slack = 0 }: Cord ): void {

	const line = by ? [ a, ...by, b ] : Array.from( { length: 9 }, ( _, k ): Vec => { const t = k / 8; return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t - 4 * slack * t * ( 1 - t ), a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ]; } );
	if ( ! laid || isFar( s ) ) { piped( s, name, look, [ line ], thick / 2 ); return; }
	const rope = { ...laid, thick, fine: laid.fine * ( s.bearing.coarse ?? 1 ) };
	s.place( s.kind( name, [ keyed( [ line, thick ] ) ], 1, ( mesh, seed ) => layRope( mesh, rope, limp( line, 6 ), seed ), { ...look, unshut: true } ), [ 0, 0, 0 ], X, Y );

}

/** A folding wall: rods aslant both ways, one layer before the other, left out where the wall is open. */
export function folded( s: Structure, name: string, { look, thick, apart, leans, tie }: Folding, w: Wall ): void {

	const long = longOf( w ), high = Math.max( ...w.head.map( ( h ) => h[ 1 ] ) ), ring = w.about && Math.abs( w.about.turn ) > 6.28, holes = w.holes ?? [], open = ( a: number, y: number ) => holes.some( ( h ) => Math.abs( a - h.at ) < h.wide / 2 && y > h.foot && y < h.head ), lines: Vec[][] = [], rng = mulberry32( Math.round( long * 1000 ) ), n = Math.round( long / apart );
	const on = ( a: number, y: number, e: number ): Vec => { const { at, along } = alongRun( w, ring ? ( ( a % long ) + long ) % long : a ); return [ at[ 0 ] + along[ 2 ] * e * thick * 0.5, at[ 1 ] + y, at[ 2 ] - along[ 0 ] * e * thick * 0.5 ]; };
	for ( const e of [ - 1, 1 ] ) for ( let i = ring ? 0 : - Math.ceil( leans / apart ); i < n + ( ring ? 0 : Math.ceil( leans / apart ) ); i ++ ) {

		let line: Vec[] = [];
		const a0 = ( i + 0.5 ) * apart * long / n / apart + 0.01 * ( rng() - 0.5 ), m = 14, end = () => { if ( line.length > 2 ) lines.push( line ); line = []; };
		for ( let k = 0; k <= m; k ++ ) { const t = k / m, a = a0 + e * leans * ( t - 0.5 ), y = high * ( 0.01 + 1.02 * t ), p = ( ( a % long ) + long ) % long; if ( ( ! ring && ( a < 0 || a > long ) ) || open( ring ? p : a, y ) ) end(); else line.push( on( a, y, e ) ); }
		end();

	}
	piped( s, name, look, lines, thick / 2 );
	// (a band of hair rope round its head, over the ends of the roof's poles)
	if ( tie ) piped( s, `${ name } band`, look, [ Array.from( { length: 65 }, ( _, k ) => on( ring ? k / 64 * long * 0.9999 : k / 64 * long, high * 0.93, 1.6 ) ) ], tie / 2 );

}

/** Rows of slabs set aslant along a wall, on both its faces. */
function slanted( s: Structure, name: string, { block: one, rows, lean }: Slanted, w: Wall ): void {

	const long = longOf( w ), high = Math.max( ...w.head.map( ( h ) => h[ 1 ] ) ), row = high / rows, l = Math.min( one.size[ 0 ], row / Math.sin( lean ) - one.size[ 1 ] * Math.cos( lean ) / Math.sin( lean ) ), n = Math.round( long / ( one.size[ 1 ] * 1.1 / Math.sin( lean ) ) ), kind = { ...one, size: [ l, one.size[ 1 ], one.size[ 2 ] ] as Vec };
	for ( let j = 0; j < rows; j ++ ) for ( let i = 0; i < n; i ++ ) for ( const side of [ - 1, 1 ] ) {

		const { at, along: d } = alongRun( w, ( i + 0.5 ) * long / n ), o: Vec = [ - d[ 2 ] * side, 0, d[ 0 ] * side ], e = ( j % 2 ? - 1 : 1 ) * side, a: Vec = [ d[ 0 ] * side, 0, d[ 2 ] * side ], c = Math.cos( lean ), t = Math.sin( lean ) * e;
		s.place( block( s, name, kind, 12 ), from( from( at, Y, ( j + 0.5 ) * row ), o, w.thick / 2 - one.size[ 2 ] / 2 + jog( s, 0.008 ) ), [ a[ 0 ] * c, t, a[ 2 ] * c ], [ - a[ 0 ] * t, c, - a[ 2 ] * t ], { older: jog( s, 0.2 ) } );

	}

}

/** Ropes over a roof, up its slopes and along them. */
export function roofNetted( s: Structure, name: string, { look, thick, apart, off, top = off, aslant, upon }: Net, { sides, rafter }: Roof ): void {

	sides.forEach( ( side, i ) => {

		const lines: Vec[][] = [], tip = tipOf( side ), o = ( d: number ) => off + ( top - off ) * ( d - tip ) / ( side.top - tip ) + 0.4 * thick, half = side.half - ( side.round ? 0 : tip ), straw = upon && strawTop( side, upon, rafter ), over = ( a: number ) => straw ? ( d: number ) => straw( a, d ) + off + 0.4 * thick : o, m = 40;
		if ( side.round ) return;
		if ( aslant ) { const deep = side.top - tip; for ( const e of [ - 1, 1 ] ) for ( let a = - half - deep; a < half + deep; a += apart * 1.35 ) { const line: Vec[] = []; for ( let k = 0; k <= m; k ++ ) { const d = tip + deep * k / m, x = a + e * deep * k / m, room = reachAt( side, x < 0 ? 0 : 1, d ) - 0.05, row = Math.abs( x ) < room ? rowOn( side, x, over( x ), d - 1e-3, 0.1, d ) : []; if ( row.length ) line.push( row[ row.length - 1 ] ); } if ( line.length > 2 ) lines.push( line ); } }
		else { for ( let a = - half + 0.4 * apart; a < half; a += apart ) { const line = rowOn( side, a, over( a ), tip, 0.2 ); if ( line.length > 2 ) lines.push( line ); } for ( let d = tip + 0.35 * apart; d < side.top - 0.1; d += apart ) lines.push( ...levelsOn( side, d, over( 0 ), 0.3 ).filter( ( l ) => l.length > 2 ) ); }
		piped( s, `${ name } ${ i }`, look, lines, thick / 2 );

	} );

}

/** Lays a building; `seed` and `decay` as in Europe. */
export function stood( build: Build, bearing: Bearing, seed: number, house: Skeleton, kit: OthersKit, decay?: Decay ): void {

	let k = 0;
	const next = () => build.structure( bearing, ( seed + 8192 ) * 64 + k ++ ), { walls, vaults, cloths, cords, nets, openings, bars } = kit, wallOf = ( w: Wall ) => named( walls, w.of, w.as ), vaultKit = ( v: Skeleton[ 'vaults' ][ number ] ) => named( vaults, v.of, v.as );
	const folding = house.walls.filter( ( w ) => isOwn( wallOf( w ), 'folding', 'slanted' ) ), own = house.vaults.filter( ( v ) => isOwn( vaultKit( v ), 'rows', 'shaped' ) );
	if ( folding.length ) { const s = next(); for ( const w of folding ) { const one = wallOf( w ) as Folding | Slanted; if ( one.as === 'folding' ) folded( s, w.of ?? 'folding wall', one, w ); else slanted( s, w.of ?? 'slab', one, w ); } }
	if ( own.length ) { const s = next(); for ( const v of own ) { const one = vaultKit( v ) as Rows | Shaped, name = v.of ?? v.as; if ( one.as === 'rows' ) rowsLaid( s, name, one, v ); else shapedLaid( s, name, one, v ); } }
	if ( house.cloths.length ) { const s = next(); for ( const c of house.cloths ) { const one = named( cloths, c.of ); if ( one ) clothLaid( s, c.of ?? 'cloth', one, c ); for ( const r of c.ropes ?? [] ) { const cord = named( cords, r.of ); if ( cord ) corded( s, r.of ?? 'rope', cord, r ); } } }
	if ( nets ) { const s = next(); for ( const r of house.roofs ) { const one = named( nets, r.of ); if ( one ) roofNetted( s, `${ r.of ?? 'roof' } net`, one, r ); } }
	const mine = house.openings.filter( ( o ) => isOwn( openings ? named( openings, o.as ) : null, 'sash', 'swinging', 'braced' ) );
	if ( mine.length ) { const s = next(); for ( const o of mine ) { const one = named( openings, o.as ) as Sash | Swinging | Braced; if ( one.as === 'braced' ) braced( s, o, one ); else windowed( s, o, one ); } }
	const lace = house.bars.filter( ( b ) => isOwn( bars ? named( bars, b.of, b.as ) : null, 'lace' ) );
	if ( lace.length ) { const s = next(); for ( const b of lace ) laced( s, b.of ?? 'lace', [ b ], named( bars!, b.of, b.as ) as Lace ); }
	const rest = { ...house, bars: house.bars.filter( ( b ) => ! lace.includes( b ) ), openings: house.openings.filter( ( o ) => ! mine.includes( o ) ), walls: house.walls.filter( ( w ) => ! folding.includes( w ) ), vaults: house.vaults.filter( ( v ) => ! own.includes( v ) ), cloths: [] };
	if ( kit.framed ) housed( build, bearing, seed, rest, kit.framed );
	else erected( build, bearing, seed, rest, kit as unknown as DesertKit, decay );

}
