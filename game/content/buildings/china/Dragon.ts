// The dragon of the palaces, as a drawing: a long body with its scales and its fin, a head seen from the
// side with horns, brows and whiskers, four legs with their claws, flames.
//
// It is drawn along whatever line it is given, so the same one runs down a beam, coils in a tile's end
// and climbs a slab of marble. Its size is that of its body: `thick` is half of that at the shoulder.
import { type Point, type DrawnStroke as Stroke, curl, disc, laid, pathOf } from '../../../../packages/render/building.ts';

export interface DragonLook {
	/** half the breadth of the body at the shoulder, metres, and how high it stands out */
	thick: number;
	high: number;
	/** how long its head is against that, and how many claws a foot has */
	head?: number;
	claws?: number;
	/** 1 its back is to the left of the way it goes, - 1 to the right */
	back?: 1 | - 1;
	/** where along the body, from the neck, its four legs begin, and which way each reaches from there, radians against the body's own way */
	legs?: ReadonlyArray<readonly [ at: number, way: number, size?: number ]>;
	/** scales cut one by one, or left out where nobody comes close enough */
	scales?: boolean;
	/** the numbers of its colours: its body and legs, its fin and claws, its mane and flames, its eyes */
	paints?: { body: number; fin: number; mane: number; eye: number };
}

/** Strokes in one colour; what is only cut in keeps the colour it is cut through. */
export const dyed = ( strokes: readonly Stroke[], colour: number | undefined ): Stroke[] => colour === undefined ? [ ...strokes ] : strokes.map( ( k ) => k.cut ? k : { ...k, paint: [ [ colour, 1 ] ] } );

