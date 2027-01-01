// What an energy is: how it looks and how it moves, once for all shapes that hold it. A handful of numbers; where it is
// (Shape.ts), and when and how fast it comes and goes (Course.ts), is said elsewhere.
import type { Vec } from '../light/Directions.ts';
import type { Release } from './Happening.ts';

export interface Energy {
	/** which element it is, where that has a way of its own to be drawn (elements/); without: threads of light */
	of?: string;
	/** its colour where it is hottest and where it is coolest, 1 the most of each */
	hot: Vec;
	cool: Vec;
	/** how brightly all of it lights what is round it when it is full: how bright a white card is that faces it a metre off */
	gives: number;
	/** how much of what is behind it hides, by how bright it is and over `gives`: soot, which is what shines in a flame, lets as much less through as it sends out (Kirchhoff, 1860), and before a bright sky a flame is seen by that alone; without: it is light and nothing else */
	hides?: number;
	/** how far eddies draw it aside, over what they do to smoke; or how far it is torn to and fro, as lightning is, over how long an arc of it is */
	curls: number;
	/** how much the small ones tear at it, over what they do to smoke: little, and it folds like silk */
	frays?: number;
	torn?: number;
	/** how many skeins one torn arc and its branches have */
	forks?: number;
	/** how long one thread of it is drawn out, how long a bit of it is seen, and how long until it has cooled to a third, seconds */
	long: number;
	lives: number;
	cools: number;
	/** how fast it runs along a shape a metre large, and faster along a larger one, and how fast it comes off it, metres a second, and how fast it then rises more and more, metres a second each second */
	runs: number;
	lifts?: number;
	rises?: number;
	/** half how broad a skein of its threads is, and a thread, metres; and what part of the skeins are veils */
	broad: number;
	fine: number;
	veils?: number;
	/** how many skeins there are, when it is full */
	skeins?: number;
	/** from how far off it comes in to a shape a metre large, metres, how long that takes, seconds, and how far it turns round on its way, radians a second */
	reach?: number;
	arrives?: number;
	whirls?: number;
	/** how fast it is thrown when all of it is let go within a second, metres a second; and what part of that is along the shape, not off it */
	throws?: number;
	fling?: number;
	/** how long it goes along with a shape that moves, seconds; without: always */
	clings?: number;
	/** bits of it that fly off, each its own way: as long as it stays (`leaves: 'stays'`), or as it goes */
	sparks?: readonly Release[];
}

/** One that is as another, but for what is said. */
export const like = <T extends Energy>( energy: T, more: Partial<T> ): T => ( { ...energy, ...more } );

/** An element with a way of its own to be drawn: `own` are the numbers its drawer reads, and of those of an energy it gives the ones that mean something for it. The others are such that it gives no light and stands still. */
export const element = <T extends object>( of: string, own: T & Partial<Energy> ): Energy & T => ( { of, hot: [ 0, 0, 0 ], cool: [ 0, 0, 0 ], gives: 0, curls: 0, long: 0.5, lives: 0.6, cools: 0.3, runs: 0, broad: 0.1, fine: 1e-3, ...own } );
