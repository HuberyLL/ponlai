import * as THREE from 'three/webgpu';
import { isBuilt } from '../sim/buildings.ts';
import { buildingKind } from '../sim/registry.ts';
import { isRunning } from '../sim/supply.ts';
import type { BuildingState } from '../sim/types.ts';
import { supplyLook } from './data/supplies.ts';
import { css, el, flag } from './dom.ts';
import type { Focus } from './Focus.ts';
import { iconSvg } from './Icons.ts';
import type { UiShared } from './Shared.ts';
import type { Space } from './Space.ts';

// A building out of what it runs on: a quiet 缟 icon over it, in the alerts' place and size.
//
// A built building that runs on a supply (sim/supply.ts; a campfire on fuel) and holds none of it
// stands with an icon of the supply run out over it (data/supplies.ts `out`), in 缟 (docs/design/ui.md,
// Alerts): a fire out is the island's news, not someone in danger, so it takes the alerts' place and
// size (People.ts) but none of their colour, at all times while it is so, selected or not, until
// someone gives it some. A campfire just built is empty, so it shows at once. The events tell it as
// news when it happens (Events.ts).
//
// Rules: it reads the rules' state each frame and changes nothing; it is DOM over the canvas, placed
// on the screen at the point the camera sees (Space.ts `project`), so a paused frame's pixels never
// change for it.

// the icon's size on screen (interface px): a metre's worth of it, within the alerts' own sizes
// (People.ts ALERT); and how far over the building's top it stands (m)
const SIZE = { metre: 0.9, least: 17, most: 22 }, ABOVE = 0.35;
/** how long it takes to come and go (ms) */
const FADE = 280;

interface Shown { e: HTMLElement; alert: HTMLElement; top: THREE.Vector3 | null; seen: number; gone: number }

const _box = new THREE.Box3(), _p = new THREE.Vector3();

/** Whether a building is built, runs on a supply and holds none of it now: the supply, else null. */
export function outOf( b: BuildingState ): string | null {

	const runs = buildingKind( b.kind )?.runs;
	return runs && isBuilt( b ) && ! isRunning( b ) ? runs.supply : null;

}

export class Outages {

	private readonly root: HTMLElement;
	private readonly shared: UiShared;
	private readonly focus: Focus;
	private readonly space: Space;
	private readonly shown = new Map<string, Shown>();
	private frame = 0;

	constructor( parent: Element, shared: UiShared, focus: Focus, space: Space ) {

		this.root = el( 'div', 'pl-outages', parent );
		this.root.setAttribute( 'aria-hidden', 'true' );
		this.shared = shared;
		this.focus = focus;
		this.space = space;

	}

	/** A new simulation: none shown. */
	reset(): void {

		for ( const m of this.shown.values() ) m.e.remove();
		this.shown.clear();

	}

	/** Per frame, after the space was updated for the camera (People.update). */
	update( w: number, h: number ): void {

		const frame = ++ this.frame, now = this.shared.now;
		for ( const b of this.shared.game.sim.state.buildings ) {

			const supply = outOf( b );
			if ( supply === null ) continue;
			let m = this.shown.get( b.id );
			if ( m && m.gone > 0 ) {

				m.e.remove();
				m = undefined;

			}
			if ( ! m ) {

				const e = el( 'div', 'pl-outage', this.root ), alerts = el( 'div', 'pl-alerts pl-sh any news', e ), alert = el( 'span', 'alert', alerts );
				alert.appendChild( iconSvg( supplyLook( supply ).out, 24, 'pl-sh' ) );
				this.shown.set( b.id, m = { e, alert, top: this.topOf( b ), seen: frame, gone: 0 } );
				// (placed and laid first, at its size, so it fades in)
				this.place( m, w, h );
				void alert.offsetWidth;
				flag( alert, 'on', true );

			}
			m.seen = frame;
			m.top ??= this.topOf( b );
			this.place( m, w, h );

		}
		for ( const [ id, m ] of this.shown ) {

			if ( m.seen === frame ) continue;
			// given some: it fades where it stood, then leaves
			if ( m.gone === 0 ) {

				m.gone = now;
				flag( m.alert, 'on', false );
				flag( m.alert.parentElement!, 'any', false );

			} else if ( now - m.gone > FADE ) {

				m.e.remove();
				this.shown.delete( id );

			}

		}

	}

	// a little over the top of the building as drawn (it does not move: found once it is drawn)
	private topOf( b: BuildingState ): THREE.Vector3 | null {

		const box = this.focus.box( this.focus.subject( 'building', b.id ), _box );
		return box ? new THREE.Vector3( b.x, box.max.y + ABOVE, b.z ) : null;

	}

	private place( m: Shown, w: number, h: number ): void {

		if ( ! m.top || ! this.space.project( m.top, _p ) ) {

			css( m.e, 'visibility', 'hidden' );
			return;

		}
		const on = _p.x > - 40 && _p.x < w + 40 && _p.y > - 40 && _p.y < h + 40;
		css( m.e, 'visibility', on ? '' : 'hidden' );
		if ( ! on ) return;
		const size = Math.min( Math.max( this.space.pixelsPerMetre( _p.z ) * SIZE.metre, SIZE.least ), SIZE.most );
		css( m.e, 'transform', `translate(${ _p.x.toFixed( 1 ) }px,${ _p.y.toFixed( 1 ) }px)` );
		css( m.e, '--icon', `${ size.toFixed( 1 ) }px` );
		css( m.e, '--gap', '0px' );

	}

}
