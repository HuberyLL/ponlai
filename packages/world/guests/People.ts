// People in the world: a set of persons ( render/people/Drawn.ts ) as its guest. Whoever puts them there asks for each once ( `person` ), sets that group where
// they stand and poses its bones, before each picture; what hangs from them falls by the pictures' own clock.
import * as THREE from 'three/webgpu';
import type { ComputePass, GpuBuffer, GpuTexture, Kit, RenderPass } from '../../render/detail/index.ts';
import { DrawnPeople, type Changes, type Drawing, type PersonFile, type SharedFile, type Unfinished } from '../../render/index.ts';
import type { Vec } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import rained from '../rain/rained.wgsl?raw';
import type { OpenWorld } from '../World.ts';
import body from './body.wgsl?raw';
import comb from './comb.wgsl?raw';
import { CAST_DEPTH, GUEST, GUESTS, type Combed, type Guest, type Moment, type Rod } from './Guest.ts';

/** what they are to the light ( render/light/common.wgsl ): solid, moved by no wind, and each part a body's own */
const SOLID = 8 + 64, KINDS = { skin: 1 << 17, eyes: 1 << 18, hair: 1 << 19, worn: 1 << 20 };
/** what the gloss of each turns back straight on, over what the light counts as 1 ( gloss.wgsl ); hair has none such, and what is worn tells its own */
const SHINES = { skin: 0.028 / 0.0674, eyes: 0.025 / 0.0674, hair: 0, worn: 0.022 / 0.0674 };
/** how far past the joints a body reaches with its flesh, its hair and its clothes, metres */
const ROUND = 0.3;

/** a body as rods from one joint to another, how thick they are in somebody of 1.7 m, metres, and how far they go on: to the next joint, 1, or past it */
const RODS: readonly ( readonly [ string, string, number, number ] )[] = [
	[ 'neck', 'head', 0.09, 2.2 ], [ 'spine', 'chest', 0.14, 1.6 ], [ 'hips', 'spine', 0.15, 1 ],
	...[ 'left', 'right' ].flatMap( ( s ) => ( [ [ 'UpperArm', 'LowerArm', 0.045, 1 ], [ 'LowerArm', 'Hand', 0.035, 1.35 ], [ 'UpperLeg', 'LowerLeg', 0.075, 1 ], [ 'LowerLeg', 'Foot', 0.05, 1 ], [ 'Foot', 'Toes', 0.04, 1.2 ] ] as const ).map( ( [ a, b, thick, on ] ) => [ s + a, s + b, thick, on ] as const ) ),
];

export class People implements Guest, Drawing {

	private readonly drawn: DrawnPeople;
	private readonly of: readonly number[];
	private weather: { frame: GpuBuffer; roofs: GpuTexture } | Record<string, never> = {};

	/** `files`: everybody there is; `making`: they are being made ( DrawnPeople ) */
	constructor( kit: Kit, world: OpenWorld, shared: SharedFile, files: readonly PersonFile[], making?: Unfinished ) {

		const known = ( part: keyof typeof KINDS ): number => world.around?.known( SOLID | KINDS[ part ], 1, SHINES[ part ] ) ?? 0;
		this.of = [ known( 'skin' ), known( 'eyes' ), known( 'hair' ), known( 'worn' ) ];
		this.drawn = new DrawnPeople( kit, { tells: [ frame, rained, GUEST, body ].join( '\n' ), binds: () => this.weather, whats: this.of as [ number, number, number, number ], targets: GUESTS.targets, depth: GUESTS.depth, castDepth: CAST_DEPTH }, shared, files, making );

	}

	/** One of them, at the world's origin, looking along z, until their group is set elsewhere. `gaze`: where their eyes look, a direction in their own space. */
	person( index: number, gaze?: Vec ): THREE.Group { return this.drawn.person( index, gaze ); }

	/** Brings one of them who is being made up to what their file now holds. */
	change( index: number, what: Changes, gaze?: Vec, bends?: Float32Array ): void { this.drawn.change( index, what, gaze, bends ); }

	find( { step, view, toward, turn, frame, roofs }: Moment ): void {

		this.weather = { frame, roofs };
		this.drawn.pass( step );
		this.drawn.find( { eye: view.eye, clip: view.clip, near: view.near, focal: view.focal, toward, turn } );

	}

	stand( pass: RenderPass ): void { this.drawn.stand( pass ); }

	comb( pass: ComputePass, { width, height, moves, rests, colours, facing, bodies }: Combed ): void { this.drawn.comb( pass, comb, { moves, rests, colours, facing, bodies }, width, height ); }

	// ( they keep numbers for two maps, a fine one and a wide one; each map is sent off before the next is told of, so the far ones may take the same )
	cast( pass: RenderPass, map: { toClip: GpuBuffer; flat: number; k: number } ): void { this.drawn.cast( pass, { ...map, k: map.k % 2 } ); }

	bulk(): readonly { rods: readonly Rod[]; of: readonly number[] }[] {

		return this.drawn.there.map( ( k ) => {

			const joints = this.drawn.joints( k ), { names, height } = this.drawn.body( k ), tall = height / 1.7, at = ( name: string ): THREE.Vector3 => joints[ names.indexOf( name ) ];
			return { of: this.of, rods: RODS.map( ( [ from, to, thick, on ] ) => {

				const a = at( from ), b = at( to );
				return { a: a.toArray(), b: a.clone().lerp( b, on ).toArray(), thick: thick * tall };

			} ) };

		} );

	}

	round(): readonly { at: Vec; far: number }[] {

		return this.drawn.there.map( ( k ) => {

			const box = new THREE.Box3().setFromPoints( this.drawn.joints( k ) ), at = box.getCenter( new THREE.Vector3() );
			return { at: at.toArray(), far: box.getSize( new THREE.Vector3() ).length() / 2 + ROUND };

		} );

	}

	destroy(): void { this.drawn.destroy(); }

}
