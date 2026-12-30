// The colour step's numbers from the light alone: how high the sun stands, how open the sky is, how bright it is.
//
// Each kind of light was brought to the look that was chosen for it; between two of them the numbers lie
// between theirs, so no moment jumps, and no weather is named.
//
// The exposure follows the sky's brightness as a camera's does: under one kind of light the sky's mean
// times the exposure is nearly one number ( mean ). What is brighter or darker than that is taken back by
// a share of it ( follow ), so a dark hour stays darker than a bright one. A lens opens no wider than `most`, so a
// night without a cloud stays black.
import { along, lens, step } from './Hours.ts';

type Three = readonly [ number, number, number ];
/**
 * The last word on a picture as a screen shows it ( grade.wgsl `printed` ): what makes one whole of it, whatever stands in it. A clear day is
 * grey and teal like an old painting on silk, a low sun gold over brown, the dusk rose over violet, a closed sky silver, a night ink.
 */
interface Print {
	/** the colour that the darks and the lights lean to: 1 1 1 is none */
	darks: Three;
	lights: Three;
	/** how much of all colours is left, and beside that of a blue */
	chroma: number;
	blues: number;
	/** how much harder the print is, about which brightness, and how bright its black is */
	print: number;
	about: number;
	foot: number;
	/** how much more light the darks are given, as from a lamp held up before them: rock in the shade shows that it is rock */
	fill: number;
	/** 1: the contrast bends what is dark instead of cutting it off, and the light that the darks are given is white. With 0 a low sun's shade has nothing left but its red */
	soft: number;
}
/** What a place has of its own in how it is shown, on top of its light: each number times that of the light, `ev` in stops beside it. `open`: how far, 0 to 1, a closed sky is shown as an open one is: a grey day's cold and pale print would take the colour out of dust. */
export interface Lean { darks: Three; lights: Three; wb: Three; chroma: number; blues: number; print: number; fill: number; /** and by how much the black is brighter */ foot: number; /** in its stead */ soft: number; ev: number; open: number }
export const NO_LEAN: Lean = { darks: [ 1, 1, 1 ], lights: [ 1, 1, 1 ], wb: [ 1, 1, 1 ], chroma: 1, blues: 1, print: 1, fill: 1, foot: 0, soft: 0, ev: 0, open: 0 };
/** Between several, each by its share: all together 1. */
export function leaning( of: readonly ( readonly [ Lean, number ] )[] ): Lean {

	const sum = ( one: ( lean: Lean ) => number ): number => of.reduce( ( s, [ lean, share ] ) => s + share * one( lean ), 0 ), three = ( name: 'darks' | 'lights' | 'wb' ): Three => [ sum( ( l ) => l[ name ][ 0 ] ), sum( ( l ) => l[ name ][ 1 ] ), sum( ( l ) => l[ name ][ 2 ] ) ];
	return { darks: three( 'darks' ), lights: three( 'lights' ), wb: three( 'wb' ), chroma: sum( ( l ) => l.chroma ), blues: sum( ( l ) => l.blues ), print: sum( ( l ) => l.print ), fill: sum( ( l ) => l.fill ), foot: sum( ( l ) => l.foot ), soft: sum( ( l ) => l.soft ), ev: sum( ( l ) => l.ev ), open: sum( ( l ) => l.open ) };

}
/** What grade.wgsl does with a picture. */
export interface Grade extends Print {
	/** stops */
	ev: number;
	/** the balance of the colours */
	wb: Three;
	/** the share of light that the lens scatters */
	bloom: number;
	/** green goes this share of the way to blue where there is blue; red falls this share further behind it. Greys stay. */
	cyan: number;
	deep: number;
	/** how far a bright colour pales */
	pale: number;
	con: number;
	/** the eye at night: what is dim sinks further */
	dusk: number;
	/** the balance of what is dim at night, which the eye sees blue whatever its colour. What is bright keeps its own colour by the share `own`, from one brightness to another, and the sooner the more colour it has ( keen ). */
	rods: Three;
	own: number;
	from: number;
	to: number;
	keen: number;
	/** how far a low sun's yellows turn to orange */
	gold: number;
}
/**
 * `gives`: of what a sky would need beyond `most` it gets this share all the same, so the darkest storm is dark but not black.
 * `hard`: how many times harder the print is where there is light enough for it: a storm is as dark as it is to be already.
 * `grey`: the balance of the colours, on top of the other, where there is not: a storm is greyer than a grey day
 */
