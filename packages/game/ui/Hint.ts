import * as THREE from 'three/webgpu';
import { brief } from './CardContent.ts';
import { css, el, text } from './dom.ts';
import type { Focus } from './Focus.ts';
import type { UiShared } from './Shared.ts';
import type { Space } from './Space.ts';
import { Veil } from './Veil.ts';

// The words beside what the pointer rests on: its name, and what it is doing.
//
// The words beside what the pointer rests on (docs/design/ui.md, Pointing): the light answers at once
// (Focus.ts); the name and one line come after DELAY, so a pointer on its way across reads nothing.
// They stand beside an islander's head and follow them, or stay at the point of a tree or a stone
// that was pointed at. What is selected has its card and needs no words here.

const DELAY = 300, IN = 140, OUT = 90;
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _box = new THREE.Box3();

export class Hint {

	private readonly shared: UiShared;
	private readonly focus: Focus;
	private readonly space: Space;
	private readonly veil: Veil;
	private readonly body: HTMLElement;
	private readonly name: HTMLElement;
	private readonly line: HTMLElement;
	private key = '';
	private shown = 0;
	private size = { of: '', w: 0, h: 0 };
	private readonly held = new THREE.Vector3();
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

		const { hover, since, selected } = this.focus, now = this.shared.now, dt = Math.min( now - this.last, 100 );
		this.last = now;
		const on = hover !== null && hover.key !== selected?.key && now - since >= DELAY, words = on ? brief( this.shared, hover ) : null;
		// one thing's words go before another's come
		if ( on && words && hover.key !== this.key && this.shown === 0 ) {

			this.key = hover.key;
			const box = this.focus.box( hover, _box ), p = this.focus.pointerAt;
			if ( box && p ) this.space.unproject( p.x / this.shared.k, p.y / this.shared.k, this.space.depth( box.getCenter( _p ) ), this.held );

		}
		const mine = on && hover.key === this.key && words !== null;
		this.shown = Math.min( Math.max( this.shown + ( mine ? dt / IN : - dt / OUT ), 0 ), 1 );
		css( this.body, 'opacity', this.shown.toFixed( 3 ) );
		if ( mine ) {

			text( this.name, words.name );
			text( this.line, words.line );
			const of = `${ words.name }|${ words.line }`;
			if ( of !== this.size.of ) this.size = { of, w: this.body.offsetWidth, h: this.body.offsetHeight };
			if ( hover.kind === 'person' && this.shared.game.anchor( hover.id, _p ) ) {

				const tall = this.shared.game.figureHeight( hover.id );
				_p.y += tall * 0.92;
				if ( this.space.project( _p, _q ) ) Object.assign( this.at, { x: _q.x + this.space.pixelsPerMetre( _q.z ) * 0.36 + 10, y: _q.y - 6 } );

			} else if ( this.space.project( this.held, _q ) ) Object.assign( this.at, { x: _q.x + 20, y: _q.y - this.size.h / 2 } );

		}
		if ( this.shown === 0 ) this.key = '';
		const x = Math.min( Math.max( this.at.x, 24 ), w - this.size.w - 24 ), y = Math.min( Math.max( this.at.y, 80 ), h - this.size.h - 90 );
		css( this.body, 'transform', `translate(${ x.toFixed( 1 ) }px,${ y.toFixed( 1 ) }px)` );
		this.veil.set( x + 8, y + 6, x + this.size.w - 8, y + this.size.h - 6, this.shown );

	}

}
