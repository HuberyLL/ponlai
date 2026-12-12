import type * as THREE from 'three/webgpu';
import { checkDeclarations, type Declarations } from '../Extensions.ts';

// The vegetation's registry: every plant kind the app draws, once, with what it takes part in.
// The lists of vegetation roots read it (RenderStages.ts `placeVegetation`: the scene, the depth
// prepasses; `vegetationCasters`: the sun's caster box; `bakeRainCollision`: the rain's collision
// bake) instead of naming the kinds at each place.
// - Closed once placed: `placeVegetation` reads the kinds once and then closes the registry
//   (`close`), and an `add` after it throws, naming the kind and what had already read the kinds: a
//   kind registered late would be in no scene, prepass, shadow box or rain bake, and nothing else
//   would say so. Every kind is registered before that call.
// - Order: the kinds are registered in the order the scene draws them (today the grass, then the
//   yunpeng, then the bamboo's culms and leaves), and
//   every list keeps it: draws of equal render order and depth keep their order.
// - The depth prepass (`prepass`, VegetationPrepass.ts) and the shadow filter (`shadowFilter`,
//   SunShadow.ts) are separate choices. The shadow filter is still read from the materials'
//   vegetation tag (`userData.vegetation`, vegetation/Coverage.ts markVegetation), which the depth
//   prepass under the temporal modes, the rain's bake and the wind probe read too; `add` checks that
//   a kind's materials carry the tag its `shadowFilter` names.
// - The two declarations (Extensions.ts): a kind states the quality setting that governs its cost
//   and its test-mode behaviour, or `add` refuses it.
// - The default: a kind without art of its own gives no `root` and says where it stands (`sites`);
//   it is drawn with the registry's default plant (vegetation/DefaultPlant.ts: crossed leaf cards
//   on the default vegetation material, which the registry's maker hands in), so it can be placed,
//   lit, shadowed and measured before its art exists.
// The registry reads its kinds in the order registered and never by name
// (tools/render/verify-extensions.mjs registers a kind of its own in node and searches this file, the
// registry's owner, for the kinds' names; it does not search the files that read the registry).

/** Where a plant stands (world space, m). */
export interface PlantSite { x: number; y: number; z: number }

export interface VegetationKind extends Declarations {
	/** 'grass', 'yunpeng', 'bamboo', ... */
	name: string;
	/** what the app adds to the scene; without it the kind is drawn with the default plant at its `sites` */
	root?: THREE.Object3D;
	/** where the default plant stands, for a kind without a `root` */
	sites?: readonly PlantSite[];
	/** drawn after a depth-only copy (VegetationPrepass.ts) */
	prepass: boolean;
	/** the sun's shadow filter its materials take (SunShadow.ts) */
	shadowFilter: 'vegetation' | 'ordinary';
	/** inside the sun's caster box (RenderStages.ts `vegetationCasters`) */
	sunCaster: boolean;
	/** baked into the rain's collision map */
	rainBake: boolean;
	/** drawn in the sea's mirror (ocean/SeaMirror.ts): false for what its reflection never shows
	 * (the grass, under the shore's rocks and too fine at the mirror's resolution); the tiers whose
	 * mirror draws no plants (`water.mirrorContent`, Quality.ts) leave every kind out */
	mirrored: boolean;
	/** drawn in the sea's mirror behind a depth prepass of the mirror's own (ocean/SeaMirror.ts): for
	 * crowns whose leaf cards lie deep over each other in the reflection, where the alpha-tested
	 * cards would be shaded layer after layer; each such draw costs the main thread a second draw,
	 * so a kind whose cards hardly overlap there leaves it out. A mirrored kind with the vegetation
	 * shadow filter (its tagged materials are the ones the mirror clones) */
	mirrorPrepass?: boolean;
}

/** A kind as the registry holds it: its root made, its own or the default. */
export type RegisteredKind = VegetationKind & { root: THREE.Object3D };

export class Vegetation {

	readonly kinds: RegisteredKind[] = [];
	/** why the registry takes no more kinds, once it is closed */
	private closed: string | null = null;

	/** `defaultRoot` draws a kind without art of its own (DefaultPlant.ts `defaultPlant`, with the
	 * scene's uniforms, which the registry's maker has). */
	constructor( private readonly defaultRoot?: ( sites: readonly PlantSite[], name: string ) => THREE.Object3D ) {}

	add( definition: VegetationKind ): void {

		if ( this.closed !== null ) throw new Error( `Vegetation: '${ definition.name }' is registered too late: ${ this.closed }, so its root would be in no scene, prepass, shadow box or rain bake. Register every kind before that call` );
		checkDeclarations( 'Vegetation', definition.name, definition );
		let root = definition.root;
		if ( ! root ) {

			if ( ! this.defaultRoot ) throw new Error( `Vegetation: '${ definition.name }' has no root, and this registry was given no default plant` );
			root = this.defaultRoot( definition.sites ?? [], definition.name );

		}
		const kind: RegisteredKind = { ...definition, root };
		const tagged = kind.shadowFilter === 'vegetation';
		if ( kind.mirrorPrepass && ! ( kind.mirrored && tagged ) ) throw new Error( `Vegetation: '${ kind.name }' takes the mirror's prepass but is ${ kind.mirrored ? 'not tagged as vegetation' : 'not mirrored' }` );
		kind.root.traverse( ( object ) => {

			const mesh = object as THREE.Mesh;
			if ( ! mesh.isMesh || mesh.userData.prepassCopy ) return;
			for ( const material of Array.isArray( mesh.material ) ? mesh.material : [ mesh.material ] ) {

				if ( ( material.userData.vegetation === true ) !== tagged ) throw new Error( `Vegetation: ${ kind.name }'s material ${ material.name || material.type } is ${ tagged ? 'not ' : '' }tagged as vegetation, against its shadow filter '${ kind.shadowFilter }'` );

			}

		} );
		this.kinds.push( kind );

	}

	/** Closes the registry: `add` throws from here on, giving `reason` (what has read the kinds and
	 * will not read them again). The stage that places the kinds calls it (RenderStages.ts
	 * `placeVegetation`). */
	close( reason: string ): void {

		this.closed ??= reason;

	}

	/** The kinds' roots in registry order, those `filter` keeps. */
	roots( filter: ( kind: RegisteredKind ) => boolean = () => true ): THREE.Object3D[] {

		return this.kinds.filter( filter ).map( ( kind ) => kind.root );

	}

}
