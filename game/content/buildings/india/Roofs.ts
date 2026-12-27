// Roofs that sag, lie in layers and end in horns: rows of flat tiles in fields of colour, or tufts of black fibre, on
// the sides of any roof ( render/building/plan/Roof.ts ), with what runs along its edges and stands at their ends.
//
// A side is all it asks for. A roof of three layers is three roofs of which each one's foot lies on the next one's
// head; a saddle is one whose ends are lifted and lean out. Everything along an edge is one short piece again and
// again: a ridge, a gable's board with a flame on it.
import { type Bundle, type Carved, type Placed, type Point, type Structure, type MadeVec as Vec, growBundle } from '../../../../packages/render/making.ts';
import { type Roof, type Side, acrossOf, onSide, outOf, reachAt, risesOf, levelOn, tipOf } from '../../../../packages/render/building.ts';
import { Y, carved, from, jog } from '../Laying.ts';

type Look = Omit<Carved, 'form'>;
/** Pieces in rows, the foot of each row on the head of the one below. `line`: a tile's outline, its foot at x = 0, or none for one as broad as it is long. */
export interface Tiles { as: 'tiles'; /** the field's look, and then those of the borders round it, from the edge inward */ looks: readonly Look[]; /** how broad each border is, metres */ borders?: readonly number[]; line?: readonly Point[]; long: number; wide: number; thick: number; shows: number; variants?: number }
/** Tufts of fibre, the lowest rows over one another so that the eave is as thick as an arm is long. */
export interface Fibre { as: 'fibre'; of: Bundle; long: number; wide: number; thick: number; shows: number; variants?: number; butt?: number }
/** A piece along an edge: drawn `long`, x along it ( upward where it climbs ), y away from the roof. */
export interface Edging { of: Carved; long: number; off?: number }
export interface Swept {
	as: 'swept'; cover: Tiles | Fibre;
	/** boards under it, seen from below */ bed?: { look: Look; wide: number; thick: number };
	ridge?: Edging; hip?: Edging; verge?: Edging; eave?: Edging;
	/** what stands at each end of the ridge ( x: away from the roof along it ), and at the foot of each verge ( x: away from the wall ), metres larger than drawn */
	head?: { of: Carved; size?: number }; foot?: { of: Carved; size?: number };
	/** what stands on the top of a roof that ends in a point */ top?: { of: Carved; size?: number };
}

