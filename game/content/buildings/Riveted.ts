// Iron and steel in plates: the shells of tanks and boilers ( render/building/plan/Vessels.ts ), pipes as wide as a
// man, and beams built up of plates and angles, each joined by rows of rivets, by a weld or by bolts through a
// flange.
//
// A plate is a sheet bent to its place, its lower edge over the one below it, and one plate of each course is made
// and set round so many times. What shows at a distance is not the rivet but the row, so a structure seen from far
// off has fewer of them, further apart, and none are lost near by.
import { type Point, type Structure, type ThinSheet, type MadeVec as Vec, bentAt, growPipe, growSheet, touched, wayOf } from '../../../packages/render/making.ts';
import type { Bar, Skeleton } from '../../../packages/render/building.ts';
import { type Look, type Member, coarseOf, drawn, keyOf, oblong, rolled, strip, tube } from './Drawn.ts';
import { jog } from './Laying.ts';
import { type Wear, weathered } from './Wear.ts';

/** `head`: how wide a rivet's head is; `apart`: from one to the next, both metres; `rows`: beside one another in a joint. */
export interface Rivets { head: number; apart: number; rows?: 1 | 2 }
/** `thick`: of its plates; `lap`: how far one goes over the next, 0 where they are welded edge to edge; `flange`: of a pipe: how far it stands out, how thick each of the two is, how many bolts. */
export interface PlateKit { look: Look; wear?: Wear; thick: number; lap: number; rivets?: Rivets; flange?: { out: number; thick: number; bolts: number }; /** metres between two points of the mesh near by */ fine?: number }
/** What a bar is rolled or built as, whatever its size in the skeleton: `flat`, `angle`, `tee`, `beam` ( two flanges and a web ), `box` of four plates, `rod`. `leaf`: how thick its plates are, a share of its breadth. */
export interface IronKit { as: 'flat' | 'angle' | 'tee' | 'beam' | 'box' | 'rod'; look: Look; wear?: Wear; leaf?: number; rivets?: Rivets }

type Vessel = Skeleton[ 'vessels' ][ number ];
const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], unit = ( a: Vec ): Vec => { const l = Math.hypot( ...a ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; }, dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;
const plain = ( look: Look, more: Partial<ThinSheet> = {} ): ThinSheet => ( { face: {}, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.4, 0.39 ], share: 0 }, thick: 0, waves: [], fine: 0.03, ...look, ...more } );
type Mesh = Parameters<Parameters<Structure[ 'kind' ]>[ 3 ]>[ 0 ];

/** A round head on a face: a small sheet drawn up in its middle, of eight triangles from afar and of thirty-two near by. */
function growRivet( mesh: Mesh, look: ThinSheet, at: Vec, along: Vec, out: Vec, r: number, cells: number, own: number ): void {

	const side = cross( along, out );
	growSheet( mesh, { ...look, thick: 0, waves: [], fine: 2 * r / cells, along: 2 * r / cells }, [ 2 * r, 2 * r ], ( u, v ) => { const q = Math.max( Math.abs( u ), Math.abs( v ) ), l = Math.hypot( u, v ) || 1, k = q / l, h = 0.62 * Math.sqrt( Math.max( 0, r * r - q * q ) ), x = u * k, y = - v * k; return [ 0, 1, 2 ].map( ( e ) => at[ e ] + along[ e ] * x + side[ e ] * y + out[ e ] * ( h - 0.0004 ) ) as Vec; }, own );

}
/** How a structure seen so has its rivets: how many cells to a head, how far apart, how large. */
const rowOf = ( { head, apart, rows = 1 }: Rivets, coarse: number ) => ( { cells: coarse < 2.5 ? 4 : 2, apart: apart * Math.min( 2.2, Math.max( 1, coarse / 2.5 ) ), r: head / 2 * Math.min( 1.35, Math.max( 1, coarse / 4 ) ), rows: coarse > 4 ? 1 : rows } );

