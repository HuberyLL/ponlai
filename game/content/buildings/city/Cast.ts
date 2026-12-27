// What a city casts, washes and saws, at any size: the pieces of Concrete.ts, one rule each, said to the skins
// ( Skins.ts ) by their names, so that a wall, a pillar, a stair's side or a shop's front can be covered with them.
import { noise3, smoothstep } from '../../../../packages/render/data.ts';
import { coarseOf, keyOf } from '../Drawn.ts';
import { Z, carved, jog } from '../Laying.ts';
import { type Cast, type Caster, castBy } from '../Skins.ts';
import { CITY_CONCRETE, type Granite, type Plate, type Relief, type Tint, boardMarked, fairFace, graniteSlab, groundFloor, marbleAt, plate, roadOf, shade, tiesOf, washedPanel, waves } from './Concrete.ts';

type Rule = Partial<Plate> & { up: Relief; tint: Tint; hole?: Relief };
const { fairface, cup, boarded, aggregate, terrazzo, granite, marble } = CITY_CONCRETE, tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;
/** One piece by a rule: `rim`: how far its face goes back at its edges, `round`: how far these are rounded. */
const cast = ( sheet: Parameters<typeof plate>[ 1 ], rim: number, round: number, rule: ( n: Cast, size: readonly [ number, number ], own: number, at: readonly [ number, number ] ) => Rule, floor = false ): Caster => ( s, n, [ w, h ], at, p, cut ) => {

	const c = coarseOf( s ), fine = Math.min( ( n.more?.fine as number | undefined ?? sheet.fine ) * c, Math.min( w, h ) / 3 ), where: readonly [ number, number ] = floor ? [ tidy( at[ 0 ] ), tidy( at[ 2 ] ) ] : [ 0, 0 ];
	s.place( s.kind( n.name, [ w, h, keyOf( n ), c, ...where ], cut ? 2 : n.variants ?? 6, ( mesh, own ) => { const { up, tint, hole } = rule( n, [ w, h ], own, where ); plate( mesh, { ...sheet, fine }, { wide: w, high: h, rim, round: Math.min( round * Math.max( 1, 0.6 * c ), 0.2 * Math.min( w, h ) ) }, up, tint, own, hole ); } ), at, p.along, p.out, { older: jog( s, n.older ?? 0.1 ) } );

};
/** The panels of a form: each leaves its own patch of colour, its seams and the holes of its ties. `more.ties`: how many across and up, none without it. */
const formed = ( [ w, h ]: readonly [ number, number ], ties: readonly [ number, number ] ): typeof fairface => ( { ...fairface, wide: w, high: h, panel: [ w, h ], seam: [ - w / 2, - h / 2 ], ties: { ...fairface.ties, across: Array.from( { length: ties[ 0 ] }, ( _, k ) => ( k + 0.5 ) * w / ties[ 0 ] ), up: Array.from( { length: ties[ 1 ] }, ( _, k ) => ( k + 0.5 ) * h / ties[ 1 ] ) } } );
const FORMED: Caster = ( s, n, size, at, p, cut ) => {

	const [ i, j ] = n.more?.ties as [ number, number ] | undefined ?? [ 0, 0 ], few: readonly [ number, number ] = [ i && Math.max( 1, Math.round( i * size[ 0 ] / n.size[ 0 ] ) ), j && Math.max( 1, Math.round( j * size[ 1 ] / n.size[ 1 ] ) ) ], numbers = formed( size, few );
	cast( fairface.sheet, 0.02, 0.0008, ( _, _size, own ) => { const { up, tint, hole } = fairFace( numbers, own ); return { up, tint, hole: i ? hole : undefined }; } )( s, n, size, at, p, cut );
	if ( i ) for ( const [ x, y ] of tiesOf( numbers ) ) s.place( carved( s, 'cup', cup, 4 ), [ 0, 1, 2 ].map( ( e ) => at[ e ] + p.along[ e ] * x + p.up[ e ] * y ) as [ number, number, number ], p.out, Math.abs( p.out[ 1 ] ) > 0.9 ? Z : p.up, { older: jog( s, 0.2 ) } );

};
castBy( {
	fairface: FORMED,
	/** `more.boards`: how broad they were; `more.upright`: they stood */
	boarded: ( s, n, [ w, h ], at, p, cut ) => {

		// ( boards that stood are boards that lay, turned )
		const up = Boolean( n.more?.upright ), [ l, t ] = up ? [ h, w ] : [ w, h ], q = up ? { ...p, along: p.up, up: p.along.map( ( v ) => - v ) as typeof p.up } : p;
		cast( boarded.sheet, 0.02, 0.0015, ( _, _size, own ) => { const broad = n.more?.boards as number | undefined ?? 0.12, count = Math.max( 1, Math.round( ( t + 0.05 ) / broad ) + 1 ), rule = boardMarked( { ...boarded, wide: l, high: t, boards: Array.from( { length: count }, ( _e, k ) => broad * ( 1 + 0.16 * Math.sin( 2.4 * k + own % 7 ) ) ) }, own ); return { up: rule.up, tint: rule.tint }; } )( s, n, [ l, t ], at, q, cut );

	},
	washed: cast( aggregate.sheet, 0.03, 0.003, ( n, [ w, h ], own ) => { const rule = washedPanel( { ...aggregate, high: h, border: n.more?.border as number | undefined ?? aggregate.border, colours: n.more?.colours as typeof aggregate.colours | undefined ?? aggregate.colours, matrix: n.more?.matrix as typeof aggregate.matrix | undefined ?? aggregate.matrix }, w, own ); return { up: rule.up, tint: rule.tint }; } ),
	/** its chips go on from one piece into the next */
	terrazzo: cast( terrazzo.sheet, 0.006, 0.0003, ( n, _size, own, at ) => groundFloor( { ...terrazzo.field, ...n.more as object }, [ at[ 0 ], - at[ 1 ] ], own ), true ),
	/** a tile of pressed fibres, short tracks and holes in it, hung in a rail of white steel whose half lies along each of its edges */
	ceiling: cast( { ...marble.sheet, surface: 'fibreboard' }, 0, 0, ( _n, [ w, h ], own ) => { const o = own % 877, rail = ( a: number, b: number ) => smoothstep( 0.0125, 0.0115, Math.min( w / 2 - Math.abs( a ), h / 2 - Math.abs( b ) ) ), hole = ( a: number, b: number ) => Math.max( smoothstep( 0.42, 0.62, noise3( a / 0.02, b / 0.006, o ) ), smoothstep( 0.55, 0.7, noise3( a / 0.004, b / 0.004, o + 3 ) ) ); return {
		up: ( a, b ) => { const r = rail( a, b ); return ( 1 - r ) * ( - 0.007 - 0.0022 * hole( a, b ) ); },
		tint: ( a, b, _out, t ) => { const r = rail( a, b ), k = 0.72 * ( 1 + 0.02 * noise3( a / 0.3, b / 0.3, o ) ) * ( 1 - 0.55 * hole( a, b ) * ( 1 - r ) ) * ( 1 - 0.35 * smoothstep( 0.02, 0.0125, Math.min( w / 2 - Math.abs( a ), h / 2 - Math.abs( b ) ) ) * ( 1 - r ) ); t[ 0 ] = k; t[ 1 ] = 0.985 * k; t[ 2 ] = 0.93 * k; t[ 3 ] = 0.95 - 0.6 * r; return 0; },
	}; } ),
	/** tar and stones in one from edge to edge: the pieces only part it for the mesh */
	asphalt: cast( CITY_CONCRETE.asphalt.sheet, 0, 0, ( n, _size, own ) => roadOf( { ...CITY_CONCRETE.asphalt, ...n.more as object }, own ) ),
	granite: cast( granite.sheet, 0.02, 0.001, ( n, [ w, h ], own ) => graniteSlab( ( n.more?.stone as Granite | undefined ) ?? granite.light, Boolean( n.more?.flamed ), w, h, [ 0, 0, 0, 0 ], own ) ),
	marble: cast( marble.sheet, 0.02, 0.0006, ( _n, [ w, h ], own ) => ( { up: ( a, b ) => 0.0001 * noise3( a / 0.4, b / 0.4, own % 97 ), tint: ( a, b, _out, t ) => { marbleAt( marble, a + w, b + h, own % 877, t ); shade( t, 1 - 0.1 * Math.max( 0, 1 - Math.min( w / 2 - Math.abs( a ), h / 2 - Math.abs( b ) ) / 0.004 ) ); t[ 3 ] = 0.05 + 0.04 * Math.max( 0, waves( a / 0.5, b / 0.3, own % 97 ) ); return 0; } } ) ),
} );
