// The figure's joints and the lines between them, drawn over the picture on a sheet of their own: they are no part of the world, so nothing
// lights them and nothing hides them.
import * as THREE from 'three/webgpu';
import { viewFrom, type Sight } from '../../packages/world/index.ts';

/** how large a joint is, and how thick a line, pixels */
const DOT = 3, LINE = 1.6;

export class Joints {

	private readonly bones: THREE.Bone[] = [];
	private readonly sheet = document.createElement( 'canvas' );

	constructor( figure: THREE.Object3D ) {

		figure.traverse( ( o ) => { if ( ( o as THREE.Bone ).isBone ) this.bones.push( o as THREE.Bone ); } );
		this.sheet.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1;';
		document.getElementById( 'app' )!.append( this.sheet );

	}

	see( on: boolean ): void { this.sheet.style.display = on ? '' : 'none'; }

	/** `over`: the picture they lie on. */
	draw( { eye, turn, lift, angle }: Sight, over: HTMLCanvasElement ): void {

		const { sheet, bones } = this, wide = over.clientWidth, high = over.clientHeight, share = devicePixelRatio;
		if ( sheet.style.display === 'none' ) return;
		sheet.width = wide * share;
		sheet.height = high * share;
		const ink = sheet.getContext( '2d' )!, { clip: m } = viewFrom( eye, turn, lift, angle, wide, high ), p = new THREE.Vector3();
		const at = ( bone: THREE.Object3D ): [ number, number ] | null => {

			bone.getWorldPosition( p );
			const [ x, y, , w ] = [ 0, 1, 2, 3 ].map( ( r ) => m[ r ] * p.x + m[ r + 4 ] * p.y + m[ r + 8 ] * p.z + m[ r + 12 ] );
			return w > 0 ? [ ( x / w + 1 ) / 2 * wide, ( 1 - y / w ) / 2 * high ] : null;

		};
		ink.setTransform( share, 0, 0, share, 0, 0 );
		ink.lineWidth = LINE;
		ink.strokeStyle = '#ffd23c';
		ink.beginPath();
		for ( const bone of bones ) {

			const from = ( bone.parent as THREE.Bone | null )?.isBone ? at( bone.parent! ) : null, to = at( bone );
			if ( from && to ) { ink.moveTo( ...from ); ink.lineTo( ...to ); }

		}
		ink.stroke();
		ink.fillStyle = '#f0331f';
		for ( const bone of bones ) { const to = at( bone ); if ( to ) { ink.beginPath(); ink.arc( ...to, DOT, 0, 7 ); ink.fill(); } }

	}

}
