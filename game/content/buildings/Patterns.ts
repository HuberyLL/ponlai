// Patterns by name for a face of any size: a band round a floor or a ring, the frieze of a terrace, a door as high as a
// house, the four sides of a pillar.
//
// A list of materials holds only the name of a pattern and how large its lines are, and whoever lays a part asks here
// for the drawing that fills that part's box ( `patterned` ). The drawings are those of old bronzes, of woven bands and
// of written signs ( making/Bronze.ts, Motifs.ts, Script.ts ): on a cup they are as fine as a hair, on a gate a
// line is as broad as a hand, and they are the same drawings. A face that has a border and several fields one over the
// other is a layout ( `spread` ).
import { type DrawnStroke as Stroke, type ScriptHand as Hand, type Point, arc, blades, curl, disc, doubled, flower, fret, grains, hooks, laid, lobedPetal, mask, scroll, signOf, thunder, wisps } from '../../../packages/render/making.ts';

export interface Motif {
	as: 'wisps' | 'hooks' | 'beast' | 'blades' | 'thunder' | 'grains' | 'fret' | 'mask' | 'petals' | 'coil' | 'signs' | 'waves' | 'lines' | 'beads' | 'flowers';
	/** how far it stands out of the ground, or goes into it, metres */
	up: number;
	/** half the width of its finest line, metres */
	line: number;
	/** how wide one of it is against how high the band is, where it repeats; how large one of the square spirals is, metres */
	every?: number;
	/** cut in, and not left standing */
	cut?: boolean;
	/** the number of the first sign, and the hand they are written in */
	first?: number;
	hand?: Hand;
	/** it runs from the foot of its box to the head and not across: for a field that is higher than broad */
	upright?: boolean;
}

/** A disc of one great spiral, with clouds that roll off its rim: `r` from its middle to there. */
function coiled( r: number, up: number, line: number ): Stroke[] {

	const w = Math.max( line, 0.062 * r );
	return [
		{ line: arc( 0, 0, r, 0, 2 * Math.PI, 48 ), wide: 0.62 * w, high: up, swell: 'flat' }, { line: arc( 0, 0, 0.88 * r, 0, 2 * Math.PI, 48 ), wide: 0.4 * line, high: 0.6 * up, swell: 'flat' },
		...[ 0, 1, 2 ].flatMap( ( k ) => laid( [ { line: scroll( 0, 0, 0.78 * r, 0.1 * r, 0, 1.05 ), wide: Array.from( { length: 17 }, ( _, i ) => w * ( 1.25 - 0.95 * i / 16 ) ), high: up, swell: 'round' } ], { turn: k * 2 * Math.PI / 3 } ) ),
		disc( 0, 0, 0.1 * r, { high: 1.5 * up } ),
	];

}