/** The head, about 1 long, its neck at ( 0, 0 ), looking along x, its brow toward y. */
function headOf( high: number, paints: DragonLook[ 'paints' ] ): Stroke[] {

	const h = high, deep: Omit<Stroke, 'line'> = { high: 0.5 * h, cut: true, swell: 'crest' };
	const mane: Array<[ Point, Point, number, 1 | - 1 ]> = [ [ [ 0.16, 0.16 ], [ - 0.62, 0.62 ], 0.1, 1 ], [ [ 0.1, 0.06 ], [ - 0.78, 0.34 ], 0.1, 1 ], [ [ 0.06, - 0.04 ], [ - 0.74, 0.04 ], 0.09, 1 ], [ [ 0.06, - 0.14 ], [ - 0.62, - 0.26 ], 0.09, - 1 ], [ [ 0.12, - 0.22 ], [ - 0.4, - 0.5 ], 0.08, - 1 ] ];
	return [
		// (the mane first: the head lies over it)
		...dyed( mane.map( ( [ a, b, r, way ] ) => curl( a, b, r, way, 0.075, { high: 0.62 * h } ) ), paints?.mane ),
		...dyed( [ { line: [ [ 0.24, 0.24 ], [ 0.05, 0.42 ], [ - 0.22, 0.52 ], [ - 0.44, 0.74 ] ], wide: [ 0.06, 0.05, 0.042, 0.018 ], high: 0.85 * h }, { line: [ [ - 0.06, 0.47 ], [ - 0.12, 0.64 ], [ - 0.06, 0.78 ] ], wide: [ 0.035, 0.03, 0.014 ], high: 0.8 * h } ], paints?.eye ),
		...dyed( [ { line: [ [ 0.2, - 0.12 ], [ 0.42, - 0.17 ], [ 0.66, - 0.24 ], [ 0.84, - 0.2 ], [ 0.95, - 0.27 ], [ 0.86, - 0.4 ], [ 0.6, - 0.42 ], [ 0.32, - 0.36 ], [ 0.12, - 0.26 ] ], filled: true, high: 0.8 * h, over: 0.09, lift: 0.3 } ], paints?.body ),
		// (the tongue between the jaws, the teeth over it)
		...dyed( [ { line: [ [ 0.35, - 0.12 ], [ 0.62, - 0.15 ], [ 0.8, - 0.1 ], [ 0.98, - 0.14 ] ], wide: [ 0.05, 0.05, 0.035, 0.01 ], high: 0.5 * h } ], paints?.fin ),
		...dyed( [ { line: [ [ - 0.02, - 0.2 ], [ - 0.06, 0.08 ], [ 0.1, 0.26 ], [ 0.3, 0.33 ], [ 0.48, 0.27 ], [ 0.62, 0.17 ], [ 0.78, 0.2 ], [ 0.92, 0.3 ], [ 1.07, 0.24 ], [ 1.08, 0.08 ], [ 0.94, - 0.01 ], [ 0.78, - 0.03 ], [ 0.6, - 0.04 ], [ 0.42, - 0.03 ], [ 0.3, - 0.12 ], [ 0.14, - 0.24 ] ], filled: true, high: h, over: 0.15, lift: 0.3 } ], paints?.body ),
		...dyed( [ ...[ 0.55, 0.66, 0.77, 0.88 ].map( ( x, k ): Stroke => ( { line: [ [ x, - 0.02 ], [ x + 0.025, - 0.02 ], [ x + 0.05, - 0.02 ], [ x + 0.022, k === 3 ? - 0.14 : - 0.1 ] ], straight: true, filled: true, high: 0.75 * h, over: 0.03 } ) ),
		...[ 0.6, 0.72, 0.83 ].map( ( x ): Stroke => ( { line: [ [ x, - 0.22 ], [ x + 0.05, - 0.21 ], [ x + 0.03, - 0.13 ] ], straight: true, filled: true, high: 0.75 * h, over: 0.03 } ) ) ], paints?.eye ),
		disc( 1.0, 0.2, 0.09, { high: 0.35 * h, on: true } ), disc( 0.98, 0.13, 0.03, { high: 0.5 * h, cut: true } ),
		disc( 0.43, 0.14, 0.095, { high: 0.25 * h, cut: true, swell: 'flat' } ), ...dyed( [ disc( 0.43, 0.14, 0.066, { high: 0.45 * h, on: true } ) ], paints?.eye ), disc( 0.45, 0.14, 0.022, { high: 0.3 * h, cut: true } ),
		// (brows like flames)
		...dyed( [ curl( [ 0.56, 0.24 ], [ 0.3, 0.36 ], 0.05, - 1, 0.045, { high: 0.45 * h, on: true } ), curl( [ 0.42, 0.29 ], [ 0.14, 0.44 ], 0.05, - 1, 0.04, { high: 0.4 * h, on: true } ) ], paints?.mane ),
		{ line: [ [ 0.24, 0.05 ], [ 0.34, - 0.06 ], [ 0.3, - 0.16 ] ], wide: 0.022, ...deep }, { line: [ [ 0.13, 0.06 ], [ 0.21, - 0.08 ], [ 0.17, - 0.2 ] ], wide: 0.022, ...deep }, { line: [ [ 0.66, 0.1 ], [ 0.8, 0.12 ], [ 0.9, 0.08 ] ], wide: 0.016, ...deep },
		...dyed( [ curl( [ 0.7, - 0.38 ], [ 0.55, - 0.62 ], 0.05, 1, 0.032, { high: 0.5 * h } ), curl( [ 0.55, - 0.4 ], [ 0.38, - 0.6 ], 0.05, 1, 0.032, { high: 0.5 * h } ), curl( [ 0.4, - 0.37 ], [ 0.22, - 0.56 ], 0.045, 1, 0.03, { high: 0.5 * h } ),
		{ line: [ [ 1.0, 0.16 ], [ 1.2, 0.3 ], [ 1.38, 0.2 ], [ 1.5, 0.36 ], [ 1.62, 0.34 ] ], wide: [ 0.03, 0.028, 0.024, 0.018, 0.008 ], high: 0.5 * h } ], paints?.mane ),
	];

}

