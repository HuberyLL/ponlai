// People on the ground of the world ( packages/world/guests/People.ts ), to look at them in its light: `world.html?people=p05,p08`. They stand side by side before the eye that first sees them and
// look at it. `people=p05:sit`: in a posture ( render/people/Poses.ts ). `stand=x,z`: where the middle of them stands instead; `face=degrees`: which way they look, 0 north, clockwise. `moves`: they stand as people stand ( packages/motion ), not as their
// files have them; `moves=walk`, or another of the library's ways to go: each goes round in a ring from there.
import * as THREE from 'three/webgpu';
import { loadMotions, rigOf } from '../../packages/figure/index.ts';
import { Performer, type Intent, type MotionChoice, type Rig } from '../../packages/motion/index.ts';
import type { Kit } from '../../packages/render/detail/index.ts';
import { pose, posed, readPerson, readShared, type PersonFile, type Pose, type SharedFile } from '../../packages/render/index.ts';
import type { Treads } from './Heard.ts';
import { People, type Guest, type Moment, type OpenWorld } from '../../packages/world/index.ts';

/** how far before the eye they stand, how far apart, and how wide the ring is that they go, metres */
const BEFORE = 4.7, APART = 1.15, RING = 1.6;

interface Asked { at: number[] | null; face: number | null; moves: string | null }
interface Mover { rig: Rig; performer: Performer; gone: number; pace: number; planted: boolean[] }

class Folk extends People implements Treads {

	/** where feet came down in this picture, for what is heard of them */
	treads: [ number, number, number ][] = [];

	private readonly groups: THREE.Group[];
	private readonly movers: Mover[];
	/** where each stood first; none: nowhere yet */
	private from: { x: number; z: number; turn: number }[] = [];

	/** `motions`: what each moves by */
	constructor( kit: Kit, private readonly world: OpenWorld, shared: SharedFile, files: readonly PersonFile[], private readonly asked: Asked, motions: readonly MotionChoice[], poses: readonly Pose[] ) {

		super( kit, world, shared, files );
		const bodies = files.map( ( file, k ) => {

			const body = this.person( k );
			pose( body, poses[ k ], file.numbers.height );
			return body;

		} );
		this.movers = motions.map( ( motion, k ) => {

			const rig = rigOf( bodies[ k ], shared, files[ k ] ), performer = new Performer( motion, rig.body ), way = asked.moves;
			return { rig, performer, gone: 0, pace: way ? performer.paceOf( way ) : 0, planted: [ true, true ] };

		} );
		this.groups = bodies.map( ( body ) => {

			const group = new THREE.Group();
			group.add( body );
			body.visible = false;
			return group;

		} );

	}

	/** They stay where the eye first saw them. */
	override find( moment: Moment ): void {

		this.treads = [];
		if ( this.from.length === 0 ) this.place( moment );
		// ( near the eye the ground comes more finely than from afar: who stands goes with it )
		this.from.forEach( ( { x, z }, k ) => {

			if ( this.movers[ k ] ) this.go( this.movers[ k ], k, moment.step );
			else this.groups[ k ].position.y = this.world.tiles.highAt( x, z ) ?? this.groups[ k ].position.y;

		} );
		super.find( moment );

	}

	private go( mover: Mover, k: number, step: number ): void {

		const { performer, rig, pace } = mover, group = this.groups[ k ], { x: x0, z: z0, turn } = this.from[ k ], ground = ( x: number, z: number ): number => this.world.tiles.highAt( x, z ) ?? 0, way = this.asked.moves || 'free';
		// ( a ring to their left that begins where they stand )
		const intent: Intent = { way, by: way, to: pace ? null : { x: x0, z: z0, turn }, where: ( ahead, out ) => {

			const a = ( mover.gone + ahead ) * pace / RING;
			out[ 0 ] = x0 + RING * ( Math.sin( turn ) * Math.sin( a ) + Math.cos( turn ) * ( 1 - Math.cos( a ) ) );
			out[ 1 ] = z0 + RING * ( Math.cos( turn ) * Math.sin( a ) - Math.sin( turn ) * ( 1 - Math.cos( a ) ) );

		} };
		mover.gone += step;
		performer.step( step, intent, ground );
		const { shown } = performer;
		rig.pose( shown );
		group.position.set( shown.place.x, shown.height, shown.place.z );
		group.rotation.y = shown.place.turn;
		performer.feet.planted.forEach( ( on, f ) => { if ( on && ! mover.planted[ f ] ) this.treads.push( [ shown.place.x, shown.height, shown.place.z ] ); mover.planted[ f ] = on; } );

	}

	private place( { still: { eye, toward } }: Moment ): void {

		const { at, face } = this.asked, flat = Math.hypot( toward[ 0 ], toward[ 2 ] ) || 1, [ x, z ] = [ toward[ 0 ] / flat, toward[ 2 ] / flat ], middle = at ?? [ eye[ 0 ] + x * BEFORE, eye[ 2 ] + z * BEFORE ];
		const looks = face === null ? Math.atan2( - x, - z ) : Math.PI - face * Math.PI / 180, [ aside, on ] = [ Math.cos( looks ), - Math.sin( looks ) ];
		const lie = this.groups.map( ( _, k ) => ( k - ( this.groups.length - 1 ) / 2 ) * APART ).map( ( far ): [ number, number ] => [ middle[ 0 ] + aside * far, middle[ 1 ] + on * far ] ), high = lie.map( ( [ a, b ] ) => this.world.tiles.highAt( a, b ) );
		if ( high.some( ( h ) => h === null || h === undefined ) ) return;
		this.from = lie.map( ( [ a, b ] ) => ( { x: a, z: b, turn: looks } ) );
		this.groups.forEach( ( group, k ) => {

			const [ px, pz ] = lie[ k ];
			group.position.set( px, high[ k ]!, pz );
			group.rotation.y = looks;
			group.children[ 0 ].visible = true;
			this.movers[ k ]?.performer.put( this.from[ k ], 'free', ( 0.35 + k * 0.618 ) % 1, null, ( a, b ) => this.world.tiles.highAt( a, b ) ?? 0 );

		} );
	}

}

export async function folk( kit: Kit, world: OpenWorld, query: URLSearchParams ): Promise<Guest> {

	const who = query.get( 'people' )!.split( ',' ).map( posed ), [ shared, ...files ] = await Promise.all( [ readShared(), ...who.map( ( one ) => readPerson( one.who ) ) ] ), face = query.get( 'face' ), moves = query.get( 'moves' );
	const motions = moves === null ? [] : await Promise.all( files.map( ( file ) => loadMotions( file.numbers.sex === 'man' ? 'male' : 'female' ) ) );
	return new Folk( kit, world, shared, files, { at: query.get( 'stand' )?.split( ',' ).map( Number ) ?? null, face: face === null ? null : Number( face ), moves }, motions, who.map( ( one ) => one.as ) );

}
