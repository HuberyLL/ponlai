// Fans: ribs that open with a pleated leaf between them, feathers set in a handle, one great leaf on its stalk.
//
// Each lies before one with what holds it together at 0 and opens away from the hand, along y.
import { type HeldItem as Item, type MadeVec as Vec, type Placed, type Point, type DrawnStroke as Stroke, bentRound, turnTo } from '../../../../packages/render/making.ts';
import { featherOf } from './Ends.ts';
import { type Hung, type Look, type Ornament, type Pieces, type Stuff, filling, inked, made, put, trailing, twice } from './Kit.ts';

export type Fan =
	/** `spread`: how far it is open, radians; the leaf goes from `from` to the ribs' ends */
	| { as: 'folding'; long: number; from: number; ribs: number; spread: number; of: Look; guards: Stuff; leaf: Stuff; drawn?: readonly Ornament[]; hung?: Hung }
	/** rows of feathers, each over the roots of the one before it */
	| { as: 'feathers'; rows: ReadonlyArray<{ of: Stuff; count: number; long: Point; wide: number; spread: number }>; handle: Stuff; held: number; hung?: Hung }
	| { as: 'leaf'; long: number; wide: number; of: Stuff; stalk: Stuff; held: number; hung?: Hung };

export function fanOf( n: Fan ): Item {

	const pieces: Pieces = {}, down = [ 0, 0, - 1 ] as const;
	let grip: Item[ 'grips' ][ string ];
	if ( n.as === 'folding' ) {

		// ( every rib lies on the one before it where they are pinned together )
		const { long, from, ribs, spread, of, guards, leaf } = n, step = 0.0009, z = ( k: number ) => ( k - ( ribs - 1 ) / 2 ) * step, way = ( k: number ) => spread * ( k / ( ribs - 1 ) - 0.5 ), rib = ( w: number, to: number ): Point[] => [ ...twice( [ - 0.55 * w, - 0.7 * w ] ), [ 0, - 1.05 * w ], ...twice( [ 0.55 * w, - 0.7 * w ] ), [ 0.6 * w, 0.3 * from ], [ 0.42 * w, 0.9 * from ], ...twice( [ 0.3 * w, to ], [ - 0.3 * w, to ] ), [ - 0.42 * w, 0.9 * from ], [ - 0.6 * w, 0.3 * from ] ];
		pieces.ribs = { ...made( of, { kind: 'sawn', line: rib( 0.0125, 1.1 * from ), thick: 0.95 * step }, { room: [ 0.03, 0.4, 0.01 ], net: 0.0007, edge: 0.3 } ), times: Array.from( { length: ribs - 2 }, ( _, k ) => ( { at: [ 0, 0, z( k + 1 ) ] as const, turn: [ 0, 0, - way( k + 1 ) ] as const } ) ) };
		const guard = filling( guards, [ 'wisps' ], [ 0.009, 0.8 * from ] );
		pieces.guards = { ...made( guards, { kind: 'sawn', line: rib( 0.016, long ), thick: 0.0032 }, { edge: 0.5, carved: [ ...put( guard.map( ( s ) => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ x, y + 0.45 * from ] ) } ) ), 'carved', 'front' ), ...put( guard.map( ( s ) => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ x, y + 0.45 * from ] ) } ) ), 'carved', 'back' ) ] } ), times: [ 0, ribs - 1 ].map( ( k ) => ( { at: [ 0, 0, z( k ) + ( k ? 1 : - 1 ) * 0.0013 ] as const, turn: [ 0, 0, - way( k ) ] as const } ) ) };
		// ( the ribs end within it; two folds from a rib to the next, each turned about its own middle, so that the edges meet at every radius )
		const folds = 2 * ( ribs - 1 ), tilt = 0.5, half = 1.04 * spread / folds / 2 / Math.cos( tilt ), facet: Point[] = [ [ - from, - half ], [ - long, - half ], [ - long, half ], [ - from, half ] ].map( ( [ r, a ] ): Point => [ - r * Math.sin( a ), - r * Math.cos( a ) ] );
		pieces.leaf = made( leaf, { kind: 'joined', of: Array.from( { length: folds }, ( _, k ): Placed => { const a = spread * ( ( k + 0.5 ) / folds - 0.5 ); return { form: { kind: 'sawn', straight: true, line: facet, thick: 0.0009 }, turn: [ 0, ( k % 2 ? 1 : - 1 ) * tilt, - a ], at: [ 0, 0, z( ( k + 0.5 ) / 2 ) ] }; } ) }, { net: 0.0009, edge: 0.2 } );
		if ( n.drawn ) { const m = ( from + long ) / 2, strokes: Stroke[] = bentRound( filling( leaf, n.drawn, [ 0.94 * spread * m, 0.86 * ( long - from ) ] ), m ); pieces.drawn = { by: 'tracing', of: leaf.ink, at: [ 0, 0, 0.05 ], onto: [ 'leaf' ], strokes: inked( leaf, strokes ) }; }
		const tall = ribs * step / 2 + 0.004;
		pieces.pin = made( guards, { kind: 'joined', of: [ { turn: [ 0, - Math.PI / 2, 0 ], form: { kind: 'turned', line: [ [ - tall, 0 ], [ - tall, 0.0022 ], [ - tall + 0.0008, 0.0036 ], ...twice( [ - tall + 0.0016, 0.0036 ], [ - tall + 0.0016, 0.0018 ], [ tall - 0.0016, 0.0018 ], [ tall - 0.0016, 0.0036 ] ), [ tall - 0.0008, 0.0036 ], [ tall, 0.0022 ], [ tall, 0 ] ] } } ] }, { net: 0.0005, edge: 0.4 } );
		if ( n.hung ) Object.assign( pieces, trailing( 'tassel', n.hung, [ 0, - 0.012, 0 ], - Math.PI / 2 + 0.2, - tall ) );
		grip = { from: [ - 0.012, 0.02, 0 ], to: [ 0.012, 0.02, 0 ], palm: [ 0, 1, 0 ], pinched: true };

	} else if ( n.as === 'feathers' ) {

		n.rows.forEach( ( { of, count, long, wide, spread }, k ) => {

			// ( the longest in the middle; each a little aslant, so that its edge lies on the next one's )
			pieces[ `row${ k }` ] = made( of, { kind: 'joined', of: Array.from( { length: count }, ( _, i ): Placed => { const u = count > 1 ? 2 * i / ( count - 1 ) - 1 : 0, a = u * spread / 2, d: Vec = [ Math.sin( a ), Math.cos( a ), 0 ], q = 0.09; return { ...featherOf( long[ 0 ] + ( long[ 1 ] - long[ 0 ] ) * u * u, wide, 0.0013 ), at: [ 0.026 * u, 0.012 * ( 1 - u * u ), 0.0042 * k + 0.0004 * ( i % 2 ) ], turn: turnTo( d, [ - d[ 1 ] * Math.cos( q ), d[ 0 ] * Math.cos( q ), Math.sin( q ) ] ) }; } ) }, { net: 0.0009, edge: 0.3 } );

		} );
		const w = 0.036, high = 0.0042 * n.rows.length + 0.004;
		pieces.handle = made( n.handle, { kind: 'joined', soft: 0.003, of: [ { form: { kind: 'sawn', line: [ [ - w, 0.012 ], [ - 0.8 * w, 0.034 ], [ - 0.35 * w, 0.03 ], [ 0, 0.046 ], [ 0.35 * w, 0.03 ], [ 0.8 * w, 0.034 ], [ w, 0.012 ], [ 0.62 * w, - 0.018 ], [ 0.2 * w, - 0.034 ], [ - 0.2 * w, - 0.034 ], [ - 0.62 * w, - 0.018 ] ], thick: 2 * high } }, { form: { kind: 'limb', line: [ [ 0, - 0.02, 0, 0.0075 ], [ 0, - 0.35 * n.held, 0, 0.0068 ], [ 0, - 0.75 * n.held, 0, 0.0085 ], [ 0, - n.held, 0, 0.006 ] ] } }, { form: { kind: 'ball', size: [ 0.021, 0.021, 0.021 ] }, at: [ 0, - n.held - 0.006, 0 ] } ] }, { carved: put( filling( n.handle, [ 'coil' ], [ 1.2 * w, 0.046 ] ), 'carved', 'front' ) } );
		if ( n.hung ) Object.assign( pieces, trailing( 'tassel', n.hung, [ 0, - n.held - 0.013, 0 ], - Math.PI / 2 + 0.3, - high ) );
		grip = { from: [ 0, - 0.35 * n.held, 0 ], to: [ 0, - 0.8 * n.held, 0 ], palm: [ 0, 0, 1 ], worn: 0.2 };

	} else {

		const { long: L, wide: W, of, stalk } = n, half: Point[] = [ [ 0.1, 0 ], [ 0.36, 0.06 ], [ 0.49, 0.22 ], [ 0.49, 0.45 ], [ 0.38, 0.7 ], [ 0.2, 0.89 ] ], line: Point[] = [ ...half, ...twice( [ 0, 1 ] as Point ), ...half.map( ( [ x, y ] ): Point => [ - x, y ] ).reverse() ].map( ( [ x, y ] ): Point => [ x * W, y * L ] ), out = ( y: number ) => { let r = 0; line.forEach( ( p, i ) => { const q = line[ ( i + 1 ) % line.length ]; if ( ( p[ 1 ] - y ) * ( q[ 1 ] - y ) <= 0 && p[ 1 ] !== q[ 1 ] ) r = Math.max( r, Math.abs( p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * ( y - p[ 1 ] ) / ( q[ 1 ] - p[ 1 ] ) ) ); } ); return r; };
		const veins: Stroke[] = Array.from( { length: 15 }, ( _, k ) => ( k + 0.4 ) / 15.6 ).flatMap( ( t ) => [ 1, - 1 ].map( ( s ): Stroke => { const y = 0.9 * t * L, e = 0.93 * out( Math.min( 0.96 * L, y + 0.07 * L ) ); return { line: [ [ 0, y ], [ 0.45 * s * e, y + 0.03 * L ], [ s * e, y + 0.085 * L ] ], wide: [ 0.0016, 0.0013, 0.0007 ], high: 0.8 * of.up, swell: 'round' }; } ) ), mid: Stroke = { line: [ [ 0, 0 ], [ 0, 0.5 * L ], [ 0, 0.97 * L ] ], wide: [ 0.0052, 0.0036, 0.001 ], high: 2 * of.up, swell: 'round' };
		pieces.leaf = made( of, { kind: 'sawn', line, thick: 0.0042 }, { net: 0.0011, carved: ( [ 'front', 'back' ] as const ).flatMap( ( on ) => put( [ ...veins, mid ], 'carved', on ) ) } );
		pieces.stalk = made( stalk, { kind: 'limb', line: [ [ 0, 0.1 * L, 0.001, 0.003 ], [ 0, 0, 0, 0.0062 ], [ 0, - 0.5 * n.held, 0, 0.0068 ], [ 0, - 0.94 * n.held, 0.0, 0.0082 ], [ 0.004, - n.held, 0, 0.0072 ] ] }, { room: [ 0.02, 0.4, 0.02 ] } );
		if ( n.hung ) Object.assign( pieces, trailing( 'tassel', n.hung, [ 0.004, - 0.98 * n.held, - 0.004 ], - Math.PI / 2 + 0.3, - 0.007 ) );
		grip = { from: [ 0, - 0.3 * n.held, 0 ], to: [ 0, - 0.8 * n.held, 0 ], palm: [ 0, 0, 1 ], worn: 0.15 };

	}
	return { pieces, down: [ ...down ], grips: { hand: grip } };

}
