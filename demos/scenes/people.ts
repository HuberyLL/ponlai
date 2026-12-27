// People on level ground (packages/render/people/): their skin, eyes, hair and what they wear, from
// near enough to count the lashes to as far as the game's camera stands.
//
// They stand in a row, turned toward the sun of the afternoon, so that nobody stands in another's
// shade and a face has the light a portrait has: from ahead and to one side. Each has their own
// views, whose places come from the person's own file: the eyes stand where they stand (in another
// posture, `who=p05:sit`, only the views of the whole row and of a whole body frame them). The files are
// not in git; the scene says so where they are missing.
import * as THREE from 'three/webgpu';
import { People, pose, posed, readPerson, readShared, type PersonFile, type Pose, type RenderParts, type SharedFile } from '../../packages/render/index.ts';
import type { SceneView, TestScene, Triple } from './TestScene.ts';
import { groundDisc, surface } from './TestScene.ts';

const GROUND = 2, SAND: Triple = [ 0.42, 0.35, 0.26 ], APART = 1.1, LINE = 6;
/** who stands there, unless the address names others (`who`), when their files are there */
const WHO = [ 'p05', 'p08', 'mo1', 'fa1', 'gm3', 'ow74', 'cg8' ];

let shared: SharedFile | null = null;
let persons: PersonFile[] = [], postures: Pose[] = [];
const views: SceneView[] = [];

/** how far round from the south the row looks, toward the west */
const FACING = 40 * Math.PI / 180;
/** From the row's own frame, along x and looking along z, into the world. */
const turned = ( [ x, y, z ]: Triple ): Triple => [ x * Math.cos( FACING ) + z * Math.sin( FACING ), y, z * Math.cos( FACING ) - x * Math.sin( FACING ) ];
const seen = ( name: string, eye: Triple, target: Triple, fov: number ): SceneView => ( { name, eye: turned( eye ), target: turned( target ), fov } );

const placeOf = ( k: number ): number => ( k - ( persons.length - 1 ) / 2 ) * APART;

/** The middle of the nails on a person's left hand, or on their left foot. */
function nailsOf( person: PersonFile, foot: boolean ): Triple {

	const nail = shared!.array( 'nail', 'int8' ), place = shared!.array( 'place', 'float32' ), at = person.array( 'position', 'uint16' ), { lo, size } = person.numbers.box, sum = [ 0, 0, 0 ];
	let count = 0;
	for ( let i = 0; i * 4 < nail.length; i ++ ) {

		const p = lo.map( ( v, k ) => v + at[ i * 3 + k ] / 65535 * size[ k ] );
		if ( nail[ i * 4 + 2 ] === 0 || place[ i * 3 ] < 0 || ( p[ 1 ] < 0.2 ) !== foot ) continue;
		p.forEach( ( v, k ) => sum[ k ] += v );
		count ++;

	}
	const [ x, y, z ] = sum.map( ( v ) => v / Math.max( count, 1 ) );
	return [ x, y, z ];

}

/** Views round the k-th person, as a portrait's camera stands: `turn` from straight ahead toward
 * their left, `up` over the level (degrees), `away` from what it looks at (m): well over the one
 * metre in front of the camera where nothing is drawn. */
function viewsOf( k: number, person: PersonFile ): SceneView[] {

	const { numbers } = person, hand = nailsOf( person, false ), foot = nailsOf( person, true );
	const [ a, b ] = numbers.eye.centre, x = placeOf( k ), face: Triple = [ x + ( a[ 0 ] + b[ 0 ] ) / 2, GROUND + ( a[ 1 ] + b[ 1 ] ) / 2 - 0.024, ( a[ 2 ] + b[ 2 ] ) / 2 - 0.05 ];
	const facing = Math.atan2( numbers.ahead[ 0 ], numbers.ahead[ 2 ] ) * 180 / Math.PI;
	const from = ( target: Triple, turn: number, up: number, away: number ): Triple => {

		const t = turn * Math.PI / 180, u = up * Math.PI / 180;
		return [ target[ 0 ] + away * Math.sin( t ) * Math.cos( u ), target[ 1 ] + away * Math.sin( u ), target[ 2 ] + away * Math.cos( t ) * Math.cos( u ) ];

	};
	const view = ( name: string, target: Triple, turn: number, up: number, away: number, fov: number ): SceneView => seen( `${ numbers.name }-${ name }`, from( target, turn, up, away ), target, fov );
	const middle: Triple = [ x, GROUND + numbers.height * 0.5, 0 ];
	return [
		view( 'front', face, facing, 0, 1.45, 15.8 ), view( 'quarter', face, facing + 38, 1, 1.45, 15.8 ), view( 'side', face, facing + 82, 1, 1.45, 15.8 ), view( 'rear', face, facing + 200, 4, 1.45, 15.8 ),
		view( 'eyes', [ face[ 0 ], face[ 1 ] + 0.024, face[ 2 ] + 0.03 ], facing + 6, 2, 1.5, 4.6 ), view( 'half', [ x, GROUND + numbers.height * 0.80, 0.02 ], 14, 3, 2.4, 17 ), view( 'body', middle, 22, 3, 4.7, 24.5 ), view( 'back', middle, 205, 3, 4.7, 24.5 ),
		view( 'hand', [ x + hand[ 0 ], GROUND + hand[ 1 ] + 0.055, hand[ 2 ] - 0.02 ], 62, 8, 1.5, 9.5 ), view( 'foot', [ x + foot[ 0 ] - 0.01, GROUND + 0.035, foot[ 2 ] - 0.075 ], 38, 38, 1.5, 13.2 ),
	];

}

