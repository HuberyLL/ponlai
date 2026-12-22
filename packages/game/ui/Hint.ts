import * as THREE from 'three/webgpu';
import { brief } from './CardContent.ts';
import { css, el, text } from './dom.ts';
import type { Focus } from './Focus.ts';
import type { UiShared } from './Shared.ts';
import type { Space } from './Space.ts';
import { Veil } from './Veil.ts';

// The words beside what the pointer is on: its name, and what it is doing.
//
// The words beside what the pointer is on (docs/design/ui.md, Pointing): the name and one line come
// with its light (Focus.ts), with no wait. They stand beside an islander's head and follow them;
// for anything else they go with the pointer. From one thing straight to the next they stay up and
// only say the other's, so a pointer crossing a wood carries one quiet name along instead of a name
// coming and going at every tree. What is selected has its card and needs no words here.

const IN = 70, OUT = 90;
const _p = new THREE.Vector3(), _q = new THREE.Vector3();

export class Hint {

	private readonly shared: UiShared;
	private readonly focus: Focus;
	private readonly space: Space;
	private readonly veil: Veil;
	private readonly body: HTMLElement;
	private readonly name: HTMLElement;
	private readonly line: HTMLElement;
	private shown = 0;
	private size = { of: '', w: 0, h: 0 };
	private readonly at = { x: 0, y: 0 };
	private last = 0;

	constructor( parent: Element, shared: UiShared, focus: Focus, space: Space ) {

		this.shared = shared;
		this.focus = focus;
		this.space = space;
		const root = el( 'div', 'pl-hint', parent );
		this.veil = new Veil( root, 'light' );
		this.body = el( 'div', 'body', root );
		this.name = el( 'div', 'name pl-title', this.body );
		this.line = el( 'div', 'line', this.body );

	}

	update( w: number, h: number ): void {

		const { hover, selected } = this.focus, now = this.shared.now, dt = Math.min( now - this.last, 100 );
		this.last = now;
		const words = hover !== null && hover.key !== selected?.key ? brief( this.shared, hover ) : null;
		this.shown = Math.min( Math.max( this.shown + ( words ? dt / IN : - dt / OUT ), 0 ), 1 );
		css( this.body, 'opacity', this.shown.toFixed( 3 ) );
		if ( hover && words ) {

			text( this.name, words.name );
			text( this.line, words.line );
			const of = `${ words.name }|${ words.line }`;
			if ( of !== this.size.of ) this.size = { of, w: this.body.offsetWidth, h: this.body.offsetHeight };
			const p = this.focus.pointerAt;
			if ( hover.kind === 'person' && this.shared.game.anchor( hover.id, _p ) ) {

				const tall = this.shared.game.figureHeight( hover.id );
				_p.y += tall * 0.92;
				if ( this.space.project( _p, _q ) ) Object.assign( this.at, { x: _q.x + this.space.pixelsPerMetre( _q.z ) * 0.36 + 10, y: _q.y - 6 } );

			} else if ( p ) Object.assign( this.at, { x: p.x / this.shared.k + 20, y: p.y / this.shared.k - this.size.h / 2 } );

		}
		const x = Math.min( Math.max( this.at.x, 24 ), w - this.size.w - 24 ), y = Math.min( Math.max( this.at.y, 80 ), h - this.size.h - 90 );
		css( this.body, 'transform', `translate(${ x.toFixed( 1 ) }px,${ y.toFixed( 1 ) }px)` );
		this.veil.set( x + 8, y + 6, x + this.size.w - 8, y + this.size.h - 6, this.shown );

	}

}