interface Light extends Grade { mean: number; follow: number; most: number; least: number; gives: number; hard: number; grey: Three }
export interface Tone extends Light {
	/** the share of the night in it; and in its exposure, which goes over to the great moon's light sooner */
	night: number;
	moonlit: number;
	/** how many stops wider than at night the lens stands (Hours.ts, `lens`) */
	wide: number;
	/** how open the sky is, for the night's exposure */
	bare: number;
}

/** The white of the finished picture, whatever the light. */
export const WHITE = [ 0.965, 0.965, 0.962 ] as const;
const PLAIN: Light = { mean: 1, follow: 0.75, most: 9, least: - 20, gives: 0, hard: 1, grey: [ 1, 1, 1 ], ev: 3, wb: [ 1, 1, 1 ], bloom: 0.05, cyan: 0, deep: 0, pale: 0, con: 1, dusk: 1, rods: [ 1, 1, 1 ], own: 0, from: 0.16, to: 1.55, keen: 0, gold: 0, darks: [ 0.95, 1.02, 1.03 ], lights: [ 1.05, 1.03, 0.94 ], chroma: 0.76, blues: 0.55, print: 1.2, about: 0.56, foot: 0.012, fill: 0.4, soft: 0 };
const CLEAR: Light = { ...PLAIN, mean: 0.75, ev: 2.62, wb: [ 0.892, 1.014, 1.126 ], deep: 0.107, con: 1.076 };
const BROKEN: Light = { ...PLAIN, mean: 0.68, ev: 2.72, wb: [ 0.61, 1, 1.24 ], cyan: 0.09, pale: 0.06, con: 1.09 };
// The light under a closed sky differs little from place to place: a harder print ( dusk ) gives it back its lights and darks, the whites
// nearly without colour, the dark lumps a grey blue.
const CLOSED: Light = { ...PLAIN, darks: [ 0.97, 1.01, 1.03 ], lights: [ 1.01, 1.01, 0.98 ], chroma: 0.55, blues: 0.7, print: 1.1, about: 0.55, fill: 1.7, most: 3.4, gives: 0.65, hard: 1.1, grey: [ 1.3, 1, 0.93 ], mean: 0.44, ev: 2.6, wb: [ 0.43, 0.932, 1.65 ], cyan: 0.14, deep: 0.02, pale: 0.11, con: 1.067, dusk: 1.3 };
// a closed sky with a low sun, whose light comes in under it or colours its lumps
const EVENING: Light = { ...CLOSED, darks: [ 0.99, 0.99, 1.04 ], lights: [ 1.07, 1, 0.92 ], chroma: 0.8, blues: 0.75, mean: 0.96, ev: 2.99, wb: [ 0.62, 0.95, 1.5 ], cyan: 0.08, pale: 0.038, dusk: 1.05, gold: 0.35 };
// broken clouds and a low sun
const LOW: Light = { ...PLAIN, darks: [ 0.98, 1.01, 1 ], lights: [ 1.13, 1.02, 0.84 ], chroma: 0.92, blues: 0.5, mean: 0.55, ev: 2.6, wb: [ 0.9, 1.01, 1.06 ], cyan: 0.18, deep: 0.04, con: 1.05, gold: 0.15, print: 1.28 };
// an open sky with the sun six to nine degrees up; and on the horizon
const GOLD: Light = { ...PLAIN, darks: [ 0.96, 1, 1.02 ], lights: [ 1.15, 1.01, 0.79 ], chroma: 0.94, blues: 0.45, about: 0.5, mean: 0.42, ev: 3.05, wb: [ 1.35, 1, 0.86 ], deep: 0.34, pale: 0, con: 1.13, gold: 0.26, print: 1.32 };
const SET: Light = { ...PLAIN, darks: [ 0.97, 0.98, 1.06 ], lights: [ 1.17, 0.98, 0.86 ], chroma: 0.98, blues: 0.65, about: 0.5, most: 7, mean: 0.42, ev: 4.1, wb: [ 1.18, 1, 1.58 ], deep: 0.2, pale: 0.08, con: 1.13, gold: 0.28, print: 1.28 };
// the whole world goes violet for a minute
const DUSK: Light = { ...PLAIN, darks: [ 0.96, 0.98, 1.07 ], lights: [ 1.13, 0.96, 1 ], chroma: 0.78, blues: 0.85, about: 0.5, mean: 0.27, ev: 6.75, wb: [ 2.3, 1, 4.9 ], cyan: 0.12, deep: 0.12, con: 1.12, gold: 0.1, follow: 0.95, most: 10.6, print: 1.28 };
const DIM: Light = { ...CLOSED, darks: [ 0.95, 0.99, 1.1 ], lights: [ 1.02, 0.99, 1.04 ], chroma: 0.8, blues: 0.9, most: 13.5, hard: 1, grey: PLAIN.grey, mean: 0.26, ev: 7.9, wb: [ 0.76, 0.85, 1.85 ], cyan: 0.12, deep: 0.1, pale: 0.1, dusk: 1 };
// every night, lit by the great moon, by coloured light or by nothing: under an open sky the lens stays nearly as it is, a little
// wider where the moon is behind it, and only under a closed one does it open further; what is dim is deep blue, what is bright has its own colour
const NIGHT: Light = { ...PLAIN, darks: [ 0.92, 1.02, 1.1 ], lights: [ 0.98, 1.02, 1.04 ], chroma: 0.84, blues: 0.9, print: 1.12, about: 0.4, foot: 0.008, fill: 0.3, mean: 0.15, most: 6.5, least: 4.4, ev: 4.4, rods: [ 0.44, 1, 1.6 ], own: 0.85, to: 1.1, keen: 22, pale: 0.045, con: 0.98, dusk: 1.08, bloom: 0.1 };
// the same under a closed sky: no disc and no bright rim in it, so its even blue has to be brighter, and it is a calmer one. A storm is darker still, and the lens opens for it
const SHUT: Light = { ...NIGHT, mean: 0.15, follow: 1, most: 13, rods: [ 0.46, 1, 1.6 ] };
// how far a lens opens at most, by the sun's height: a little further than under the plain sky of that hour. Thick cloud with a strip of light under it stays dark, and the strip stays light
const HOUR = [ [ - 5, 12 ], [ - 3.5, 8.2 ], [ - 2.4, 7.3 ], [ 0, 5.8 ], [ 1, 5.3 ], [ 3.5, 4.6 ], [ 7, 4.1 ], [ 9, 3.8 ], [ 17, 3.65 ] ] as const;
// and under a closed one, through which so much less comes the lower the sun stands
const UNDER = [ [ - 4, 14.4 ], [ - 2, 10 ], [ 0, 8 ], [ 3.5, 6.4 ], [ 7, 5.6 ], [ 14, 4.9 ], [ 34, 4.2 ], [ 52, 4 ] ] as const;

