import type * as THREE from 'three/webgpu';

// The scene's content by kind: what each layer adds to the scenes, named where it is added.
//
// The frame profiler hides one kind at a time to measure what removing it saves, per pass
// (tools/render/profile-frame.mjs `--content`; docs/reference/profile-frame.md, Content). So the
// list holds every kind of content a player sees, each under one name: the render pipeline's water
// and every registered plant kind (RenderStages.ts `createWater`, `placeVegetation`), the island's
// land, stones, sea floor and life (packages/island/IslandStages.ts), the islanders and the game's
// buildings. A new kind of content added to a scene is added here in the same place; the profiler
// names any named object at a scene's top that no kind covers.
// - A kind's objects are read when the profiler hides it (`objects` is a function), so a kind whose
//   objects come later or are made again (the game's islanders and buildings) is found then.
// - `cost`: the quality setting that governs the kind's cost, where it declares one (a plant kind's
//   declaration, Extensions.ts); null for the others.
// - `hide`: how to hide the kind, for one that sets its own objects' `visible` every frame (the
//   falling leaves follow their option), where hiding the objects would be undone by the next
//   frame; `hide( false )` restores what it was. Without it the profiler hides the objects.
// - Nothing in the render pipeline reads the list: it changes no frame.

export interface ContentKind {
	readonly name: string;
	readonly objects: () => readonly THREE.Object3D[];
	readonly cost: string | null;
	readonly hide: ( ( hidden: boolean ) => void ) | null;
}

export class ContentList {

	readonly kinds: ContentKind[] = [];

	/** Adds a kind under a name no other kind has. */
	add( name: string, objects: readonly THREE.Object3D[] | ( () => readonly THREE.Object3D[] ), { cost = null, hide = null }: { cost?: string | null; hide?: ( ( hidden: boolean ) => void ) | null } = {} ): void {

		if ( this.kinds.some( ( kind ) => kind.name === name ) ) throw new Error( `ContentList: '${ name }' is added twice` );
		this.kinds.push( { name, objects: typeof objects === 'function' ? objects : () => objects, cost, hide } );

	}

}
