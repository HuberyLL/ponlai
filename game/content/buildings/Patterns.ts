// Patterns by name for a face of any size: a band round a floor or a ring, the frieze of a terrace, a door as high as a
// house, the four sides of a pillar.
//
// A list of materials holds only the name of a pattern and how large its lines are, and whoever lays a part asks here
// for the drawing that fills that part's box ( `patterned` ). The drawings are those of old bronzes, of woven bands and
// of written signs ( making/Bronze.ts, Motifs.ts, Script.ts ): on a cup they are as fine as a hair, on a gate a
// line is as broad as a hand, and they are the same drawings. A face that has a border and several fields one over the
// other is a layout ( `spread` ).
import { type DrawnStroke as Stroke, type ScriptHand as Hand, type Point, arc, blades, column, curl, disc, doubled, flower, fret, grains, hooks, laid, lobedPetal, mask, peony, petal, scroll, sealOf, signOf, thunder, vine, wisps } from '../../../packages/render/making.ts';

export interface Motif {
	as: 'wisps' | 'hooks' | 'beast' | 'blades' | 'thunder' | 'grains' | 'fret' | 'mask' | 'petals' | 'coil' | 'signs' | 'waves' | 'lines' | 'beads' | 'flowers' | 'vine' | 'hoods' | 'dragons' | 'net' | 'seals' | 'writing' | 'bosses' | 'scutes';
	/** how far it stands out of the ground, or goes into it, metres */
	up: number;
	/** half the width of its finest line, metres */
	line: number;
	/** how wide one of it is against how high the band is, where it repeats; how large one of the square spirals is, how far apart bosses stand, metres */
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

/** A leaf like the head of a cloud that hangs from a line, a bud in it: a row of them goes round the shoulder of a jar. Its width is 1 and so is its height. */
const HOOD: Stroke[] = [
	...doubled( [ { line: [ [ 0.47, 0.5 ], [ 0.49, 0.06 ], [ 0.36, - 0.2 ], [ 0.18, - 0.12 ], [ 0.07, - 0.34 ], [ 0, - 0.5 ] ], wide: [ 0.6, 1, 0.9, 0.7, 0.7, 0.5 ], high: 1, swell: 'flat' }, { line: [ [ 0.36, 0.5 ], [ 0.38, 0.12 ], [ 0.3, - 0.05 ], [ 0.14, 0.01 ], [ 0.04, - 0.18 ], [ 0, - 0.28 ] ], wide: 0.4, high: 0.7, swell: 'flat' }, { line: scroll( 0.17, 0.2, 0.085, 0.02, 2.6, - 1.2 ), wide: 0.7, high: 1 } ] ),
	{ line: petal( - 0.02, 0.4, 0.07, 0.8 ), filled: true, high: 1.2 },
];
/** Half of a crest: a dragon that is one long hook, its eye, its crest and its foot. It is 1 wide and stands from 0 up to 0.8. */
const DRAGON: Stroke[] = [
	{ line: [ [ 0.21, 0.02 ], [ 0.4, - 0.05 ], [ 0.68, 0.03 ], [ 0.86, 0.3 ], [ 0.79, 0.61 ], [ 0.54, 0.69 ], [ 0.46, 0.5 ], [ 0.6, 0.41 ] ], wide: [ 0.028, 0.072, 0.089, 0.089, 0.078, 0.067, 0.05, 0.017 ], high: 1, swell: 'flat' }, { line: [ [ 0.36, - 0.05 ], [ 0.68, 0.02 ], [ 0.84, 0.3 ], [ 0.78, 0.6 ] ], wide: 0.017, high: 0.57, cut: true },
	{ line: [ [ 0.23, 0.16 ], [ 0.41, 0.19 ], [ 0.52, 0.23 ], [ 0.47, 0.32 ] ], wide: [ 0.017, 0.05, 0.039, 0.011 ], high: 1, swell: 'flat' }, disc( 0.38, - 0.03, 0.028, { high: 0.57, cut: true } ), { line: scroll( 0.2, 0.44, 0.12, 0.028, 3.4, - 1.3 ), wide: 0.028, high: 1 }, { line: [ [ 0.93, 0.08 ], [ 0.96, - 0.06 ], [ 0.79, - 0.12 ] ], wide: [ 0.017, 0.045, 0.011 ], high: 1 },
];
/** A drawing made for a box 1 by 1 set into one so wide and so high: its heights and the widths of its lines are given as shares of these. */
const fitted = ( strokes: readonly Stroke[], [ w, h ]: Point, up: number, line: number ): Stroke[] => strokes.map( ( s ) => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ x * w, y * h ] ), high: s.high * up, ...s.wide !== undefined && { wide: typeof s.wide === 'number' ? s.wide * line : s.wide.map( ( v ) => v * line ) } } ) );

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

