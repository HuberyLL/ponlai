import * as THREE from 'three/webgpu';
import type { Mark } from '../sim/types.ts';
import { css, el, flag } from './dom.ts';
import type { Focus } from './Focus.ts';
import { iconSvg } from './Icons.ts';
import type { UiShared } from './Shared.ts';
import type { Space } from './Space.ts';
import { wayIcon } from './data/ways.ts';

// The player's marks in the world: a small icon of the way of taking standing over each marked thing.
//
// The player's marks (sim/marks.ts: the resources the islanders are asked to take) stand in the
// world (docs/design/ui.md, Marks): over each marked resource, a small icon of its way of taking
// (data/ways.ts), in 缟 with the mist shadow, its foot on what is marked, so it reads from the game
// camera as that thing's. A patch is marked whole and carries one icon, over the clump that was
// pointed at and, once that is cut, over the nearest of it still to be taken. Its foot stands three
// quarters of the way up what is marked (the box it stands in, Focus.standing, from the ground), at
// most ANCHOR m: on a shrub's leaves and a stone's top, which the box's top rises clear of, and on a
// tree or a clump low on its trunk, which from the game camera lies within the crown on screen while
// the crown's top may be out of the frame. It is sized from its place on screen within limits, as
// what stands in the world is, and it is quiet: no motion but a fade as a mark comes and goes, so
// many marks at once stay calm. Over what is selected or pointed at it is lit (精白), as the thing
// is (a patch, by any of its clumps). A thing marked for two ways shows both, side by side.
//
// Rules: it reads the rules' list of marks each frame and changes nothing; it is DOM over the canvas,
// placed on the screen at the point the camera sees (Space.ts `project`), so a paused frame's pixels
// never change for it.

// the icon's size on screen (interface px): a metre's worth of it, within these
const SIZE = { metre: 0.7, least: 15, most: 22 };
// the highest its foot stands over the ground (m), and the share of the thing's height below that
const ANCHOR = 1.5, SHARE = 0.75;
/** how long a mark takes to come and go (ms) */
const FADE = 260;

interface Shown { e: HTMLElement; subject: string; at: string; ways: string[]; seen: number; gone: number; foot: THREE.Vector3 | null }

const _p = new THREE.Vector3();

export class Marks {

	private readonly root: HTMLElement;
	private readonly shared: UiShared;
	private readonly focus: Focus;
	private readonly space: Space;
	private readonly shown = new Map<string, Shown>();
	private frame = 0;

	constructor( parent: Element, shared: UiShared, focus: Focus, space: Space ) {

		this.root = el( 'div', 'pl-marks', parent );
		this.root.setAttribute( 'aria-hidden', 'true' );
		this.shared = shared;
		this.focus = focus;
		this.space = space;

	}

	/** A new simulation: no marks shown. */
	reset(): void {

		for ( const m of this.shown.values() ) m.e.remove();
		this.shown.clear();

	}

	/** Per frame, after the space was updated for the camera (People.update). */
	update( w: number, h: number ): void {

		const shared = this.shared, sim = shared.game.sim, frame = ++ this.frame, now = shared.now;
		// the ways each place is marked for, in the order marked
		const ways = new Map<string, { list: string[]; at: string }>();
		for ( const m of sim.state.systems.marks.list ) {

			let marked = ways.get( m.place );
			if ( ! marked ) ways.set( m.place, marked = { list: [], at: this.standsAt( m ) } );
			marked.list.push( m.action );

		}
		for ( const [ place, { list, at } ] of ways ) {

			let m = this.shown.get( place );
			if ( m && m.gone > 0 ) {

				m.e.remove();
				m = undefined;

			}
			if ( ! m || m.at !== at || m.ways.join() !== list.join() ) {

				if ( m ) m.e.remove();
				const e = el( 'div', 'mark pl-sh', this.root );
				for ( const way of list ) e.appendChild( iconSvg( wayIcon( way ), 24 ) );
				this.shown.set( place, m = { e, subject: this.focus.subject( 'resource', place ).key, at, ways: list, seen: frame, gone: 0, foot: this.footOf( at ) } );
				// (laid first, so it fades in)
				void e.offsetWidth;
				flag( e, 'on', true );

			}
			m.seen = frame;
			this.place( m, w, h );

		}
		for ( const [ place, m ] of this.shown ) {

			if ( m.seen === frame ) continue;
			// gone: it fades where it stood, then leaves
			if ( m.gone === 0 ) {

				m.gone = now;
				flag( m.e, 'on', false );

			} else if ( now - m.gone > FADE ) {

				m.e.remove();
				this.shown.delete( place );

			}

		}

	}

	// the resource of what is marked that its icon stands on (the header)
	private standsAt( { place, left }: Mark ): string {

		if ( ! left || left.length === 0 || left.includes( place ) ) return place;
		const { resources } = this.shared.game.sim, from = resources.get( place )!;
		const far = ( id: string ) => { const r = resources.get( id )!; return Math.hypot( r.x - from.x, r.z - from.z ); };
		return left.reduce( ( a, b ) => far( b ) < far( a ) ? b : a );

	}

	// where its foot stands on that (the header; the land's resources do not move: found once)
	private footOf( at: string ): THREE.Vector3 | null {

		const r = this.shared.game.sim.resources.get( at ), box = r ? this.focus.standing( r.id ) : null;
		return r && box ? new THREE.Vector3( r.x, box.min.y + Math.min( ( box.max.y - box.min.y ) * SHARE, ANCHOR ), r.z ) : null;

	}

	// over the top of what is marked, at its size on screen
	private place( m: Shown, w: number, h: number ): void {

		const focus = this.focus;
		if ( ! m.foot || ! this.space.project( m.foot, _p ) ) {

			css( m.e, 'visibility', 'hidden' );
			return;

		}
		const size = Math.min( Math.max( this.space.pixelsPerMetre( _p.z ) * SIZE.metre, SIZE.least ), SIZE.most );
		const on = _p.x > - 40 && _p.x < w + 40 && _p.y > - 40 && _p.y < h + 40;
		css( m.e, 'visibility', on ? '' : 'hidden' );
		if ( ! on ) return;
		css( m.e, 'transform', `translate(${ _p.x.toFixed( 1 ) }px,${ _p.y.toFixed( 1 ) }px)` );
		css( m.e, '--icon', `${ size.toFixed( 1 ) }px` );
		flag( m.e, 'lit', focus.selected?.key === m.subject || focus.hover?.key === m.subject );

	}

}