/** The face of a beast for something as high as a house, seen from far below: horns that roll, round eyes that stand out, a ridge between them, an upper jaw with its fangs and no lower one; where there is room beside it, hooks. Its lines are flat bands with a groove down their backs. */
function beastFace( high: number, wide: number, up: number, line: number ): Stroke[] {

	const H = high, at = ( ...of: ReadonlyArray<readonly [ number, number ]> ): Point[] => of.map( ( [ x, y ] ) => [ x * H, y * H ] );
	const band = ( path: Point[], w: readonly number[], rise = 1.7 ): Stroke[] => [ { line: path, wide: w.map( ( v ) => v * H ), high: rise * up, swell: 'flat', lift: 0.75, round: { deep: 0.4 * up, wide: 1.4 * line } }, { line: path, wide: w.map( ( v ) => Math.min( 0.8 * line, 0.34 * v * H ) ), high: 0.6 * up, cut: true, swell: 'round' } ];
	const side: Stroke[] = [
		...band( at( [ 0.09, 0.16 ], [ 0.13, 0.34 ], [ 0.3, 0.46 ], [ 0.52, 0.45 ], [ 0.65, 0.31 ], [ 0.6, 0.17 ], [ 0.47, 0.15 ], [ 0.41, 0.25 ], [ 0.48, 0.32 ] ), [ 0.034, 0.06, 0.07, 0.066, 0.056, 0.046, 0.038, 0.028, 0.012 ], 2.1 ),
		...band( at( [ 0.1, 0.06 ], [ 0.24, 0.115 ], [ 0.42, 0.06 ], [ 0.56, 0.055 ], [ 0.66, 0.12 ] ), [ 0.022, 0.044, 0.04, 0.03, 0.01 ] ),
		...band( at( [ 0.055, - 0.17 ], [ 0.13, - 0.12 ], [ 0.19, - 0.17 ], [ 0.15, - 0.235 ], [ 0.09, - 0.22 ] ), [ 0.022, 0.034, 0.032, 0.024, 0.01 ] ),
		...band( at( [ 0.03, - 0.31 ], [ 0.25, - 0.3 ], [ 0.47, - 0.24 ], [ 0.63, - 0.11 ], [ 0.68, 0.02 ] ), [ 0.03, 0.045, 0.05, 0.04, 0.012 ], 2 ),
		...band( at( [ 0.5, - 0.25 ], [ 0.56, - 0.37 ], [ 0.48, - 0.47 ], [ 0.37, - 0.45 ], [ 0.36, - 0.38 ] ), [ 0.03, 0.044, 0.036, 0.024, 0.01 ] ),
		...band( at( [ 0.2, - 0.33 ], [ 0.225, - 0.43 ], [ 0.17, - 0.49 ] ), [ 0.034, 0.028, 0.006 ] ), ...band( at( [ 0.06, - 0.34 ], [ 0.07, - 0.4 ], [ 0.045, - 0.45 ] ), [ 0.026, 0.02, 0.005 ] ),
		{ line: arc( 0.33 * H, - 0.055 * H, 0.112 * H, 0, 2 * Math.PI, 28 ), wide: 0.018 * H, high: 1.5 * up, swell: 'flat' }, disc( 0.33 * H, - 0.055 * H, 0.078 * H, { high: 3.4 * up, over: 0.075 * H } ),
	];
	const spare = wide / 2 - 0.74 * H;
	if ( spare > 0.2 * H ) side.push( ...laid( hooks( { wide: spare, high: 0.8 * H, up, line }, Math.max( 1, Math.round( spare / H ) ) ), { at: [ 0.74 * H + spare / 2, 0 ] } ) );
	return [ ...doubled( side ), { line: at( [ 0, - 0.27 ], [ 0, 0.1 ], [ 0, 0.47 ] ), straight: true, wide: [ 0.042 * H, 0.024 * H, 0.045 * H ], high: 2.6 * up, swell: 'crest', lift: 0.5 } ];

}

/** What fills a box `wide` by `high` round ( 0, 0 ), side by side with its like. */
export function patterned( motif: Motif, [ wide, high ]: Point ): Stroke[] {

	const { as, up, line, every, cut, first = 0, hand = 'chisel' } = motif;
	if ( motif.upright ) return laid( patterned( { ...motif, upright: false }, [ high, wide ] ), { turn: Math.PI / 2 } );
	const box = { wide, high, up, line }, count = ( share: number ) => Math.max( 1, Math.round( wide / ( ( every ?? share ) * high ) ) ), row = ( n: number, one: ( k: number ) => Stroke[] ): Stroke[] => Array.from( { length: n }, ( _, k ) => laid( one( k ), { at: [ ( ( k + 0.5 ) / n - 0.5 ) * wide, 0 ] } ) ).flat();
	const drawn = ( (): Stroke[] => {

		switch ( as ) {

			case 'wisps': return wisps( box, count( 2.1 ) );
			case 'hooks': return hooks( box, count( 1.5 ) );
			case 'blades': return blades( box, count( 0.42 ) );
			case 'thunder': return thunder( box, every ?? 8 * line );
			case 'grains': return grains( box, every ?? 6 * line );
			// ( a face is not drawn out: where there is no room beside it, it is as high as it is broad )
			case 'mask': return mask( { ...box, high: Math.min( high, wide / 1.55 ) } );
			case 'beast': return beastFace( Math.min( high, wide / 1.42 ), wide, up, line );
			case 'fret': return row( count( 1.24 ), () => fret( 0.84 * high, line, up ) );
			case 'petals': { const n = count( 0.72 ), half = 0.5 * wide / n; return row( n, () => laid( lobedPetal( - 0.5 * high, 0.48 * high, 1.04 * half, up ), {} ) ); }
			case 'coil': { const n = count( 1.12 ), r = 0.45 * Math.min( high, wide / n ); return row( n, () => coiled( r, up, line ) ); }
			case 'signs': { const n = count( 1.15 ); return row( n, ( k ) => signOf( first + k, { size: [ 0.76 * Math.min( high, wide / n ), 0.86 * high ], hand, lines: [ Math.max( 3, Math.min( 6, Math.round( 0.19 * high / line ) ) ), Math.max( 4, Math.min( 8, Math.round( 0.24 * high / line ) ) ) ], look: { high: up, swell: 'flat' } } ) ); }
			case 'waves': { const n = count( 1.1 ), one = wide / n; return row( n, () => [ curl( [ - 0.5 * one, - 0.36 * high ], [ 0.12 * one, 0.12 * high ], 0.2 * high, - 1, 2.2 * line, { high: up } ), { line: [ [ - 0.5 * one, - 0.42 * high ], [ - 0.1 * one, - 0.34 * high ], [ 0.2 * one, - 0.42 * high ], [ 0.5 * one, - 0.42 * high ] ], wide: line, high: 0.8 * up } ] ); }
			case 'lines': { const n = Math.max( 1, Math.round( every ?? 2 ) ); return Array.from( { length: n }, ( _, k ): Stroke => { const y = n === 1 ? 0 : ( k / ( n - 1 ) - 0.5 ) * ( high - 2 * line ); return { line: [ [ - wide / 2, y ], [ wide / 2, y ] ], straight: true, wide: line, high: up, swell: 'flat' }; } ); }
			case 'beads': return row( count( 1.15 ), () => [ disc( 0, 0, 0.42 * high, { high: up } ) ] );
			case 'flowers': return row( count( 1.5 ), () => [ ...flower( 0.44 * high, [ 6, 5 ], up ), ...doubled( [ curl( [ 0.4 * high, - 0.1 * high ], [ 0.66 * high, 0.2 * high ], 0.1 * high, 1, 1.6 * line, { high: 0.7 * up } ), curl( [ 0.4 * high, 0.1 * high ], [ 0.66 * high, - 0.2 * high ], 0.1 * high, - 1, 1.6 * line, { high: 0.7 * up } ) ] ) ] );

		}

	} )();
	return cut ? drawn.filter( ( s ) => ! s.cut ).map( ( s ) => ( { ...s, cut: true, on: undefined, round: undefined } ) ) : drawn;

}