/** A leg that leaves ( 0, 0 ) along x, about 1 long to its claws, bent at the knee toward y. */
function legOf( high: number, claws: number, paints: DragonLook[ 'paints' ] ): Stroke[] {

	const h = high, foot: Point = [ 0.98, - 0.08 ];
	return [
		// (hair behind the knee)
		...dyed( [ curl( [ 0.5, 0.26 ], [ 0.34, 0.62 ], 0.06, 1, 0.05, { high: 0.55 * h } ), curl( [ 0.56, 0.24 ], [ 0.52, 0.6 ], 0.05, 1, 0.045, { high: 0.55 * h } ) ], paints?.mane ),
		...dyed( Array.from( { length: claws }, ( _, k ): Stroke => {

			const a = - 1.15 + 2.5 * k / ( claws - 1 ), c = Math.cos( a ), s = Math.sin( a ), at = ( r: number, off: number ): Point => [ foot[ 0 ] + r * c - off * s, foot[ 1 ] + r * s + off * c ];
			return { line: [ at( 0.04, 0 ), at( 0.17, 0.035 ), at( 0.28, 0.01 ), at( 0.36, - 0.07 ) ], wide: [ 0.055, 0.05, 0.034, 0.006 ], high: 0.85 * h };

		} ), paints?.eye ),
		...dyed( [ { line: [ [ 0, 0 ], [ 0.26, 0.13 ], [ 0.5, 0.18 ], [ 0.74, 0.04 ], foot ], wide: [ 0.2, 0.17, 0.115, 0.085, 0.09 ], high: h } ], paints?.body ),
		{ line: [ [ 0.1, - 0.06 ], [ 0.3, 0.02 ], [ 0.46, 0.08 ] ], wide: 0.018, high: 0.4 * h, cut: true, swell: 'crest' },
	];

}