/** Puts up a shell of plates, course over course. */
export function plated( s: Structure, vessel: Extract<Vessel, { as: 'shell' }>, kit: PlateKit ): void {

	const { at, axis, line, course, plate, soft = 0.1 } = vessel, { look, wear, thick, lap, rivets, fine = 0.05 } = kit, coarse = coarseOf( s ), side = unit( Math.abs( axis[ 1 ] ) > 0.9 ? cross( [ 0, 0, 1 ], axis ) : cross( axis, [ 0, 1, 0 ] ) ), third = cross( side, axis );
	// ---- the line in pieces that go on without a corner, each cut into courses of one height
	const runs: Point[][] = [ [ line[ 0 ] ] ];
	for ( let i = 1; i < line.length; i ++ ) { runs[ runs.length - 1 ].push( line[ i ] ); if ( i + 1 < line.length ) { const [ a, b, c ] = [ line[ i - 1 ], line[ i ], line[ i + 1 ] ], t = Math.abs( Math.atan2( c[ 1 ] - b[ 1 ], c[ 0 ] - b[ 0 ] ) - Math.atan2( b[ 1 ] - a[ 1 ], b[ 0 ] - a[ 0 ] ) ); if ( Math.min( t, 2 * Math.PI - t ) > soft ) runs.push( [ b ] ); } }
	let odd = 0;
	for ( const run of runs ) {

		const far = [ 0 ];
		for ( let i = 1; i < run.length; i ++ ) far.push( far[ i - 1 ] + Math.hypot( run[ i ][ 0 ] - run[ i - 1 ][ 0 ], run[ i ][ 1 ] - run[ i - 1 ][ 1 ] ) );
		const long = far[ far.length - 1 ], n = Math.max( 1, Math.round( long / course ) ), on = ( t: number ): Point => { let i = 1; while ( i < far.length - 1 && far[ i ] < t ) i ++; const u = ( t - far[ i - 1 ] ) / ( far[ i ] - far[ i - 1 ] || 1 ); return [ run[ i - 1 ][ 0 ] + ( run[ i ][ 0 ] - run[ i - 1 ][ 0 ] ) * u, run[ i - 1 ][ 1 ] + ( run[ i ][ 1 ] - run[ i - 1 ][ 1 ] ) * u ]; };
		for ( let c = 0; c < n; c ++ ) {

			const t0 = long * c / n, t1 = long * ( c + 1 ) / n, [ x0 ] = on( ( t0 + t1 ) / 2 ), widest = Math.max( ...[ 0, 0.25, 0.5, 0.75, 1 ].map( ( k ) => on( t0 + ( t1 - t0 ) * k )[ 1 ] ) ), flat = Math.abs( on( t1 )[ 0 ] - on( t0 )[ 0 ] ) < 0.3 * Math.abs( on( t1 )[ 1 ] - on( t0 )[ 1 ] ), m = Math.max( widest < 0.6 ? 1 : flat ? 6 : 3, Math.round( 2 * Math.PI * widest / plate ) ), broad = 2 * Math.PI / m, high = t1 - t0, form = [ widest, high, x0 - on( t0 )[ 0 ], on( t0 )[ 1 ], on( t1 )[ 1 ], m, thick, lap ].map( tidy ), out = odd ++ % 2 ? 0.5 : 0;
			const made = s.kind( 'plate', [ ...form, keyOf( kit ), coarse ], 3, ( mesh, own ) => {

				// ( the plate stands in its own middle: `y` along the axis, `z` out of it )
				const over = lap ? 1 : 0, w = broad + over * lap / widest, h = high + over * lap, sheet = plain( look, { thick, fine: Math.min( fine * coarse, h / 2 ), along: Math.min( fine * coarse, 0.13 * widest ) } ), first = mesh.surface( look.surface ).count;
				const place = ( a: number, t: number, more: number ): Vec => { const [ x, r ] = on( Math.max( 0, Math.min( long, ( t0 + t1 ) / 2 + t ) ) ), p = r + more; return [ p * Math.sin( a ), x - x0, p * Math.cos( a ) ]; };
				// ( one edge lies on the plate beside it, the lower edge on the course below )
				const lift = ( a: number, t: number ) => ! over ? 0 : thick * ( 0.6 + ( a / broad ) + 0.5 - ( t / high ) );
				growSheet( mesh, sheet, [ w * widest, h ], ( u, v ) => place( u / widest, v, lift( u / widest, v ) ), own );
				if ( rivets ) { const { cells, apart, r, rows } = rowOf( rivets, coarse ), put = ( a: number, t: number, k: number ) => { const p = place( a, t, lift( a, t ) + thick / 2 ), q = place( a + 0.001, t, lift( a, t ) + thick / 2 ), e = place( a, t + 0.002, lift( a, t ) + thick / 2 ), along = unit( [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ] ), up = unit( [ e[ 0 ] - p[ 0 ], e[ 1 ] - p[ 1 ], e[ 2 ] - p[ 2 ] ] ); growRivet( mesh, sheet, p, along, cross( along, up ), r, cells, own + k ); }; const nu = Math.max( 1, Math.round( broad * widest / apart ) ), nv = Math.max( 1, Math.round( high / apart ) ), edge = lap ? lap / 2 : 1.6 * r; for ( let q = 0; q < rows; q ++ ) { for ( let k = 0; k < nu; k ++ ) put( ( ( k + 0.5 + 0.5 * q ) / nu - 0.5 ) * broad, - high / 2 + edge * 0.1 + q * 2.6 * r, k ); for ( let k = 0; k < nv; k ++ ) put( broad / 2 + ( 0.1 * edge - q * 2.6 * r ) / widest, ( ( k + 0.5 ) / nv - 0.5 ) * high, 500 + k ); } }
				if ( wear ) touched( mesh, look.surface, ( p ) => weathered( p, wear, own % 97, Math.max( 0, p.ny ) ), first );

			} );
			for ( let k = 0; k < m; k ++ ) { const a = ( k + out ) * broad, z = [ 0, 1, 2 ].map( ( e ) => side[ e ] * Math.sin( a ) + third[ e ] * Math.cos( a ) ) as Vec, x = cross( axis, z ); s.place( made, [ 0, 1, 2 ].map( ( e ) => at[ e ] + axis[ e ] * x0 ) as Vec, x, axis, { older: jog( s, 0.12 ) } ); }

		}

	}

}

