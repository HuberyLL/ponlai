import * as THREE from 'three/webgpu';
import { CROWN_DRAG, REFERENCE_SPEED, WIND_LEVELS, highlight, meanLean, shared, stemAxis, type PlantInstance, type PlantInstances } from '../../render/index.ts';
import type { IslandParts } from '../IslandStages.ts';
import type { Outline } from '../things/Drawn.ts';
import { culmClump, resourceId, type Resource } from './Resources.ts';

// What the pointer meets of the island's resources, and what the highlight draws for them.
//
// The plants and the stones as the game's pointer and highlight (render's post/Highlight.ts) take
// them, by the resources of the roster (Resources.ts): a plant's resource is the one its foot names
// (a bamboo clump's culms together), an outcrop's the stones it still has, each as it stands at its
// size now (ResourceView.ts).
// - `copies`: the highlight's copies of one resource or of several at once (a patch:
//   ResourcePatches.ts). The plants of one kind are a few instanced draws whatever their number
//   (PlantInstances.ts `list`), so a grove of hundreds of culms costs the draws of one clump.
//   `samples` gives one copy of every draw a highlight may need, to compile ahead.
// - `hit`: how far along a ray the first of a resource's plants lies, by the plant's shape: round
//   its stem's axis as it leans and bows (`stemAxis`) and as the mean wind bends it (Deform.ts
//   `meanLean`: a grown culm's top stands a metre and more downwind on a fair day), as far as its
//   kind's CROWN says at each share of its height, at least GRACE. A box or an ellipsoid round a
//   whole clump would not do: its culms lean metres out, so most of what it holds is air, and the
//   pointer would light a clump well away from it. An outcrop is hit by its box, which it fills.
// - `box`: the world box it stands in, whatever the wind: room on every side for the bend of the
//   strongest wind, so it holds as the wind changes.

export interface Copies {
	meshes: THREE.Mesh[];
	box: THREE.Box3;
}

/** What the game points at the resources through (see the header), by `resourcePointing`. */
export interface ResourcePointing {
	/** the world box a resource stands in now; empty when nothing of it does */
	box( resource: Resource ): THREE.Box3;
	/** how far along a ray (m) it first meets a resource as it stands, `box` its box, or null */
	hit( resource: Resource, box: THREE.Box3, ray: THREE.Ray ): number | null;
	/** the copies slot `slot` of the highlight draws of resources of one kind (one, or a patch's),
	 * and the box they stand in; null when nothing of them stands */
	copies( slot: number, resources: readonly Resource[] ): Copies | null;
	/** one copy of every draw the highlight may make of the resources, to build its pipelines ahead */
	samples(): THREE.Mesh[];
}

/** The pointing at the island's resources. */
export function resourcePointing( parts: Parts ): ResourcePointing {

	return {
		box: ( resource ) => resourceBox( parts, resource ),
		hit: ( resource, box, ray ) => resourceHit( parts, resource, box, ray ),
		copies: ( slot, resources ) => resourceCopies( parts, slot, resources ),
		samples: () => resourceSamples( parts ),
	};

}

type Parts = Pick<IslandParts, 'bamboo' | 'pines' | 'things' | 'shrubs' | 'resources'>;

// Each kind's crown as the pointer meets it: at shares of the stem's height, how far it reaches out
// from the axis, a share of the plant's `reach` (PlantInstances.ts). Between two shares the stem is
// taken as straight, so a stem that bows has one every fifth of its height or so: a palm's bare trunk
// taken as one piece strays from the drawn one by twice GRACE. A thing gives its own (things/Drawn.ts
// `outline`), or is met by its stem alone.
const STEM: Outline = [ [ 0, 0 ], [ 1, 0 ] ];
const CROWN: Readonly<Record<string, Outline>> = {
	bamboo: [ [ 0, 0 ], [ 0.2, 0 ], [ 0.4, 0 ], [ 0.55, 0 ], [ 0.65, 0.45 ], [ 0.85, 0.5 ], [ 1, 0.2 ] ],
	pine: [ [ 0, 0.5 ], [ 0.15, 0.75 ], [ 1, 0 ] ],
	shrub: [ [ 0, 0.5 ], [ 0.5, 0.7 ], [ 1, 0.3 ] ],
};
// the least a stem is met by (m): a culm is a few centimetres across
const GRACE = 0.25;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _on = new THREE.Vector3(), _at = new THREE.Vector3(), _w = new THREE.Vector3(), _foot = new THREE.Vector3();
// the drag's exponent of a leaved crown, which every kind here has
const LEAVED = { drag: 2 + CROWN_DRAG.v };
const STRONGEST = WIND_LEVELS.strong.windSpeed / REFERENCE_SPEED;

const kindOf = ( parts: Parts, kind: string ): PlantInstances | null =>
	kind === 'bamboo' ? parts.bamboo.plants : kind === 'pine' ? parts.pines.plants : kind === 'shrub' ? parts.shrubs.plants : parts.things[ kind ]?.plants ?? null;

// each kind's plants by the resource their feet name: their places in the kind's list, found once
// (the list never changes: what is cut is sized to nothing in place)
const rooted = new WeakMap<PlantInstances, Map<string, number[]>>();

