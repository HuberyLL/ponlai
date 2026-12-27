// A stretch of film: takes one after another, each a shot on someone for so long.
//
// A reel is data too, so a scene is cut anew by changing a list. It is stepped by its own time, before the
// camera, and puts the take that belongs to it over whatever the camera plays. A take may leave out some of
// the scene, or show some of it again: `sceneAt` says where in the scene the reel is.
//
// `jars` says what is wrong with a cut, by the rules films are cut by, so that a viewer follows the people
// and never notices the cut:
// - Everyone keeps the way they look or go across the frame, and two keep their sides of it: the camera
//   stays on one side of the line between them (the 180-degree rule).
// - A cut from someone to the same one again shows them from another side or much larger or smaller; from
//   nearly the same place it looks like a fault of the film (the 30-degree rule).
import type { CameraSystem } from './CameraSystem.ts';
import type { Shot } from './Shot.ts';
import type { Showing } from './Showing.ts';
import type { Subject } from './Subject.ts';
import { wrap } from './Vec.ts';

/** A shot on the members of the cast by their names, for `long` seconds, from the scene's time `from` on
 * (without it the scene goes on from the take before). */
export interface Take { shot: Shot; on: readonly string[]; long: number; from?: number }

export class Reel {

	readonly long: number;
	private readonly camera: CameraSystem;
	private readonly cast: Readonly<Record<string, Subject>>;
	private readonly takes: readonly Take[];
	private on = - 1;
	private showing: Showing | null = null;

	constructor( camera: CameraSystem, cast: Readonly<Record<string, Subject>>, takes: readonly Take[] ) {

		this.camera = camera;
		this.cast = cast;
		this.takes = takes;
		this.long = takes.reduce( ( sum, t ) => sum + t.long, 0 );

	}

	/** The scene's time at the reel's `time` (s). */
	sceneAt( time: number ): number {

		let scene = 0, left = time;
		for ( const { from, long } of this.takes ) {

			scene = from ?? scene;
			if ( left < long - 1e-6 ) break;
			scene += long;
			left -= long;

		}
		return scene + Math.max( left, 0 );

	}

	/** Puts on the take of `time` (s from the reel's beginning); false once it is over. */
	step( time: number ): boolean {

		const { takes, camera, cast } = this;
		let i = 0, end = takes[ 0 ].long;
		while ( i < takes.length && time >= end - 1e-6 ) end += takes[ ++ i ]?.long ?? 0;
		if ( i === this.on ) return i < takes.length;
		const before = this.showing;
		this.on = i;
		this.showing = i < takes.length ? camera.show( takes[ i ].shot, takes[ i ].on.map( ( name ) => cast[ name ] ), { priority: 1 } ) : null;
		if ( before ) camera.end( before );
		return i < takes.length;

	}

	/** Takes it off. */
	end(): void {

		if ( this.showing ) this.camera.end( this.showing );
		this.showing = null;
		this.on = this.takes.length;

	}

}

/** What a frame shows, for `jars`: whom it is on, from where and how large, and where in it everyone stands
 * ( `x` from -1 to 1 ) and faces ( -1 to its left, 1 to its right ). */
export interface Shown { on: string; yaw: number; size: number; people: Readonly<Record<string, { x: number; faces: number; seen: boolean }>> }

const ALIKE = { yaw: 30 * Math.PI / 180, size: 1.5 };

/** What jars in a cut from one frame to the next, in words; nothing where the cut is clean. */
export function jars( a: Shown, b: Shown ): string[] {

	const out: string[] = [], both = Object.keys( a.people ).filter( ( n ) => a.people[ n ].seen && b.people[ n ]?.seen );
	for ( const n of both ) if ( a.people[ n ].faces * b.people[ n ].faces < - 0.09 ) out.push( `${ n } turns round in the frame` );
	for ( const n of both ) for ( const m of both ) if ( n < m && ( a.people[ n ].x - a.people[ m ].x ) * ( b.people[ n ].x - b.people[ m ].x ) < - 0.01 ) out.push( `${ n } and ${ m } change sides` );
	const larger = Math.max( a.size / b.size, b.size / a.size );
	if ( a.on === b.on && Math.abs( wrap( a.yaw - b.yaw ) ) < ALIKE.yaw && larger < ALIKE.size ) out.push( `${ a.on } again from nearly the same place` );
	return out;

}
