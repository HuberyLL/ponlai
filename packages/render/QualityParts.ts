// The runtime parts' registry: each runtime quality setting applied by the code that owns it.
//
// A layer's runtime settings change on a running page (the settings menu, a preset, a debug
// override). Which part of the scene applies which of them, and in what order, is declared in the
// layer's table file (Quality.ts `RUNTIME_PARTS`, and a layer above's own), which plain node reads.
// How a part applies them is registered here by the stage that builds the part, as a function that
// calls the part's own setters (a method of the part's class, or a function its module exports);
// the stage passes in what follows across parts (the sun's map redrawn with the haze's shadow
// history), so the owner knows no other part. The rules:
// - `layer` takes a layer's declaration and the profile this page loaded for it; the returned
//   handle's `add` registers a part by its declared name. Its function receives the layer's
//   profile typed to the fields the part declares (by a path's first name: the sea's mirror gets the
//   whole `water`), so a part that reads another field, or a name the table does not declare, does
//   not compile. A part registered twice throws.
// - Registering applies nothing: a part takes the loaded values from its own construction, so a
//   load builds what it built before the registry existed. The render pipeline applies the parts
//   that exist when its light is created once, where its load always applied them
//   (RenderStages.ts `createLight`).
// - `apply` takes a profile of any layers' fields: each registered layer, in the order registered,
//   takes its own fields of it over the values it last applied, then calls every registered part in
//   the declared order (a part not registered yet is skipped), each time all of them: a setter
//   itself skips a value it already holds. A layer this page did not register is skipped: the
//   title's sea has the render pipeline alone, and the menu gives it every layer's settings.
//   `applyOver` gives each layer its loaded profile with its own fields of the overrides instead
//   (the debug handles' `applyQuality`). Whether a name is any layer's is checked once, at the entry
//   (GraphicsOptions.ts `unknownOverrides`).
// - `seal`, before the first frame (assemble/StartScene.ts), throws on a part a registered layer
//   declares and nothing registered, naming it: a runtime setting added without its setter fails
//   as the page loads. A part whose object a page leaves out (the falling leaves in the test mode)
//   registers anyway and checks for it in its function. Nothing registers after it.
//
// One per scene: the render pipeline makes it as it sets the renderer up (RenderStages.ts
// `setUpRenderer`), and the island registers its layer in its first stage.
import type { QualityLayer } from './GraphicsOptions.ts';
import type { RuntimeParts } from './Quality.ts';

// a path's first name: the profile's field it sits under
type Head<S extends string> = S extends `${ infer H }.${ string }` ? H : S;
/** The profile's fields a part's settings sit under. */
export type PartFields<P, Paths extends readonly string[]> = Extract<Head<Paths[ number ]>, keyof P>;

/** A layer's registered parts on one page (`QualityParts.layer`). */
export interface LayerParts<P extends object, Parts extends RuntimeParts> {
	/** the profile this page loaded for the layer */
	readonly loaded: Readonly<P>;
	/** the profile as last applied (the loaded one until then) */
	readonly current: Readonly<P>;
	/** Registers the part `part`'s function, which applies the part's settings; it applies nothing. */
	add<K extends keyof Parts & string>( part: K, apply: ( q: Readonly<Pick<P, PartFields<P, Parts[ K ]>>> ) => void ): void;
}

interface Registered {
	readonly layer: QualityLayer;
	readonly fields: ReadonlySet<string>;
	readonly loaded: Readonly<Record<string, unknown>>;
	current: Readonly<Record<string, unknown>>;
	readonly applies: Map<string, ( q: Readonly<Record<string, unknown>> ) => void>;
}

export class QualityParts {

	private readonly layers: Registered[] = [];
	private sealed = false;

	/** Registers a layer with the profile this page loaded for it; returns the handle its stages
	 * register its parts on. */
	layer<P extends object, Parts extends RuntimeParts>( layer: QualityLayer<P, Parts>, loaded: Readonly<P> ): LayerParts<P, Parts> {

		this.open( `the ${ layer.name } layer` );
		if ( this.layers.some( ( r ) => r.layer.name === layer.name ) ) throw new Error( `QualityParts: the ${ layer.name } layer is registered twice` );
		const entry: Registered = { layer: layer as unknown as QualityLayer, fields: new Set( Object.keys( layer.table.high ) ), loaded: loaded as Record<string, unknown>, current: loaded as Record<string, unknown>, applies: new Map() };
		this.layers.push( entry );
		return {
			loaded,
			get current() { return entry.current as Readonly<P>; },
			add: ( part, apply ) => {

				this.open( `the ${ layer.name } layer's part ${ part }` );
				if ( ! Object.hasOwn( layer.parts, part ) ) throw new Error( `QualityParts: the ${ layer.name } layer declares no part ${ part }` );
				if ( entry.applies.has( part ) ) throw new Error( `QualityParts: the ${ layer.name } layer's part ${ part } is registered twice` );
				entry.applies.set( part, apply as ( q: Readonly<Record<string, unknown>> ) => void );

			},
		};

	}

	/** Applies `q`: each layer its own fields of it, over those it last applied. */
	apply( q: object ): void {

		for ( const entry of this.layers ) this.run( entry, { ...entry.current, ...this.own( entry, q ) } );

	}

	/** Applies each layer's loaded profile with its own fields of `overrides` over it. */
	applyOver( overrides: object ): void {

		for ( const entry of this.layers ) this.run( entry, { ...entry.loaded, ...this.own( entry, overrides ) } );

	}

	/** Throws on a part a registered layer declares and nothing registered; nothing registers after. */
	seal(): void {

		for ( const { layer, applies } of this.layers ) {

			const missing = Object.keys( layer.parts ).filter( ( part ) => ! applies.has( part ) );
			if ( missing.length ) throw new Error( `QualityParts: the ${ layer.name } layer declares the runtime part${ missing.length > 1 ? 's' : '' } ${ missing.join( ', ' ) } (${ missing.map( ( p ) => layer.parts[ p ].join( ', ' ) ).join( '; ' ) }), and no stage registered ${ missing.length > 1 ? 'them' : 'it' }: register each where its part is built (QualityParts.ts)` );

		}
		this.sealed = true;

	}

	private open( what: string ): void {

		if ( this.sealed ) throw new Error( `QualityParts: ${ what } registers after the scene was sealed` );

	}

	private own( entry: Registered, q: object ): Record<string, unknown> {

		return Object.fromEntries( Object.entries( q ).filter( ( [ field ] ) => entry.fields.has( field ) ) );

	}

	private run( entry: Registered, next: Readonly<Record<string, unknown>> ): void {

		for ( const part of Object.keys( entry.layer.parts ) ) entry.applies.get( part )?.( next );
		entry.current = next;

	}

}
