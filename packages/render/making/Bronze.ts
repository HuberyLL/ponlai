// The ornament of old bronzes and jades: bands that leave no place of a face bare. A ground of small square spirals, over
// it in a second height the parts of a beast's face, dragons that are one hook after another, blades that hang from a
// band, and grains that sprout, as they are cut in jade.
//
// Everything is drawn to fill a box `wide` and `high`, its middle at 0, and is low: it stands out by `up`, with edges as
// sharp as a founder's mould or a jade cutter's sand leaves them. Side by side the boxes run on round a vessel.
import { type Point, type Stroke, doubled, laid } from './Drawing.ts';
import { arc, disc, scroll } from './Motifs.ts';

export interface Relief {
	wide: number;
	high: number;
	/** how far it stands out, metres */
	up: number;
	/** half the width of its finest line, metres */
	line: number;
}

/** A ground of square spirals, each as large as `every` or a little more, every other one mirrored. */
export function thunder( { wide, high, up, line }: Relief, every: number ): Stroke[] {

	const across = Math.max( 1, Math.floor( wide / every ) ), rows = Math.max( 1, Math.floor( high / every ) ), w = wide / across, h = high / rows, step = 4 * line, turns = Math.max( 1, Math.floor( Math.min( w, h ) / 2 / step ) ), out: Stroke[] = [];
	for ( let j = 0; j < rows; j ++ ) for ( let i = 0; i < across; i ++ ) {

		const s = ( i + j ) % 2 ? - 1 : 1, x = ( i + 0.5 ) * w - wide / 2, y = ( j + 0.5 ) * h - high / 2, places: Point[] = [];
		for ( let k = 0; k < turns; k ++ ) {

			const a = w / 2 - step / 2 - k * step, b = h / 2 - step / 2 - k * step, c = Math.max( 0, a - step );
			places.push( [ - a, k ? b + step : b ], ...k ? [] : [ [ - a, b ] as Point ], [ - a, - b ], [ a, - b ], [ a, b ], [ - c, b ] );

		}
		const line_ = places.filter( ( p, k ) => k === 0 || p[ 0 ] !== places[ k - 1 ][ 0 ] || p[ 1 ] !== places[ k - 1 ][ 1 ] );
		out.push( { line: line_.map( ( [ u, v ] ): Point => [ x + s * u, y + s * v ] ), straight: true, wide: line, high: up, swell: 'flat', over: 0.7 * line } );

	}
	return out;

}

/** A broad line of a second height: it lies over the ground with a sharp rim, and a groove runs down its back. */
const limb = ( line: readonly Point[], wide: readonly number[], up: number, groove: number ): Stroke[] => [
	{ line, wide, high: up, swell: 'flat', lift: 0.75, round: { deep: 0.45 * up, wide: 1.6 * groove } },
	...groove > 0 ? [ { line, wide: wide.map( ( w ) => Math.min( groove, 0.36 * w ) ), high: 0.55 * up, cut: true, swell: 'round' as const } ] : [],
];
const scaled = ( strokes: readonly Stroke[], x: number, y = x ): Stroke[] => strokes.map( ( s ) => ( { ...s, line: s.line.map( ( [ a, b ] ): Point => [ a * x, b * y ] ) } ) );