/** A straight line cut off where it leaves a box so wide to either side. */
function within( s: Stroke, x: number ): Stroke {

	const [ [ a, p ], [ b, q ] ] = s.line, u = Math.max( 0, ( - x - a ) / ( b - a ) ), v = Math.min( 1, ( x - a ) / ( b - a ) );
	return { ...s, line: u >= v ? [] : [ u, v ].map( ( t ): Point => [ a + ( b - a ) * t, p + ( q - p ) * t ] ) };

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
			case 'vine': { const n = count( 3.1 ), one = wide / n; return row( n, () => [ ...vine( one, 0.5 * high, { high: up, wide: 1.4 * line } ), ...peony( 0.36 * high, 1.5 * up, 3 ) ] ); }
			case 'hoods': { const n = count( 1.1 ), one = wide / n; return row( n, () => fitted( HOOD, [ one, 0.96 * high ], up, line ) ); }
			// ( two that turn their backs to each other over what they guard )
			case 'dragons': { const half = Math.min( wide / 2, high / 0.84 ); return laid( doubled( fitted( DRAGON, [ half, half ], up, half ) ), { at: [ 0, - 0.36 * half ] } ); }
			// ( lines aslant from edge to edge, each with a thinner one beside it: what is left between them are lozenges )
			case 'net': { const one = every ?? 0.62 * high, n = Math.ceil( ( wide + 2.6 * high ) / one ); return Array.from( { length: n }, ( _, k ) => - wide / 2 - 1.3 * high + k * one ).flatMap( ( x ) => [ 0, 0.15 * one ].flatMap( ( more, e ) => [ 1, - 1 ].map( ( s ): Stroke => ( { line: [ [ x + more, - s * high / 2 ], [ x + more + 1.3 * high, s * high / 2 ] ], straight: true, wide: e ? 0.5 * line : line, high: up } ) ) ) ).map( ( q ) => within( q, wide / 2 ) ).filter( ( q ) => q.line.length > 1 ); }
			case 'seals': { const n = count( 0.95 ); return row( n, ( k ) => sealOf( first + k, { size: [ 0.8 * Math.min( high, wide / n ), 0.88 * high ], wide: line, look: { high: up, swell: 'flat' } } ) ); }
			// ( columns of writing from a brush, read from the right )
			case 'writing': { const one = every ?? 0.0115, n = Math.max( 1, Math.floor( wide / one ) ), rows = Math.max( 1, Math.floor( high / ( 0.98 * one ) ) ); return Array.from( { length: n }, ( _, k ) => laid( column( Array.from( { length: rows }, ( _, i ) => first + 31 * k + i ), { size: [ 0.78 * one, 0.8 * one ], weight: 0.05, look: { high: up, swell: 'flat' } }, 0.98 * one ), { at: [ ( n / 2 - k - 0.5 ) * wide / n, 0 ] } ) ).flat(); }
			case 'bosses': { const q = every ?? high / 3, across = Math.max( 1, Math.round( wide / q ) ), rows = Math.max( 1, Math.round( high / q ) ), r = 0.37 * q; return Array.from( { length: across * rows }, ( _, k ) => [ ( ( k % across + 0.5 ) / across - 0.5 ) * wide, ( ( Math.floor( k / across ) + 0.5 ) / rows - 0.5 ) * high ] ).flatMap( ( [ x, y ] ) => [ disc( x, y, 1.35 * r, { high: 0.2 * up, over: 0.35 * r } ), disc( x, y, r, { high: 0.85 * up, over: 0.9 * r, lift: 0.3 } ), disc( x, y, 0.4 * r, { high: up, over: 0.4 * r, lift: 0.85 } ) ] ); }
			// ( the plates of a tortoise: six sides each, and rings in them as it grew )
			case 'scutes': { const one = every ?? high / 3, r = one / Math.sqrt( 3 ), nx = Math.ceil( wide / one / 2 ), ny = Math.ceil( high / 1.5 / r / 2 ), all: Stroke[] = []; for ( let j = - ny; j <= ny; j ++ ) for ( let i = - nx; i <= nx; i ++ ) { const x = ( i + ( j % 2 ? 0.5 : 0 ) ) * one, y = 1.5 * r * j; if ( Math.abs( x ) > wide / 2 || Math.abs( y ) > high / 2 ) continue; for ( const [ k, w ] of [ [ 0.94, 1.6 ], [ 0.68, 1 ], [ 0.42, 1 ], [ 0.18, 1 ] ] as const ) all.push( { line: Array.from( { length: 7 }, ( _, q ): Point => [ x + k * r * Math.sin( q * Math.PI / 3 ), y + k * r * Math.cos( q * Math.PI / 3 ) ] ), straight: true, wide: w * line, high: k > 0.9 ? up : 0.6 * up } ); } return all; }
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
