// What has strings over a sounding body: a zither that lies on the knees, a lute that is held upright.
//
// The body lies along x with its face up. It is told by how broad and how deep it is along its length, and whatever is
// on it by shares of that length: where its strings begin and end, the bars under them, the studs that show where to
// touch them, the pegs that draw them. A long flat body with none but studs is a zither, a round one with a neck and
// bars a lute.
import { type Colour, type HeldItem as Item, type MadeVec as Vec, type Placed, type Point } from '../../../../packages/render/making.ts';
import { silkCord } from '../Looks.ts';
import { type Hung, type Look, type Ornament, type Pieces, type Stuff, filling, inked, made, trailing, twice } from './Kit.ts';

export interface Strung {
	long: number;
	/** the body: at shares of its length, half its breadth, how high its face stands and how deep its back lies, metres */
	body: ReadonlyArray<readonly [ share: number, half: number, up: number, down: number ]>;
	of: Look;
	/** how thick the wood of it is left where it is hollowed */
	wall: number;
	/** how square across it is; `flat`: its face is a board of its own let in, so thick */
	square?: number;
	face?: { of: Look; thick: number };
	strings: { count: number; dye: Colour; thick: number; /** where they begin and end */ between: Point; /** how far the outer two lie apart there */ apart: Point; };
	/** bars across, under the strings: where, how broad across and how high */
	bars?: { of: Look; at: readonly number[]; high: number; wide: number };
	/** the two the strings go over */
	bridges: { of: Look; high: readonly [ number, number ]; thick: number };
	studs?: { of: Stuff; at: readonly number[]; r: number; /** how far to the side, a share of half the breadth */ aside: number };
	pegs?: { of: Look; at: readonly number[]; long: number; r: number };
	/** openings in its back or its face: where, how long and how broad */
	holes?: ReadonlyArray<{ at: number; long: number; wide: number; behind?: boolean; aside?: number }>;
	/** its head is bent back by so much, from there on */
	head?: { of: Look; at: number; long: number; back: number };
	feet?: { of: Stuff; at: number; r: number; high: number; apart: number };
	/** ornament on its face, so far along it and so large */
	drawn?: ReadonlyArray<{ at: number; size: Point; of: readonly Ornament[]; stuff: Stuff }>;
	hung?: Hung & { count: number };
}