/** The face of a beast from before, its body drawn out to both sides, and the ridge its two halves meet in. */
export function mask( { wide, high, up, line }: Relief ): Stroke[] {

	const H = high, W = wide / 2 / high, over = 1.9 * up, w = ( ...k: number[] ) => k.map( ( v ) => v * H ), far = ( x: number ) => 0.78 + ( W - 0.84 ) * x;
	const side = [
		// (the horn, that rolls in over the brow)
		...limb( scaled( [ { line: [ [ 0.1, 0.24 ], [ 0.17, 0.38 ], [ 0.38, 0.43 ], [ 0.62, 0.41 ], [ 0.74, 0.3 ], [ 0.68, 0.19 ], [ 0.55, 0.2 ], [ 0.53, 0.29 ] ], high: 0 } ], H )[ 0 ].line, w( 0.03, 0.062, 0.068, 0.062, 0.054, 0.045, 0.032, 0.014 ), over, line ),
		...limb( scaled( [ { line: [ [ 0.12, 0.13 ], [ 0.27, 0.2 ], [ 0.42, 0.17 ] ], high: 0 } ], H )[ 0 ].line, w( 0.018, 0.042, 0.012 ), over, line ),
		// (jaw and fang)
		...limb( scaled( [ { line: [ [ 0.07, - 0.21 ], [ 0.17, - 0.17 ], [ 0.26, - 0.24 ], [ 0.2, - 0.31 ] ], high: 0 } ], H )[ 0 ].line, w( 0.03, 0.045, 0.036, 0.012 ), over, line ),
		...limb( scaled( [ { line: [ [ 0.09, - 0.43 ], [ 0.3, - 0.42 ], [ 0.52, - 0.36 ], [ 0.6, - 0.21 ], [ 0.5, - 0.13 ], [ 0.41, - 0.2 ] ], high: 0 } ], H )[ 0 ].line, w( 0.02, 0.052, 0.062, 0.05, 0.038, 0.012 ), over, line ),
		// (the ear)
		...limb( scaled( [ { line: [ [ 0.66, 0.09 ], [ 0.75, 0.13 ], [ 0.77, 0.02 ], [ 0.69, - 0.03 ] ], high: 0 } ], H )[ 0 ].line, w( 0.018, 0.034, 0.03, 0.01 ), over, 0 ),
		// (the body, and the foot that stands under it)
		...W > 1.05 ? [
			...limb( [ [ 0.68, - 0.1 ], [ far( 0.2 ), - 0.06 ], [ far( 0.5 ), 0.08 ], [ far( 0.66 ), 0.29 ], [ far( 0.84 ), 0.4 ], [ far( 1 ), 0.31 ], [ far( 0.98 ), 0.16 ], [ far( 0.86 ), 0.18 ] ].map( ( [ x, y ] ): Point => [ x * H, y * H ] ), w( 0.02, 0.065, 0.072, 0.06, 0.05, 0.042, 0.03, 0.012 ), over, line ),
			...limb( [ [ far( 0.28 ), - 0.16 ], [ far( 0.42 ), - 0.26 ], [ far( 0.4 ), - 0.4 ], [ far( 0.66 ), - 0.42 ], [ far( 0.76 ), - 0.33 ] ].map( ( [ x, y ] ): Point => [ x * H, y * H ] ), w( 0.02, 0.05, 0.05, 0.036, 0.012 ), over, line ),
			...limb( [ [ far( 0.62 ), - 0.1 ], [ far( 0.8 ), - 0.03 ], [ far( 1 ), - 0.12 ], [ far( 0.98 ), - 0.3 ], [ far( 0.88 ), - 0.24 ] ].map( ( [ x, y ] ): Point => [ x * H, y * H ] ), w( 0.012, 0.045, 0.045, 0.03, 0.01 ), over, line ),
		] : [],
	];
	// (the eye: a slanting lid with the ball in it)
	const lid: Point[] = [ [ 0.2, - 0.06 ], [ 0.2, - 0.06 ], [ 0.29, 0.07 ], [ 0.43, 0.08 ], [ 0.58, 0.02 ], [ 0.58, 0.02 ], [ 0.46, - 0.08 ], [ 0.32, - 0.11 ] ];
	const eye: Stroke[] = [ { line: lid.map( ( [ x, y ] ): Point => [ x * H, y * H ] ), filled: true, high: 1.3 * up, swell: 'flat', lift: 0.8, round: { deep: 0.5 * up, wide: 1.6 * line } }, disc( 0.385 * H, - 0.005 * H, 0.078 * H, { high: 2.9 * up, over: 0.07 * H } ), { line: [ [ 0.355 * H, - 0.005 * H ], [ 0.415 * H, - 0.005 * H ] ], straight: true, wide: 0.7 * line, high: 0.7 * up, cut: true } ];
	return [ ...doubled( [ ...side, ...eye ] ), { line: [ [ 0, - 0.2 * H ], [ 0, 0.16 * H ], [ 0, 0.47 * H ] ], straight: true, wide: [ 0.05 * H, 0.034 * H, 0.05 * H ], high: 2.4 * up, swell: 'crest', lift: 0.5 } ];

}

/** Dragons that are no more than an eye and two hooks, one hanging into the next: a narrow band. */
export function hooks( { wide, high, up, line }: Relief, count: number ): Stroke[] {

	const one = wide / count, w = 0.13 * high;
	return Array.from( { length: count }, ( _, k ) => laid( [
		...limb( [ [ - 0.4 * one, - 0.1 * high ], [ - 0.42 * one, 0.24 * high ], [ - 0.25 * one, 0.36 * high ], [ - 0.02 * one, 0.18 * high ], [ 0.08 * one, - 0.16 * high ], [ 0.28 * one, - 0.36 * high ], [ 0.42 * one, - 0.22 * high ], [ 0.4 * one, 0.08 * high ] ], [ 0.35 * w, 0.8 * w, w, 1.05 * w, 1.05 * w, w, 0.8 * w, 0.3 * w ], up, line ),
		...limb( [ [ - 0.24 * one, 0.02 * high ], [ - 0.2 * one, - 0.28 * high ], [ - 0.04 * one, - 0.38 * high ] ], [ 0.3 * w, 0.72 * w, 0.25 * w ], up, 0 ),
		...limb( [ [ 0.24 * one, - 0.02 * high ], [ 0.2 * one, 0.28 * high ], [ 0.04 * one, 0.38 * high ] ], [ 0.3 * w, 0.72 * w, 0.25 * w ], up, 0 ),
		disc( 0, 0, 0.62 * w, { high: 1.5 * up } ),
	], { at: [ ( k + 0.5 ) * one - wide / 2, 0 ] } ) ).flat();

}