/** `spine`: from the neck to the tip of the tail. */
export function dragon( spine: readonly Point[], { thick, high, head = 5.2, claws = 5, back = 1, legs = [ [ 0.16, 1.1 ], [ 0.24, - 1.2 ], [ 0.6, 1.1 ], [ 0.68, - 1.2 ] ], scales = true, paints }: DragonLook ): Stroke[] {

	const { long, at } = pathOf( spine ), place = ( t: number ) => { const { p, way } = at( t ); return { p, a: way }; };
	/** half its breadth at a share of its length: a slim neck, full at the shoulder and the haunch, a thin tail */
	const half = ( t: number ) => thick * ( t < 0.2 ? 0.74 + 1.3 * t : t < 0.62 ? 1 : 1 - ( ( t - 0.62 ) / 0.38 ) ** 1.4 * 0.86 );
	const beside = ( t: number, off: number, on = 0 ): Point => { const { p, a } = place( t ); return [ p[ 0 ] + on * Math.cos( a ) - off * Math.sin( a ), p[ 1 ] + on * Math.sin( a ) + off * Math.cos( a ) ]; };
	const out: Stroke[] = [], leg = legOf( high / ( 4.4 * thick ), claws, paints );
	// the legs on the far side, the fin, the body, then what lies on it
	const limb = ( [ t, way, size = 1 ]: readonly [ number, number, number? ] ) => { const { p, a } = place( t ), s = Math.sign( way ); return laid( s > 0 ? leg : laid( leg, { flip: true, turn: Math.PI } ), { at: p, turn: a + way, size: 4.4 * thick * size } ); };
	legs.forEach( ( l, k ) => { if ( k % 2 ) out.push( ...limb( l ) ); } );
	const fins = Math.round( long / ( 0.62 * thick ) );
	for ( let k = 1; k < fins; k ++ ) {

		const t = k / fins, w = half( t );
		out.push( ...dyed( [ { line: [ beside( t, back * 0.7 * w, - 0.34 * thick ), beside( t, back * 1.2 * w, - 0.12 * thick ), beside( t, back * ( w + 0.42 * thick * ( 0.45 + 0.55 * w / thick ) ), 0.3 * thick ) ], wide: [ 0.2 * thick, 0.15 * thick, 0.03 * thick ], high: 0.6 * high } ], paints?.fin ) );

	}
	const steps = 40;
	out.push( ...dyed( [ { line: Array.from( { length: steps + 1 }, ( _, k ) => place( k / steps ).p ), wide: Array.from( { length: steps + 1 }, ( _, k ) => half( k / steps ) ), high, round: { deep: 0.12 * high, wide: 0.35 * thick } } ], paints?.body ) );
	if ( scales ) {

		const cut: Omit<Stroke, 'line'> = { high: 0.26 * high, cut: true, swell: 'crest', wide: 0.075 * thick };
		for ( let s = 0.5 * thick, row = 0; s < 0.94 * long; row ++ ) {

			const t = s / long, w = half( t ), r = 0.36 * w;
			// (scales on the back and the flank, broad plates on the belly)
			for ( let k = 0; k < 3; k ++ ) {

				const off = back * ( 0.78 * w - ( k + ( row % 2 ) * 0.5 ) * 0.56 * w );
				if ( Math.abs( off ) < 0.9 * w ) out.push( { line: [ beside( t, off - 0.27 * w, 0.02 * w ), beside( t, off - 0.17 * w, r * 0.8 ), beside( t, off, r ), beside( t, off + 0.17 * w, r * 0.8 ), beside( t, off + 0.27 * w, 0.02 * w ) ], ...cut } );

			}
			out.push( { line: [ beside( t, - back * 0.5 * w ), beside( t, - back * 0.98 * w, 0.16 * w ) ], ...cut } );
			s += 0.46 * w;

		}
		out.push( { line: Array.from( { length: 31 }, ( _, k ) => beside( 0.02 + 0.92 * k / 30, - back * 0.48 * half( 0.02 + 0.92 * k / 30 ) ) ), ...cut } );

	}
	legs.forEach( ( l, k ) => { if ( k % 2 === 0 ) out.push( ...limb( l ) ); } );
	// a tuft of flames at the end of the tail
	const { p: tip, a: goes } = place( 1 );
	for ( const [ turn, l ] of [ [ 0.75, 2 ], [ - 0.7, 1.9 ], [ 0.3, 2.6 ], [ - 0.2, 2.4 ] ] ) out.push( ...laid( dyed( [ curl( [ - 0.1, 0 ], [ 0.8, 0.1 * Math.sign( turn ) ], 0.12, turn > 0 ? 1 : - 1, 0.12, { high: 0.6 * high / ( l * thick ) }, 0.8 ) ], paints?.mane ), { at: tip, turn: goes + turn, size: l * thick } ) );
	const { p: neck, a: comes } = place( 0 );
	return [ ...out, ...laid( headOf( 1.25 * high / ( head * thick ), paints ), { at: neck, turn: back > 0 ? comes : comes + Math.PI, size: head * thick, flip: back > 0 } ) ];

}

/** A flame that licks up out of ( 0, 0 ) toward y, 1 high. */
export const flame = ( high: number ): Stroke[] => [ { line: [ [ 0, 0 ], [ - 0.16, 0.22 ], [ - 0.1, 0.45 ], [ - 0.2, 0.68 ], [ - 0.06, 1 ], [ - 0.02, 0.72 ], [ 0.12, 0.6 ], [ 0.08, 0.4 ], [ 0.2, 0.2 ] ], filled: true, high, over: 0.1, lift: 0.2 } ];

/** The pearl a dragon plays with, in its flames. */
export const pearl = ( r: number, high: number ): Stroke[] => [ ...[ 0.2, 0.9, 1.57, 2.24, 2.94 ].flatMap( ( a, k ) => laid( flame( 0.7 * high / ( 1.9 * r ) ), { at: [ 0.6 * r * Math.cos( a ), 0.6 * r * Math.sin( a ) ], turn: a - Math.PI / 2, size: ( k === 2 ? 2.3 : 1.7 ) * r } ) ), disc( 0, 0, r, { high, over: r, round: { deep: 0.1 * high, wide: 0.3 * r } } ) ];