function placesOf( plants: PlantInstances, { id, kind }: Resource ): readonly number[] {

	let byId = rooted.get( plants );
	if ( ! byId ) {

		rooted.set( plants, byId = new Map() );
		plants.plants.forEach( ( p, i ) => {

			const at = kind === 'bamboo' ? culmClump( p.x, p.z ) : resourceId( kind, p.x, p.z ), places = byId!.get( at );
			if ( places ) places.push( i );
			else byId!.set( at, [ i ] );

		} );

	}
	return byId.get( id ) ?? [];

}

function resourceBox( parts: Parts, resource: Resource ): THREE.Box3 {

	const kind = kindOf( parts, resource.kind ), box = new THREE.Box3();
	if ( ! kind ) return parts.resources.outcrops.part( resource.id )?.box ?? box;
	for ( const i of placesOf( kind, resource ) ) {

		const p = kind.standing( i );
		if ( ! p ) continue;
		const reach = p.reach + p.width + p.height * Math.tan( meanLean( STRONGEST, p.load, LEAVED ) );
		const out = Math.sin( p.lean ) * p.height + p.bow;
		const x = p.x + Math.cos( p.yaw ) * out, z = p.z + Math.sin( p.yaw ) * out;
		box.expandByPoint( _at.set( Math.min( p.x, x ) - reach, p.y, Math.min( p.z, z ) - reach ) );
		box.expandByPoint( _at.set( Math.max( p.x, x ) + reach, p.y + p.height * 1.04 + ( p.reach + p.width ) * 0.4, Math.max( p.z, z ) + reach ) );

	}
	return box;

}

// how far along the ray it meets a plant (see the header), or null
function plantHit( p: PlantInstance, crown: Outline, ray: THREE.Ray ): number | null {

	const c = Math.cos( p.yaw ), n = Math.sin( p.yaw );
	const { breeze, direction } = shared.wind, lean = meanLean( breeze.value, p.load, LEAVED );
	const point = ( s: number, out: THREE.Vector3 ) => {

		const axis = stemAxis( s, p.height, p.lean, p.bow );
		// (downwind as Deform.ts mainBend turns it: from the foot, by the share's square)
		const down = Math.tan( lean * s * s ) * axis.up;
		_w.set( c * axis.out, axis.up, n * axis.out );
		const length = _w.length();
		_w.x += direction.value.x * down;
		_w.z += direction.value.y * down;
		return out.copy( _w.setLength( length ) ).add( _foot.set( p.x, p.y, p.z ) );

	};
	let best: number | null = null;
	point( crown[ 0 ][ 0 ], _a );
	for ( let k = 1; k < crown.length; k ++, _a.copy( _b ) ) {

		const [ s0, r0 ] = crown[ k - 1 ], [ s1, r1 ] = crown[ k ];
		point( s1, _b );
		const d = Math.sqrt( ray.distanceSqToSegment( _a, _b, _on, _at ) );
		// (the reach at the axis's nearest point, between the two shares')
		const t = s1 > s0 ? _w.copy( _at ).sub( _a ).length() / Math.max( _a.distanceTo( _b ), 1e-6 ) : 0;
		const r = Math.max( ( r0 + ( r1 - r0 ) * t ) * p.reach, GRACE );
		if ( d >= r ) continue;
		const along = _w.copy( _on ).sub( ray.origin ).dot( ray.direction ) - Math.sqrt( r * r - d * d );
		if ( best === null || along < best ) best = along;

	}
	return best;

}

function resourceHit( parts: Parts, resource: Resource, box: THREE.Box3, ray: THREE.Ray ): number | null {

	const into = ray.intersectBox( box, _at );
	if ( ! into ) return null;
	const kind = kindOf( parts, resource.kind );
	if ( ! kind ) return into.distanceTo( ray.origin );
	const crown = CROWN[ resource.kind ] ?? parts.things[ resource.kind ]?.outline ?? STEM;
	let best: number | null = null;
	for ( const i of placesOf( kind, resource ) ) {

		const p = kind.standing( i ), t = p && plantHit( p, crown, ray );
		if ( t !== null && ( best === null || t < best ) ) best = t;

	}
	return best;

}

function resourceCopies( parts: Parts, slot: number, resources: readonly Resource[] ): Copies | null {

	const box = new THREE.Box3();
	for ( const r of resources ) box.union( resourceBox( parts, r ) );
	if ( box.isEmpty() ) return null;
	const kind = kindOf( parts, resources[ 0 ].kind );
	// (the culms cut now too: one that grows back while it is lit is lit with the rest)
	if ( kind ) return { meshes: highlight.plants( slot, kind, resources.flatMap( ( r ) => placesOf( kind, r ) ) ), box };
	const { outcrops } = parts.resources;
	return { meshes: resources.map( ( r ) => highlight.copy( outcrops.mesh, outcrops.part( r.id )!.geometry ) ), box };

}

function resourceSamples( parts: Parts ): THREE.Mesh[] {

	const { bamboo, pines, things, shrubs, resources } = parts;
	return [
		...[ bamboo, pines, ...Object.values( things ).filter( ( thing ) => thing !== undefined ), shrubs ].flatMap( ( { plants } ) => highlight.plants( 0, plants, plants.plants.map( ( _, i ) => i ) ) ),
		highlight.copy( resources.outcrops.mesh ),
	];

}