/** Lays a main: straight lengths with a flange between two, and its bends. */
export function piped( s: Structure, { line, radius, bend, every }: Extract<Vessel, { as: 'main' }>, kit: PlateKit ): void {

	const { look, wear, flange, rivets, fine = 0.04 } = kit, coarse = coarseOf( s ), sheet = plain( look, { fine: Math.min( fine * coarse, 0.45 * radius ), along: 0.12 * coarse } ), n = line.length, dirs = line.slice( 1 ).map( ( q, i ) => unit( [ q[ 0 ] - line[ i ][ 0 ], q[ 1 ] - line[ i ][ 1 ], q[ 2 ] - line[ i ][ 2 ] ] ) ), cut = line.map( ( _, i ) => i && i < n - 1 ? bend * Math.tan( Math.acos( Math.max( - 1, Math.min( 1, dot( dirs[ i - 1 ], dirs[ i ] ) ) ) ) / 2 ) : 0 ), step = ( p: Vec, d: Vec, t: number ): Vec => [ p[ 0 ] + d[ 0 ] * t, p[ 1 ] + d[ 1 ] * t, p[ 2 ] + d[ 2 ] * t ];
	const worn = ( mesh: Mesh, first: number, own: number, up: boolean ) => { if ( wear ) touched( mesh, look.surface, ( p ) => weathered( p, wear, own % 97, up ? 0 : Math.max( 0, p.ny ) ), first ); };
	const collar = ( at: Vec, d: Vec ) => {

		if ( ! flange ) return;
		const { out, thick, bolts } = flange, up = unit( cross( d, Math.abs( d[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ] ) );
		s.place( s.kind( 'flange', [ radius, out, thick, bolts, keyOf( look ), coarse ], 2, ( mesh, own ) => {

			const first = mesh.surface( look.surface ).count, ring: Point[] = [ [ - thick, radius - 0.01 ], [ - thick, radius + out ], [ - 0.004, radius + out ], [ - 0.004, radius + out - 0.012 ], [ 0.004, radius + out - 0.012 ], [ 0.004, radius + out ], [ thick, radius + out ], [ thick, radius - 0.01 ] ], round = Math.max( 14, Math.round( 34 / Math.sqrt( coarse ) ) );
			for ( let k = 1; k < ring.length; k ++ ) { const [ a, b ] = [ ring[ k - 1 ], ring[ k ] ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); growSheet( mesh, { ...sheet, fine: l, along: 2 * Math.PI * ( radius + out ) / round }, [ 2 * Math.PI * ( radius + out ), l ], ( u, v ) => { const t = v / l + 0.5, x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, r = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, g = - u / ( radius + out ); return [ x, r * Math.cos( g ), r * Math.sin( g ) ]; }, own + k ); }
			for ( let k = 0; k < bolts; k ++ ) for ( const e of [ - 1, 1 ] ) { const g = ( k + 0.5 ) / bolts * 2 * Math.PI, r = radius + 0.55 * out; growRivet( mesh, sheet, [ e * thick, r * Math.cos( g ), r * Math.sin( g ) ], [ 0, - Math.sin( g ), Math.cos( g ) ], [ e, 0, 0 ], Math.min( 0.02, 0.28 * out ), coarse < 2.5 ? 4 : 2, own + 50 + k ); }
			worn( mesh, first, own, Math.abs( d[ 1 ] ) > 0.8 );

		} ), at, d, up, { older: jog( s, 0.1 ) } );

	};
	const length = ( from: Vec, d: Vec, long: number, own: number ) => { const up = unit( cross( d, Math.abs( d[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ] ) ), l = tidy( long ); void own; s.place( s.kind( 'pipe', [ radius, l, keyOf( kit ), coarse, Math.abs( d[ 1 ] ) > 0.8 ? 1 : 0 ], 2, ( mesh, k ) => { const first = mesh.surface( look.surface ).count; growPipe( mesh, sheet, wayOf( [ [ - l / 2, 0, 0 ], [ l / 2, 0, 0 ] ], [ 0, 1, 0.01 ] ), radius, k ); if ( rivets && ! flange ) { const { cells, apart, r } = rowOf( rivets, coarse ), m = Math.max( 8, Math.round( 2 * Math.PI * radius / apart ) ); for ( let q = 0; q < m; q ++ ) { const g = q / m * 2 * Math.PI, o: Vec = [ 0, Math.cos( g ), Math.sin( g ) ]; growRivet( mesh, sheet, [ l / 2 - 2 * r, o[ 1 ] * radius, o[ 2 ] * radius ], [ 1, 0, 0 ], o, r, cells, k + q ); } } worn( mesh, first, k, Math.abs( d[ 1 ] ) > 0.8 ); } ), step( from, d, long / 2 ), d, up, { older: jog( s, 0.08 ) } ); };
	for ( let i = 1; i < n; i ++ ) {

		const d = dirs[ i - 1 ], a = step( line[ i - 1 ], d, cut[ i - 1 ] ), long = Math.hypot( ...[ 0, 1, 2 ].map( ( e ) => line[ i ][ e ] - line[ i - 1 ][ e ] ) ) - cut[ i - 1 ] - cut[ i ], m = Math.max( 1, Math.ceil( long / every - 0.2 ) );
		if ( long > 0.02 ) for ( let k = 0; k < m; k ++ ) { length( step( a, d, long * k / m ), d, long / m, k ); collar( step( a, d, long * k / m ), d ); }
		collar( step( a, d, Math.max( 0, long ) ), d );
		if ( i < n - 1 && cut[ i ] ) { const mid = line[ i ], local = [ step( mid, d, - cut[ i ] ), mid, step( mid, dirs[ i ], cut[ i ] ) ].map( ( p ): Vec => [ tidy( p[ 0 ] - mid[ 0 ] ), tidy( p[ 1 ] - mid[ 1 ] ), tidy( p[ 2 ] - mid[ 2 ] ) ] ); s.place( s.kind( 'pipe bend', [ radius, bend, ...local.flat(), keyOf( kit ), coarse ], 1, ( mesh, k ) => { const first = mesh.surface( look.surface ).count; growPipe( mesh, { ...sheet, along: Math.min( 0.12 * coarse, 0.22 * bend ) }, wayOf( bentAt( local, bend, 10 ) ), radius, k ); worn( mesh, first, k, false ); } ), mid, [ 1, 0, 0 ], [ 0, 1, 0 ] ); }

	}

}
export const vesselled = ( s: Structure, v: Vessel, kit: PlateKit ): void => v.as === 'shell' ? plated( s, v, kit ) : piped( s, v, kit );

const SECTIONS = new WeakMap<object, Map<string, Member>>();
/** Lays a bar as iron: its height along the way it is told, or upward. */
export function ironed( s: Structure, name: string, { from: a, to: b, high, wide, off, round }: Bar, kit: IronKit ): void {

	const { as, look, wear, leaf = 0.09, rivets } = kit, h = tidy( high ), w = tidy( wide ), key = `${ as } ${ h } ${ w } ${ round }`, d = unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] ), coarse = coarseOf( s ), up: Vec = off ?? ( Math.abs( d[ 1 ] ) > 0.98 ? [ 0, 0, 1 ] : [ 0, 1, 0 ] ), k = dot( up, d ), rise = unit( [ up[ 0 ] - k * d[ 0 ], up[ 1 ] - k * d[ 1 ], up[ 2 ] - k * d[ 2 ] ] );
	let own = SECTIONS.get( kit );
	if ( ! own ) SECTIONS.set( kit, own = new Map() );
	let member = own.get( key );
	if ( ! member ) {

		const t = Math.max( 0.006, leaf * w ), turned = ( line: readonly Point[] ): Point[] => line.map( ( [ p, q ] ) => [ q, p ] ), fine = Math.max( 0.014, 0.1 * h ), more = { fine, along: 0.16 }, one = ( line: readonly Point[], r = 0.002 ) => strip( look, line, wear, r, more );
		own.set( key, member = round || as === 'rod' ? [ one( tube( h / 2, 0, 0, 10 ), 0 ) ] : as === 'flat' ? [ one( oblong( - h / 2, h / 2, - w / 2, w / 2 ) ) ] : as === 'beam' ? [ one( turned( rolled( h, w, t, t ) ) ) ] : as === 'box' ? [ one( oblong( - h / 2, h / 2, - w / 2 + t, w / 2 - t ) ), ...[ - 1, 1 ].map( ( e ) => one( oblong( ...[ e * ( h / 2 - 1.2 * t ), e * h / 2 ].sort( ( p, q ) => p - q ) as [ number, number ], - w / 2, w / 2 ) ) ) ]
			: as === 'tee' ? [ one( [ [ - h / 2, - t / 2 ], [ h / 2 - t, - t / 2 ], [ h / 2 - t, - w / 2 ], [ h / 2, - w / 2 ], [ h / 2, w / 2 ], [ h / 2 - t, w / 2 ], [ h / 2 - t, t / 2 ], [ - h / 2, t / 2 ] ] ) ] : [ one( [ [ - h / 2, - w / 2 ], [ h / 2, - w / 2 ], [ h / 2, - w / 2 + t ], [ - h / 2 + t, - w / 2 + t ], [ - h / 2 + t, w / 2 ], [ - h / 2, w / 2 ] ] ) ] );

	}
	drawn( s, name, member, a, b, rise, { variants: 3 } );
	// ---- rows of rivets along the outer faces of what is built up
	const long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] );
	if ( ! rivets || round || as === 'rod' || long < 3 * rivets.apart || w < 3 * rivets.head ) return;
	const { cells, apart, r } = rowOf( rivets, coarse ), n = Math.max( 2, Math.round( long / apart ) ), l = tidy( long ), sheet = plain( look );
	for ( const e of as === 'box' || as === 'beam' ? [ - 1, 1 ] : [ 1 ] ) {

		const out: Vec = [ e * rise[ 0 ], e * rise[ 1 ], e * rise[ 2 ] ], mid = [ 0, 1, 2 ].map( ( i ) => ( a[ i ] + b[ i ] ) / 2 + out[ i ] * h / 2 ) as Vec;
		s.place( s.kind( 'rivets', [ l, n, w, r, keyOf( look ), coarse ], 1, ( mesh, k ) => { const first = mesh.surface( look.surface ).count; for ( let i = 0; i < n; i ++ ) for ( const f of [ - 1, 1 ] ) growRivet( mesh, sheet, [ ( ( i + 0.5 ) / n - 0.5 ) * l, 0, f * 0.3 * w ], [ 1, 0, 0 ], [ 0, 1, 0 ], r, cells, k + i ); if ( wear ) touched( mesh, look.surface, ( p ) => weathered( p, wear, k % 97, 0 ), first ); } ), mid, d, out );

	}

}
