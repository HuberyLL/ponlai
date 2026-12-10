// The surfaces' anisotropic filtering, scaled to the quality table's setting.
//
// Each surface texture names the ratio it takes at high (`filterSurface( texture, 8 )`), and the
// quality table's `textureFiltering` (8 on every tier; the menu's texture filtering) scales it, held
// to WebGPU's range. The setting changes on a running page (`setTextureFiltering`, from the
// `textureFiltering` part, RenderStages.ts `createLight`): every surface texture takes its new ratio
// and its sampler is made again at its next draw (three/Samplers.ts), the texture itself kept, so a page switched on the
// run draws what a fresh load with the setting draws. A bake drawn once reads them at the base
// filtering (8x, high's) whatever the setting (`atBaseFiltering`; the rain's collision map, whose leaves' alpha
// test the haze's cover reads), so it needs no redraw. The sea's maps are not among them: their
// filter is part of the sea's slopes (ocean/UnresolvedSlopes.ts).
import type * as THREE from 'three/webgpu';
import { loadTier, qualityProfile } from '../Quality.ts';
import { refreshSampler } from '../three/Samplers.ts';

// the ratio the surfaces' own ratios are given at (high's setting), and the most any takes
const BASE = 8, MOST = 16;
let ratio = qualityProfile( loadTier() ).textureFiltering / BASE;
// the surface textures and each one's ratio at the base filtering (weakly held: a texture let go leaves the list)
const bases = new WeakMap<THREE.Texture, number>();
const surfaces = new Set<WeakRef<THREE.Texture>>();

const anisotropy = ( base: number ) => Math.min( Math.max( base * ratio, 1 ), MOST );

/** Gives a surface texture whose ratio at the base filtering is `base` the setting's anisotropy, now and whenever
 * the setting changes. */
export function filterSurface( texture: THREE.Texture, base: number ): void {

	texture.anisotropy = anisotropy( base );
	if ( ! bases.has( texture ) ) surfaces.add( new WeakRef( texture ) );
	bases.set( texture, base );

}

/** Runs `draw` (a one-time bake) with every surface texture at the base filtering (8x), then gives
 * them back the setting's: a bake drawn once reads the surfaces the same whatever the setting, so a
 * page whose setting changes later holds what a fresh load with that setting holds. */
export function atBaseFiltering<T>( renderer: THREE.WebGPURenderer, draw: () => T ): T {

	const setting = ratio * BASE;
	setTextureFiltering( renderer, BASE );
	const result = draw();
	setTextureFiltering( renderer, setting );
	return result;

}

/** Applies the quality table's `textureFiltering` to every surface texture; true when a texture's
 * filtering changed. */
export function setTextureFiltering( renderer: THREE.WebGPURenderer, setting: number ): boolean {

	ratio = setting / BASE;
	let changed = false;
	for ( const ref of surfaces ) {

		const texture = ref.deref();
		if ( ! texture ) {

			surfaces.delete( ref );
			continue;

		}
		const value = anisotropy( bases.get( texture )! );
		if ( texture.anisotropy === value ) continue;
		texture.anisotropy = value;
		refreshSampler( renderer, texture );
		changed = true;

	}
	return changed;

}