const less = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], unit = ( a: Vec ): Vec => { const l = Math.hypot( ...a ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; }, cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
/** How the side lies at a place: up it, along it, and away from it; `steep`: metres up its slope for one metre in. */
function lies( side: Side, a: number, d: number ): { up: Vec; along: Vec; out: Vec; steep: number } {

	const e = 0.02, up = less( onSide( side, a, d + e ), onSide( side, a, d - e ) ), along = unit( less( onSide( side, a + e, d ), onSide( side, a - e, d ) ) ), u = unit( up );
	return { up: u, along, out: unit( cross( along, u ) ), steep: Math.hypot( ...up ) / ( 2 * e ) };

}
/** The rows of a side from its eave: how far in each lies. */
function rowsOf( side: Side, shows: number ): number[] { const out: number[] = []; for ( let d = tipOf( side ); d < side.top - 0.15 * shows; ) { out.push( d ); d += shows / lies( side, 0, d ).steep; } return out; }

const TILE: readonly Point[] = [ [ 0, - 0.5 ], [ 1, - 0.5 ], [ 1, 0.5 ], [ 0, 0.5 ] ];
function covered( s: Structure, name: string, side: Side, cover: Tiles | Fibre, edges: { low: boolean; high: boolean } ): void {

	const { long, wide, thick, shows, variants = 5 } = cover, rows = rowsOf( side, shows ), lean = Math.asin( Math.min( 0.5, thick / shows ) ), c = Math.cos( lean ), k = Math.sin( lean ), whole = rows.length * shows;
	for ( const [ i, d ] of rows.entries() ) for ( const [ a0, a1 ] of acrossOf( side, d ) ) {

		const n = Math.max( 1, Math.round( ( a1 - a0 ) / wide ) ), w = ( a1 - a0 ) / n;
		for ( let j = 0; j < n + i % 2; j ++ ) {

			const a = Math.max( a0 + 0.02, Math.min( a1 - 0.02, a0 + ( j + ( i % 2 ? 0 : 0.5 ) ) * w ) ), { up, along, out } = lies( side, a, d ), p = onSide( side, a, d ), older = jog( s, 0.14 );
			if ( cover.as === 'tiles' ) {

				const { looks, borders = [], line = TILE } = cover, edge = Math.min( a - a0, a1 - a, edges.low ? i * shows : Infinity, edges.high ? whole - ( i + 1 ) * shows : Infinity ), sums = borders.map( ( _, b ) => borders.slice( 0, b + 1 ).reduce( ( x, y ) => x + y, 0 ) ), at = sums.findIndex( ( v ) => edge < v - 1e-3 ), which = at < 0 ? 0 : at + 1;
				// (its head on the rafters and its foot on the row below)
				const head: Vec = [ 0, 1, 2 ].map( ( e ) => c * up[ e ] - k * out[ e ] ) as Vec;
				s.place( carved( s, `${ name } ${ which }`, { ...looks[ which ], form: { kind: 'sawn', straight: true, line: line.map( ( [ x, y ] ): Point => [ x * long, y * wide * 0.985 ] ), thick } }, variants ), from( p, out, thick * ( long / shows + 0.6 ) ), head, [ - along[ 0 ], - along[ 1 ], - along[ 2 ] ], { older } );

			} else {

				const kind = s.kind( name, [ long ], variants, ( mesh, seed ) => growBundle( mesh, cover.of, seed ), cover.of ), layers = i ? 1 : cover.butt ?? 1, turn = jog( s, 0.04 );
				// (it hangs from its butts, which are under the rows over it)
				for ( let l = 0; l < layers; l ++ ) s.place( kind, from( from( p, up, long - 0.12 * long * l ), out, thick * ( 0.5 + 0.8 * l ) + ( i ? 0.6 * ( cover.butt ?? 1 ) * thick * Math.exp( - i / 3 ) : 0 ) ), [ 0, 1, 2 ].map( ( e ) => - up[ e ] + turn * along[ e ] + 0.12 * out[ e ] ) as Vec, out, { step: i, older } );

			}

		}

	}

}
/** Lays one piece after another along a line, `y` away from what it lies on. */
function edged( s: Structure, name: string, line: readonly Vec[], { of, long }: Edging, y: Vec ): void {

	const run = [ 0 ];
	for ( let i = 1; i < line.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( ...less( line[ i ], line[ i - 1 ] ) ) );
	const all = run[ run.length - 1 ], n = Math.round( all / long ), kind = n > 0 && carved( s, name, of, 2 );
	if ( ! kind ) return;
	const at = ( l: number ): Vec => { let i = 1; while ( i < run.length - 1 && run[ i ] < l ) i ++; const t = ( l - run[ i - 1 ] ) / Math.max( 1e-9, run[ i ] - run[ i - 1 ] ), p = line[ i - 1 ], q = line[ i ]; return [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t, p[ 2 ] + ( q[ 2 ] - p[ 2 ] ) * t ]; };
	for ( let i = 0; i < n; i ++ ) { const l = ( i + 0.5 ) * all / n, d = 0.3 * long; s.place( kind, at( l ), less( at( Math.min( all, l + d ) ), at( Math.max( 0, l - d ) ) ), y, { size: Math.round( all / n / long * 200 ) / 200, older: jog( s, 0.08 ) } ); }

}

/** Lays a roof. */
export function swept( s: Structure, { of = 'roof', sides, closing }: Roof, { cover, bed, ridge, hip, verge, eave, head, foot, top }: Swept ): void {

	const pointed = sides.length > 2 && sides.every( ( side ) => reachAt( side, 0, side.top ) + reachAt( side, 1, side.top ) < 0.6 ), off = cover.as === 'fibre' ? 1.6 * cover.thick : 2.2 * cover.thick;
	for ( const [ i, side ] of sides.entries() ) {

		// (a side that is met by its like at the ridge has no border there, and one that ends in a point none at all)
		covered( s, of, side, cover, { low: true, high: ! pointed } );
		if ( bed ) for ( const d of rowsOf( side, bed.wide ) ) for ( const [ a0, a1 ] of acrossOf( side, d ) ) { const n = Math.max( 1, Math.ceil( ( a1 - a0 ) / 2.4 ) ), l = ( a1 - a0 ) / n; for ( let j = 0; j < n; j ++ ) { const a = a0 + ( j + 0.5 ) * l, { along, out, up } = lies( side, a, d ); s.place( carved( s, `${ of } board`, { ...bed.look, form: { kind: 'box', size: [ Math.ceil( l / 0.1 ) * 0.1, bed.thick, bed.wide * 0.98 ] } }, 3 ), from( from( onSide( side, a, d ), up, bed.wide / 2 ), out, - bed.thick / 2 - 0.004 ), along, out, { older: jog( s, 0.1 ) } ); } }
		const { half } = side;
		if ( ridge && ! pointed && ( closing === 'skirt' || i < sides.length / 2 && reachAt( side, 0, side.top ) > 0.3 ) ) edged( s, `${ of } ridge`, levelOn( side, side.top, off + ( ridge.off ?? 0 ) ), ridge, Y );
		if ( eave ) edged( s, `${ of } eave`, levelOn( side, tipOf( side ), eave.off ?? 0 ), eave, Y );
		if ( hip ) for ( const line of risesOf( side, 1, 'hip', off + ( hip.off ?? 0 ) ) ) edged( s, `${ of } hip`, line, hip, Y );
		for ( const which of [ 0, 1 ] as const ) {

			const sign = which ? 1 : - 1, end = side.ends[ which ], free = 'over' in end || end.hip < 0;
			if ( ! free ) continue;
			const n = Math.max( 4, Math.ceil( ( side.top - tipOf( side ) ) / 0.15 ) ), line = Array.from( { length: n + 1 }, ( _, k ) => { const d = tipOf( side ) + ( side.top - tipOf( side ) ) * k / n; return onSide( side, sign * reachAt( side, which, d ), d, off + ( verge?.off ?? 0 ) ); } ), mid = lies( side, sign * 0.98 * half, ( side.top + tipOf( side ) ) / 2 );
			if ( verge ) edged( s, `${ of } verge`, line, verge, mid.out );
			if ( foot ) s.place( carved( s, `${ of } foot`, foot.of, 1 ), line[ 0 ], outOf( side ), Y, { size: foot.size ?? 1 } );
			if ( head && i < sides.length / 2 ) s.place( carved( s, `${ of } head`, head.of, 1 ), line[ n ], [ side.along[ 0 ] * sign, 0, side.along[ 2 ] * sign ], Y, { size: head.size ?? 1 } );

		}

	}
	if ( top && pointed ) { const { at, along, top: far } = sides[ 0 ], out = outOf( sides[ 0 ] ), p = onSide( sides[ 0 ], 0, far, off ); s.place( carved( s, `${ of } top`, top.of, 1 ), [ at[ 0 ] - out[ 0 ] * far, p[ 1 ], at[ 2 ] - out[ 2 ] * far ], along, Y, { size: top.size ?? 1 } ); }

}

// ---- what stands on them

const limb = ( line: readonly ( readonly [ number, number, number, number ] )[], soft = 0.01, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, soft } );
/** The neck of a bird that rises from a ridge's end, bent back like a bow and drawn out to a point: 1 high. */
export const neck = (): Placed[] => [ limb( [ [ - 0.12, - 0.02, 0, 0.075 ], [ 0.05, 0.03, 0, 0.075 ], [ 0.16, 0.16, 0, 0.066 ], [ 0.12, 0.34, 0, 0.05 ], [ 0.03, 0.52, 0, 0.036 ], [ 0.02, 0.72, 0, 0.024 ], [ 0.1, 1, 0, 0.008 ] ], 0.012, 0.7 ), limb( [ [ 0.15, 0.2, 0, 0.044 ], [ 0.28, 0.2, 0, 0.026 ], [ 0.36, 0.14, 0, 0.008 ] ], 0.014, 0.7 ), limb( [ [ 0.02, 0.5, 0, 0.03 ], [ - 0.07, 0.6, 0, 0.018 ], [ - 0.06, 0.7, 0, 0.006 ] ], 0.01, 0.7 ) ];
/** The tail of such a one, a snake's head that curls up from the foot of a gable's board: 0.55 high. */
export const curl = (): Placed[] => [ limb( [ [ - 0.2, 0.06, 0, 0.06 ], [ 0, 0.02, 0, 0.062 ], [ 0.16, 0.08, 0, 0.054 ], [ 0.23, 0.22, 0, 0.044 ], [ 0.2, 0.36, 0, 0.028 ], [ 0.25, 0.55, 0, 0.007 ] ], 0.012, 0.7 ), limb( [ [ 0.21, 0.16, 0, 0.034 ], [ 0.32, 0.14, 0, 0.022 ], [ 0.38, 0.2, 0, 0.007 ] ], 0.01, 0.7 ), limb( [ [ 0.12, 0.1, 0, 0.034 ], [ 0.09, 0.22, 0, 0.022 ], [ 0.11, 0.32, 0, 0.006 ] ], 0.01, 0.7 ) ];
/** A length of a gable's board with a tongue of flame on it that leans up the slope: `long`. */
export const tongue = ( long: number, high: number ): Placed[] => [ { form: { kind: 'box', size: [ long * 1.02, 0.36 * high, 0.09 ] }, at: [ 0, 0, 0 ] }, { form: { kind: 'run', long: long * 1.02, line: [ [ - 0.07, 0.12 * high ], [ 0.07, 0.12 * high ], [ 0.07, 0.2 * high ], [ 0, 0.26 * high ], [ - 0.07, 0.2 * high ] ] } }, limb( [ [ - 0.2 * long, 0.2 * high, 0, 0.2 * long ], [ 0, 0.5 * high, 0, 0.15 * long ], [ 0.22 * long, 0.75 * high, 0, 0.09 * long ], [ 0.26 * long, high, 0, 0.012 ] ], 0.01, 0.5 ) ];
/** The horn at a saddle's end: the ridge goes on upward and ends in a pin with knobs. 1 high for `reach` out. */
export const horn = ( reach = 0.3 ): Placed[] => [ limb( [ [ - 0.35 * reach, - 0.12, 0, 0.07 ], [ 0.15 * reach, 0.1, 0, 0.062 ], [ 0.6 * reach, 0.4, 0, 0.044 ], [ 0.92 * reach, 0.72, 0, 0.026 ], [ reach, 1, 0, 0.008 ] ], 0.01 ), ...[ [ 0.68, 0.5, 0.052 ], [ 0.86, 0.68, 0.042 ], [ 0.96, 0.84, 0.03 ] ].map( ( [ x, y, r ] ): Placed => ( { form: { kind: 'ball', size: [ 2 * r, 1.3 * r, 2 * r ] }, at: [ x * reach, y, 0 ], soft: 0.004 } ) ) ];