/** Between two kinds of light: colours by their ratio, the rest evenly. */
function mix<T extends Grade>( a: T, b: T, f: number ): T {

	const out: Record<string, unknown> = {}, p = a as unknown as Record<string, number | Three>, q = b as unknown as Record<string, number | Three>;
	for ( const k in p ) {

		const x = p[ k ], y = q[ k ];
		out[ k ] = typeof x === 'number' ? x * ( 1 - f ) + ( y as number ) * f : x.map( ( v, c ) => Math.exp( Math.log( v ) * ( 1 - f ) + Math.log( ( y as Three )[ c ] ) * f ) );

	}
	return out as unknown as T;

}

/** `high`: of the sun, degrees; `open`: 0 a closed grey sky, 1 a clear one. */
export function tone( high: number, open: number ): Tone {

	const clear = step( 0.55, 0.95, open ), day = mix( mix( CLOSED, BROKEN, step( 0, 0.25, open ) ), CLEAR, clear ), late = mix( DUSK, SET, step( - 3.6, 0.4, high ) );
	const free = mix( late, mix( mix( LOW, day, step( 17, 36, high ) ), mix( GOLD, day, step( 8, 17, high ) ), clear ), step( 1, 9 - 2 * clear, high ) );
	free.most = Math.min( free.most, along( HOUR, high ) );
	// under a closed sky a low sun only means that less comes through, until the dusk colours it; a storm stays dark: no lens opens that far
	const shut = mix( mix( DIM, EVENING, step( - 4, 4.5, high ) ), CLOSED, step( 5, 14, high ) ), all = mix( shut, free, Math.max( step( 0, 0.12, open ), step( 17, 36, high ) ) );
	const shutBy = step( 0, 0.12, open );
	all.most = along( UNDER, high ) * ( 1 - shutBy ) + Math.min( all.most, along( HOUR, high ) ) * shutBy;
	return { ...all, night: step( - 5, - 12, high ), moonlit: step( - 5, - 9.5, high ), wide: lens( high ), bare: step( 0, 0.3, open ), least: high < - 4 ? 8 - 12 * step( - 6, - 4, high ) : all.least };

}