/** How a face is divided: a border all round it, and from its head down fields one over the other, each with what lies in it, the lowest layer first. */
export interface Layout { border?: { wide: number; of: readonly Motif[] }; fields: ReadonlyArray<{ /** its part of the height */ share: number; of: readonly Motif[]; /** it fills no more than so many times its height, or its width where that is less: a face is not drawn out for a broad wall but stands in it as often as it goes */ broad?: number }>; /** half the width of the raised line between two of them, metres, and how high it stands */ fillet: Point }

/** The drawing for a face `wide` by `high` round ( 0, 0 ). */
export function spread( { border, fields, fillet: [ line, up ] }: Layout, [ wide, high ]: Point ): Stroke[] {

	const out: Stroke[] = [], b = border?.wide ?? 0, w = wide - 2 * b, h = high - 2 * b, frame = ( x: number, y: number ): Stroke => ( { line: [ [ - x, - y ], [ x, - y ], [ x, y ], [ - x, y ], [ - x, - y ] ], straight: true, wide: line, high: up, swell: 'flat' } );
	if ( border ) {

		out.push( frame( wide / 2 - line, high / 2 - line ), frame( w / 2, h / 2 ) );
		for ( const m of border.of ) for ( const [ long, x, y, turn ] of [ [ w, 0, ( high - b ) / 2, 0 ], [ w, 0, - ( high - b ) / 2, Math.PI ], [ high, ( wide - b ) / 2, 0, - Math.PI / 2 ], [ high, - ( wide - b ) / 2, 0, Math.PI / 2 ] ] ) out.push( ...laid( patterned( m, [ long - 2 * line, b - 3.2 * line ] ), { at: [ x, y ], turn } ) );

	}
	// ( a field that may not be broader than so many times its height takes the height its width asks for, and the others share what is left )
	const all = fields.reduce( ( t, f ) => t + f.share, 0 ), size = fields.map( ( { share, broad } ) => { const tall = h * share / all, n = broad ? Math.max( 1, Math.round( w / ( broad * tall ) ) ) : 1; return { n, tall: broad ? Math.min( tall, 1.06 * w / n / broad ) : tall, free: ! broad }; } ), left = h - size.reduce( ( t, q ) => t + q.tall, 0 ), open = size.reduce( ( t, q ) => t + ( q.free ? q.tall : 0 ), 0 );
	let top = h / 2;
	fields.forEach( ( { of }, k ) => {

		const { n, free } = size[ k ], tall = size[ k ].tall + ( open ? free ? left * size[ k ].tall / open : 0 : left / size.length ), each = w / n;
		for ( let i = 0; i < n; i ++ ) for ( const m of of ) out.push( ...laid( patterned( m, [ each - 3 * line, tall - 3 * line ] ), { at: [ ( i + 0.5 ) * each - w / 2, top - tall / 2 ] } ) );
		top -= tall;
		if ( k < fields.length - 1 ) out.push( { line: [ [ - w / 2, top ], [ w / 2, top ] ], straight: true, wide: line, high: up, swell: 'flat' } );

	} );
	return out;

}