export const people: TestScene = {
	name: 'people',
	about: 'people from near and far: skin, eyes, hair and what they wear, in every light',
	ground: { kind: 'land', height: GROUND, albedo: SAND },
	moving: 2.4,
	async load( who ) {

		shared = await readShared();
		const asked = ( who.length ? who : WHO ).map( posed ), read = await Promise.allSettled( asked.map( ( one ) => readPerson( one.who ) ) );
		persons = read.flatMap( ( r ) => r.status === 'fulfilled' ? [ r.value ] : [] );
		postures = asked.flatMap( ( { as }, k ) => read[ k ].status === 'fulfilled' ? [ as ] : [] );
		if ( persons.length === 0 ) throw new Error( 'scenes: no person in public/people/' );
		const wide = Math.max( persons.length * APART, 2 );
		views.length = 0;
		views.push( seen( 'row', [ 0, GROUND + 1.35, wide * 1.35 + 0.6 ], [ 0, GROUND + 0.86, 0 ], 30 ) );
		// (and side by side, six at a time, from far off, so that nobody is drawn larger: a line fills a picture of 16 to 9)
		for ( let from = 0; from < persons.length; from += LINE ) {

			const last = Math.min( from + LINE, persons.length ) - 1, middle = ( placeOf( from ) + placeOf( last ) ) / 2, broad = Math.max( ( last - from + 1 ) * APART, 2 ) + 0.3;
			views.push( seen( `line-${ from / LINE + 1 }`, [ middle, GROUND + 1.2, broad * 9 / 32 / Math.tan( 6 * Math.PI / 180 ) ], [ middle, GROUND + 0.92, 0 ], 12 ) );

		}
		// (from where a game's camera stands: near, and well back)
		for ( const [ name, away ] of [ [ 'game-near', 7 ], [ 'game', 16 ], [ 'game-far', 34 ] ] as const ) views.push( seen( name, [ away * 0.42, GROUND + away * 0.62, away * 0.66 ], [ 0, GROUND + 0.8, 0 ], 27 ) );
		persons.forEach( ( p, k ) => views.push( ...viewsOf( k, p ) ) );

	},
	build( _render: RenderParts ) {

		const ground = groundDisc( GROUND, surface( 'ground', SAND ) ), all = new People( shared!, persons ), row = new THREE.Group();
		row.name = 'people';
		persons.forEach( ( _, k ) => {

			const one = all.person( k );
			one.position.set( ...turned( [ placeOf( k ), GROUND, 0 ] ) );
			one.rotation.y = FACING;
			pose( one, postures[ k ], persons[ k ].numbers.height );
			row.add( one );

		} );
		// (they cast into the shadow map of what moves, which is read only where the sun's map reaches)
		const last = placeOf( persons.length - 1 ), room = new THREE.Box3();
		for ( const x of [ - last, last ] ) for ( const y of [ GROUND, GROUND + this.moving! ] ) room.expandByPoint( new THREE.Vector3( ...turned( [ x, y, 0 ] ) ) );
		return { objects: [ ground, row ], casters: room.expandByVector( new THREE.Vector3( 1, 0, 1 ) ) };

	},
	views,
	times: [
		{ name: 'clear-afternoon', query: 'weather=clear&hour=15' },
		{ name: 'clear-noon', query: 'weather=clear&preset=noon' },
		{ name: 'clear-low-sun', query: 'weather=clear&hour=17' },
		{ name: 'overcast', query: 'weather=overcast&hour=13' },
		{ name: 'clear-night', query: 'weather=clear&preset=midnight' },
	],
	readings: [],
};