function set( { mean, follow, most, least, gives, hard, grey, ...grade }: Light, bright: number ): Grade {

	const has = Math.max( bright * 2 ** grade.ev, 1e-6 ), needs = grade.ev - follow * Math.log2( has / mean );
	const ev = Math.max( needs > most ? most + ( needs - most ) * gives : needs, least ), light = step( 0.2, 0.36, bright * 2 ** ev );
	const [ r, g, b ] = grade.wb.map( ( v, c ) => v * grey[ c ] ** ( 1 - light ) );
	return { ...grade, ev, wb: [ r, g, b ], dusk: grade.dusk * ( 1 + ( hard - 1 ) * light ), fill: grade.fill * ( 0.5 + 0.5 * light ) };

}

/** no place gives the darks more light than this: beyond it they would be grey */
const FILLED = 1.8;
/** The colour step of a light in a place that leans so. */
export function leant( grade: Grade, lean: Lean ): Grade {

	const by = ( a: Three, b: Three ): Three => [ a[ 0 ] * b[ 0 ], a[ 1 ] * b[ 1 ], a[ 2 ] * b[ 2 ] ];
	return { ...grade, darks: by( grade.darks, lean.darks ), lights: by( grade.lights, lean.lights ), wb: by( grade.wb, lean.wb ), chroma: grade.chroma * lean.chroma, blues: grade.blues * lean.blues, print: grade.print * lean.print, fill: Math.min( grade.fill * lean.fill, Math.max( grade.fill, FILLED ) ), foot: grade.foot + lean.foot, soft: lean.soft, ev: grade.ev + lean.ev };

}

/** The colour step with the exposure that suits a sky; `bright`: the mean of its light, where a white card in the open is 1. */
export function exposed( { night, moonlit, wide, bare, ...light }: Tone, bright: number ): Grade {

	const day = set( light, bright );
	if ( night <= 0 ) return day;
	// the dusk's violet is gone before the lens has closed again; the eye's change to the night's blue comes between the two, so the last red glow ends softly. The night's own
	// exposure is that of its lights before `lens` made them fainter
	const dark = set( mix( SHUT, NIGHT, bare ), bright * 2 ** wide ), eye = mix( day, dark, night ** 0.7 );
	return { ...mix( day, dark, night ** 0.3 ), ev: day.ev + ( dark.ev + wide - day.ev ) * moonlit, rods: eye.rods, own: eye.own, keen: eye.keen, from: eye.from, to: eye.to, dusk: eye.dusk };

}
