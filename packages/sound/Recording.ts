// A recording, and how loud it is. Recordings come as loud as whoever made them liked; a sound is as loud as its list says ( Sound.ts ), so each
// is measured as it comes in, and no file has to be made right by hand.
import { decibels, powerOf } from './Sound.ts';

/** how long the pieces are that it is measured in, seconds */
export const BIT = 0.05;
/** pieces so far under the loudest one are its silence and its dying away, and do not count, decibels */
const COUNTS = 12;
const SILENT = - 120;
/** so much of one is weighed at a time, samples of a track: a long one at once would hold up a picture */
const SLICE = 24000;

export interface Loudness {
	/** seconds */
	long: number;
	/** how loud it is on the whole, as an ear weighs it, decibels under the loudest a file can hold */
	level: number;
	/** and each of its pieces over that */
	course: Float32Array;
}
/** `sounds`: what the speakers play. */
export interface Recording extends Loudness { sounds: unknown }

/** One of the two filters that make a meter hear as an ear does ( ITU-R BS.1770: what the head does to high notes, and how little low ones count ), for any rate. */
function weigher( rate: number ): ( v: number ) => number {

	const stage = ( b: readonly number[], a: readonly number[] ): ( ( x: number ) => number ) => {

		let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
		return ( x ) => { const y = b[ 0 ] * x + b[ 1 ] * x1 + b[ 2 ] * x2 - a[ 0 ] * y1 - a[ 1 ] * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };

	}, k1 = Math.tan( Math.PI * 1681.97 / rate ), high = 10 ** ( 3.99984 / 20 ), some = high ** 0.499666, d1 = 1 + k1 / 0.707175 + k1 * k1, k2 = Math.tan( Math.PI * 38.1355 / rate ), d2 = 1 + k2 / 0.500327 + k2 * k2;
	const head = stage( [ ( high + some * k1 / 0.707175 + k1 * k1 ) / d1, 2 * ( k1 * k1 - high ) / d1, ( high - some * k1 / 0.707175 + k1 * k1 ) / d1 ], [ 2 * ( k1 * k1 - 1 ) / d1, ( 1 - k1 / 0.707175 + k1 * k1 ) / d1 ] );
	const low = stage( [ 1, - 2, 1 ], [ 2 * ( k2 * k2 - 1 ) / d2, ( 1 - k2 / 0.500327 + k2 * k2 ) / d2 ] );
	return ( v ) => low( head( v ) );

}

/** How loud a recording is, by its tracks; it stops after each slice, for whoever has to let something else come first. */
export function* weighs( tracks: readonly Float32Array[], rate: number ): Generator<void, Loudness> {

	const each = Math.round( BIT * rate ), long = tracks[ 0 ].length, many = Math.max( 1, Math.ceil( long / each ) ), power = new Float64Array( many );
	for ( const track of tracks ) {

		const weight = weigher( rate );
		for ( let from = 0; from < long; from += SLICE ) {

			for ( let i = from; i < Math.min( long, from + SLICE ); i ++ ) power[ Math.floor( i / each ) ] += weight( track[ i ] ) ** 2 / each / tracks.length;
			yield;

		}

	}
	const most = power.reduce( ( a, b ) => Math.max( a, b ), 0 ), counts = power.filter( ( p ) => p > most * powerOf( - COUNTS ) ), level = counts.length ? decibels( counts.reduce( ( a, b ) => a + b, 0 ) / counts.length ) : SILENT;
	return { long: long / rate, level, course: Float32Array.from( power, ( p ) => Math.max( SILENT, decibels( p ) - level ) ) };

}

/** The same at once. */
export function loudnessOf( tracks: readonly Float32Array[], rate: number ): Loudness {

	const on = weighs( tracks, rate );
	for ( ;; ) { const { done, value } = on.next(); if ( done ) return value; }

}

/** How loud it is at a second of it, over how loud it is on the whole. */
export const loudAt = ( { course }: Loudness, second: number ): number => course[ Math.floor( second / BIT ) ] ?? SILENT;