/** Leaves like blades side by side, their points down: a rim, and in it two scrolls that roll away from each other over a tongue. */
export function blades( { wide, high, up, line }: Relief, count: number ): Stroke[] {

	const w = wide / count, rim = ( k: number, y: number ): Point[] => [ [ - 0.47 * w * k, y ], [ - 0.4 * w * k, 0.1 * high ], [ - 0.2 * w * k, - 0.28 * high ], [ 0, - 0.48 * high * ( 1 + 0.25 * ( k - 1 ) ) ], [ 0, - 0.48 * high * ( 1 + 0.25 * ( k - 1 ) ) ], [ 0.2 * w * k, - 0.28 * high ], [ 0.4 * w * k, 0.1 * high ], [ 0.47 * w * k, y ] ];
	return Array.from( { length: count }, ( _, k ) => laid( [
		{ line: rim( 1, 0.5 * high ), wide: 1.3 * line, high: up, swell: 'flat' as const }, { line: rim( 0.68, 0.5 * high ), wide: 0.8 * line, high: 0.7 * up, swell: 'flat' as const },
		...doubled( [ { line: scroll( 0.135 * w, 0.3 * high, 0.115 * w, 0.02 * w, Math.PI, - 1.4 ), wide: 0.9 * line, high: up, swell: 'flat' } ] ),
		{ line: [ [ 0, 0.22 * high ], [ 0, - 0.02 * high ], [ 0, - 0.3 * high ] ], wide: [ 0.6 * line, 0.07 * w, 0.5 * line ], high: up, swell: 'round' as const },
	], { at: [ ( k + 0.5 ) * w - wide / 2, 0 ] } ) ).flat();

}

/** Grains that sprout: small beads in rows, each with the tail it was cut out of the ground with. */
export function grains( { wide, high, up, line }: Relief, every: number ): Stroke[] {

	const rows = Math.max( 1, Math.round( high / ( 0.87 * every ) ) ), across = Math.max( 1, Math.round( wide / every ) ), a = wide / across, b = high / rows;
	return Array.from( { length: rows }, ( _, j ) => Array.from( { length: across + j % 2 - 1 || 1 }, ( _, i ) => {

		const x = ( i + ( j % 2 ? 0.5 : 1 ) ) * a - wide / 2, y = ( j + 0.5 ) * b - high / 2, r = 0.27 * every;
		return [ { line: arc( x + 0.1 * r, y, 1.32 * r, 0.4, 2.7, 6 ).map( ( [ u, v ], k ): Point => [ u - 0.12 * r * k / 6, v + 0.1 * r * k / 6 ] ), wide: [ 1.3 * line, 1.2 * line, line, line, 0.9 * line, 0.7 * line, 0.4 * line ], high: 0.6 * up }, disc( x, y, r, { high: up } ) ];

	} ).flat() ).flat();

}

/** Clouds as threads, running on: an S that rolls in at both its ends, a hook off each of its bends. */
export function wisps( { wide, high, up, line }: Relief, count: number ): Stroke[] {

	const one = wide / count, r = 0.27 * high, w = Array.from( { length: 9 }, ( _, k ) => line * ( 0.75 + 0.65 * Math.sin( Math.PI * k / 8 ) ) );
	return Array.from( { length: count }, ( _, k ) => laid( [
		{ line: [ ...scroll( - 0.29 * one, 0.1 * high, r, 0.22 * r, - 0.3, 1.25 ).reverse(), [ 0, - 0.06 * high ], ...scroll( 0.29 * one, - 0.1 * high, r, 0.22 * r, Math.PI - 0.3, 1.25 ) ], wide: 1.1 * line, high: up, swell: 'round' as const },
		{ line: [ [ - 0.06 * one, - 0.02 * high ], [ - 0.03 * one, 0.3 * high ], [ 0.14 * one, 0.4 * high ], [ 0.3 * one, 0.3 * high ], [ 0.27 * one, 0.22 * high ] ], wide: w.slice( 2, 7 ), high: up, swell: 'round' as const },
		{ line: [ [ 0.06 * one, - 0.02 * high ], [ 0.03 * one, - 0.3 * high ], [ - 0.14 * one, - 0.4 * high ], [ - 0.3 * one, - 0.3 * high ], [ - 0.27 * one, - 0.22 * high ] ], wide: w.slice( 2, 7 ), high: up, swell: 'round' as const },
	], { at: [ ( k + 0.5 ) * one - wide / 2, 0 ] } ) ).flat();

}