export function strungOf( { long, body, of, wall, square = 2.6, face, strings, bars, bridges, studs, pegs, holes = [], head, feet, drawn = [], hung }: Strung ): Item {

	const at = ( t: number, k: 1 | 2 | 3 ) => { const i = Math.max( 1, body.findIndex( ( p ) => p[ 0 ] >= t ) < 0 ? body.length - 1 : body.findIndex( ( p ) => p[ 0 ] >= t ) ), a = body[ i - 1 ], b = body[ i ], u = Math.max( 0, Math.min( 1, ( t - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] || 1 ) ) ); return a[ k ] + ( b[ k ] - a[ k ] ) * u; };
	// ( how high its face is there and so far to the side )
	const top = ( t: number, z = 0 ) => at( t, 2 ) * Math.max( 0, 1 - Math.abs( z / at( t, 1 ) ) ** square ) ** ( 1 / square ), broad = Math.max( ...body.map( ( b ) => b[ 1 ] ) ), deep = Math.max( ...body.map( ( b ) => b[ 2 ] + b[ 3 ] ) ), room: Vec = [ 1.05 * long, 1.1 * deep, 2.1 * broad ], pieces: Pieces = {};
	const shell = ( by: number, raised = 0 ): Placed => ( { form: { kind: 'lofted', side: [ 0, 0, 1 ], square, ends: [ 'cut', 'cut' ], line: body.map( ( [ t, half, up, down ] ) => [ t * long, raised, 0, half - by, up, down ] ) } } ), opening = ( { at: t, long: l, wide, aside = 0 }: typeof holes[ number ] ): Placed => ( { form: { kind: 'box', size: [ l, 4 * deep, wide ] }, at: [ t * long, 0, aside * at( t, 1 ) ], soft: 0.0012 } );
	const back: Placed[] = [ shell( 0 ), { form: { kind: 'lofted', side: [ 0, 0, 1 ], square, ends: [ 'cut', 'cut' ], line: [ 0.03, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 0.955 ].filter( ( t ) => at( t, 1 ) > 2.5 * wall && at( t, 3 ) > 1.6 * wall ).map( ( t ) => [ t * long, 0, 0, at( t, 1 ) - wall, Math.max( 0.001, at( t, 2 ) - wall ), at( t, 3 ) - wall ] ) }, less: true } ];
	if ( holes.length ) back.push( ...holes.map( ( h ): Placed => ( { ...opening( h ), form: { kind: 'box', size: [ h.long, deep, h.wide ] }, at: [ h.at * long, ( h.behind ? - 1 : 1 ) * 0.62 * deep, ( h.aside ?? 0 ) * at( h.at, 1 ) ], less: true } ) ) );
	pieces.body = made( of, { kind: 'joined', of: back }, { room, net: 0.0011, edge: 1.6 } );
	if ( face ) pieces.face = made( face.of, { kind: 'joined', of: [ shell( 0.0022, 0.0008 ), { form: { kind: 'box', size: [ 2 * long, 2 * deep, 4 * broad ] }, at: [ long / 2, Math.min( ...body.map( ( b ) => b[ 2 ] ) ) - face.thick - deep, 0 ], less: true }, ...holes.filter( ( h ) => ! h.behind ).map( ( h ): Placed => ( { ...opening( h ), less: true } ) ) ] }, { room, net: 0.001 } );
	const [ from, to ] = strings.between, rows = Array.from( { length: strings.count }, ( _, k ) => k / ( strings.count - 1 ) - 0.5 );
	bridges.high.forEach( ( high, k ) => { const t = strings.between[ k ], w = strings.apart[ k ] / 2 + 0.012; pieces[ `bridge${ k }` ] = made( bridges.of, { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'lofted', side: [ 1, 0, 0 ], square: 4, ends: [ 'cut', 'cut' ], line: [ - 1, - 0.5, 0, 0.5, 1 ].map( ( u ) => [ t * long, top( t, u * w ), - u * w, bridges.thick / 2, high, 0.004 ] ) } } ] }, { room: [ 0.1, 0.05, 0.3 ], net: 0.0007 } ); } );
	// ( a string is straight from bridge to bridge: a place close behind each keeps it from swinging out )
	const taut = ( a: Vec, b: Vec, c: Vec, d: Vec ): Vec[] => { const on = ( p: Vec, q: Vec, t: number ) => [ 0, 1, 2 ].map( ( e ) => p[ e ] + ( q[ e ] - p[ e ] ) * t ) as Vec; return [ a, on( a, b, 0.6 ), b, ...[ 0.015, 0.05, 0.15, 0.3, 0.5, 0.7, 0.85, 0.95, 0.985 ].map( ( t ) => on( b, c, t ) ), c, on( c, d, 0.4 ), d ]; };
	rows.forEach( ( u, k ) => {

		const z = ( t: number ) => u * ( strings.apart[ 0 ] + ( strings.apart[ 1 ] - strings.apart[ 0 ] ) * ( t - from ) / ( to - from ) ), over = ( e: 0 | 1 ): Vec => { const t = strings.between[ e ]; return [ t * long, top( t, z( t ) ) + bridges.high[ e ] + 0.45 * strings.thick, z( t ) ]; }, dive = ( e: 0 | 1 ): Vec => { const t = strings.between[ e ] + ( e ? 1 : - 1 ) * 0.016 / long; if ( t < 0 ) return [ - 0.0012, - 0.4 * at( 0, 3 ), z( 0 ) ]; return [ t * long, top( t, z( t ) ) + 0.3 * strings.thick, z( t ) ]; };
		pieces[ `string${ k }` ] = { by: 'laying', of: silkCord( strings.dye, strings.thick * ( 1.25 - 0.5 * ( k / rows.length ) ) ), line: taut( dive( 0 ), over( 0 ), over( 1 ), dive( 1 ) ), smooth: false };

	} );
	if ( bars ) pieces.bars = made( bars.of, { kind: 'joined', of: bars.at.map( ( t ): Placed => ( { form: { kind: 'lofted', side: [ 1, 0, 0 ], square: 2.4, ends: [ 'round', 'round' ], line: [ - 1, - 0.4, 0.4, 1 ].map( ( u ) => [ t * long, top( t, u * bars.wide / 2 ), - u * bars.wide / 2, 0.0021, bars.high, 0.002 ] ) } } ) ) }, { room: [ long, 0.02, 0.1 ], net: 0.0008 } );
	if ( studs ) pieces.studs = { ...made( studs.of, { kind: 'turned', line: [ [ - 0.0015, 0 ], ...twice( [ - 0.0015, studs.r ] ), [ 0.0003, studs.r ], [ 0.0008, 0.8 * studs.r ], [ 0.001, 0 ] ] }, { net: 0.0005 } ), times: studs.at.map( ( t ) => ( { at: [ t * long, top( t, studs.aside * at( t, 1 ) ), studs.aside * at( t, 1 ) ] as const, turn: [ 0, 0, Math.PI / 2 ] as const } ) ) };
	if ( head ) pieces.head = made( head.of, { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'limb', flat: 1.5, line: [ [ head.at * long, 0, 0, 0.9 * at( head.at, 1 ) ], [ head.at * long + 0.35 * head.long, - 0.1 * head.back, 0, 0.8 * at( head.at, 1 ) ], [ head.at * long + 0.75 * head.long, - 0.6 * head.back, 0, 0.68 * at( head.at, 1 ) ], [ head.at * long + head.long, - head.back, 0, 0.62 * at( head.at, 1 ) ], [ head.at * long + 1.06 * head.long, - 0.7 * head.back, 0, 0.4 * at( head.at, 1 ) ] ] } } ] }, { room: [ 0.4, 0.2, 0.1 ], net: 0.0009 } );
	if ( pegs ) pieces.pegs = { ...made( pegs.of, { kind: 'turned', line: [ [ - 0.45 * pegs.long, 0 ], ...twice( [ - 0.45 * pegs.long, 0.7 * pegs.r ] ), [ - 0.1 * pegs.long, 0.8 * pegs.r ], [ 0.08 * pegs.long, 1.3 * pegs.r ], [ 0.3 * pegs.long, 1.9 * pegs.r ], [ 0.46 * pegs.long, 1.6 * pegs.r ], [ 0.53 * pegs.long, 0.6 * pegs.r ], [ 0.55 * pegs.long, 0 ] ] }, { room: [ pegs.long, 0.04, 0.04 ], net: 0.0007 } ), times: pegs.at.map( ( t, k ) => { const s = k % 2 ? 1 : - 1, u = head ? Math.max( 0, ( t - head.at ) * long / head.long ) : 0; return { at: [ t * long, - ( head?.back ?? 0 ) * u ** 1.8 * 0.95, 0 ] as const, turn: [ 0, s * Math.PI / 2, 0 ] as const }; } ) };
	if ( feet ) pieces.feet = { ...made( feet.of, { kind: 'turned', line: [ [ - 0.004, 0 ], ...twice( [ - 0.004, 0.9 * feet.r ] ), [ 0.2 * feet.high, 0.72 * feet.r ], [ 0.7 * feet.high, 0.8 * feet.r ], ...twice( [ feet.high, feet.r ] ), [ feet.high, 0 ] ] }, { net: 0.0006 } ), times: [ 1, - 1 ].map( ( s ) => ( { at: [ feet.at * long, - at( feet.at, 3 ) * Math.max( 0, 1 - ( feet.apart / 2 / at( feet.at, 1 ) ) ** square ) ** ( 1 / square ), s * feet.apart / 2 ] as const, turn: [ 0, 0, - Math.PI / 2 ] as const } ) ) };
	drawn.forEach( ( { at: t, size, of: list, stuff }, k ) => { pieces[ `drawn${ k }` ] = { by: 'tracing', at: [ t * long, 0.06, 0 ], turn: [ - Math.PI / 2, 0, 0 ], of: stuff.ink, onto: [ face ? 'face' : 'body' ], strokes: inked( stuff, filling( stuff, list, size ) ) }; } );
	// ( out from under its head end, as they lie on a table )
	const low = Math.max( ...body.map( ( n ) => n[ 3 ] ) ) + ( feet?.high ?? 0 );
	if ( hung ) for ( let k = 0; k < hung.count; k ++ ) { const z = ( k / ( hung.count - 1 || 1 ) - 0.5 ) * strings.apart[ 1 ]; Object.assign( pieces, Object.fromEntries( Object.entries( trailing( `tassel${ k }`, hung, [ 0.996 * long, - z, - 0.5 * at( 1, 3 ) ], 0.06 * ( k - ( hung.count - 1 ) / 2 ), - low ) ).map( ( [ n, p ] ) => [ n, { ...p, turn: [ - Math.PI / 2, 0, 0 ] as Vec } ] ) ) ); }
	const mid = head ? 0.72 : 0.5, half = at( mid, 1 );
	return { pieces, down: [ 0, - 1, 0 ], grips: { hand: head ? { from: [ ( mid - 0.05 ) * long, 0, 0 ], to: [ ( mid + 0.05 ) * long, 0, 0 ], palm: [ 0, 1, 0 ], worn: 0.15 } : { from: [ mid * long, 0, half ], to: [ mid * long, 0, 0.9 * half ], palm: [ 0, 1, 0 ], pinched: true } } };

}
