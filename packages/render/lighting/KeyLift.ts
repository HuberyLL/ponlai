import * as THREE from 'three/webgpu';
import { cameraViewMatrix, uniform, vec3, vec4 } from 'three/tsl';
import { debugFlags } from '../debug/DebugFlags.ts';
import { MOON, moonDirection } from '../sky/DayCycle.ts';
import type { KeyLiftShading } from '../look/AmbientLook.ts';

type V3 = THREE.Node<'vec3'>;

// The low key's lift: the direction a low key's light is taken from climbs above the key's own.
//
// Under a true sun a few degrees high, level ground takes a twentieth of the light a surface facing
// the sun takes, and the sky lights its shade as much as the sun lights the rest: lit and shaded
// ground merge into one dim plane, with a lit to shade ratio under 3 on flat bare ground in the
// lighting layer at 3 degrees, and the shadows run out across the whole island. The golden hour's
// ground stays clearly lit, stained by the low sun's colour, under shadows a few times their
// casters' height. So the shading direction's elevation never falls below 14 degrees: it follows
// the key down to there, its corner rounded over a degree either side (`join`), holds at 14 while
// the key sinks to 6, climbs to 18 over the next degree (the golden hour, from the key at about
// 5.5: a monotone cubic over the lift's rows, so no step shows and no frame jumps) and holds at 18
// down to the horizon, at the key's own azimuth. The shading elevation is a function of the key's
// elevation alone, so a time of day and a weather give one direction whichever way the clock ran.
// Its rows are a look's (look/AmbientLook.ts `createKeyLift`).
//
// What moves to the lifted direction is everything about how a surface receives the key: the whole
// direct term (SurfaceLightingModel `direct`), the vegetation's wrap and light through to the far
// side (VegetationLighting), the feathers' (characters/FigureSurfaces.ts), the terrain's terminator
// (lighting/Underwater.ts), the meadow's shade and the shadows that bound them (the sun's map, and
// the map of what moves: MovingShadows.ts), so lit faces, highlights and shadows turn to one side
// together; with only the diffuse lifted, the dusk's highlights and back light still faced the
// grazing sun, apart from the ground's shading.
//
// What keeps the key's true direction is everything about where the light comes from: the key's
// colour and brightness, the drawn sun, the sky and its harmonics, the aerial perspective, the
// clouds' shadows, the haze's scattering, the water's own glint (it must meet the drawn sun or
// moon), the refracted sun under the water and its map (UnderwaterLightingModel), and the bounce's
// direction (the ambient volume's lobes); the ambient volume weighs its bounce by the lifted
// cosine, the light level ground takes (AmbientRelight.ts). The haze's shadow is the sun's map, so
// its shafts follow the lifted shadows. The metering illuminance takes the lifted cosine, the sea's
// key term too (ocean/Water.ts).
//
// The moon stands fixed in the sky (sky/DayCycle.ts MOON) and shades from its own direction for as
// long as it is the key, so the night keeps one shading and one level from dusk to dawn. Over the
// handoff (from 0.7 to 2.5 degrees under the horizon, through no key light) the key turns from the
// sun to that direction: a key above the lift's floor shades from its own direction, so with the
// moon above 15 degrees (MOON's least) the shading and the shadows turn with it and nothing jumps
// when the moon takes over.
//
// The lifted direction is the key's L scale + U up + W side, U the world's up and W the moon's
// direction in view space: with no lift they are 1, 0 and 0, and the lifted direction is the key's
// bit for bit; under a sun key side is 0, under the moon scale and up are 0 and side 1. Off with
// `flags=keyLift:false` (at run time from the next publish of the lighting): the sun's lift only,
// the moon stays where it stands. Ours.

const scale = uniform( 1 ), up = uniform( 0 ), side = uniform( 0 );
// world, unit; read again at every `updateKeyLift`
const MOON_SHADING_DIRECTION = moonDirection( new THREE.Vector3() );
const moonShadingDirection = uniform( MOON_SHADING_DIRECTION.clone() );

// under the sun its elevation and the lifted one (radians); under the moon its own direction
// (MOON_SHADING_DIRECTION); neither where nothing lifts it
function lifted( shading: KeyLiftShading, key: THREE.Vector3, moon: boolean ): { elevation: number; lifted: number; lift: boolean; moon: boolean } {

	const across = Math.hypot( key.x, key.z );
	const elevation = THREE.MathUtils.radToDeg( Math.atan2( key.y, across ) );
	const off = debugFlags.keyLift === false;
	if ( moon && ! off ) return { elevation: THREE.MathUtils.degToRad( elevation ), lifted: THREE.MathUtils.degToRad( MOON.elevation ), lift: true, moon: true };
	const shade = off || across === 0 ? elevation : shading( elevation );
	return { elevation: THREE.MathUtils.degToRad( elevation ), lifted: THREE.MathUtils.degToRad( shade ), lift: shade !== elevation, moon: false };

}

/** The cosine level ground takes (the ambient volume's key bounce, AmbientRelight.ts). None from a
 * key below the horizon, which lights no level ground. */
export function liftedKeyHeight( shading: KeyLiftShading, key: THREE.Vector3, moon = false ): number {

	return key.y > 0 ? Math.sin( lifted( shading, key, moon ).lifted ) : 0;

}

/** The key's world direction lifted, which the sun's map is drawn along; `key` itself where nothing
 * lifts it. */
export function liftedKeyDirection( shading: KeyLiftShading, key: THREE.Vector3, moon: boolean, target: THREE.Vector3 ): THREE.Vector3 {

	const { lifted: l, lift, moon: fixed } = lifted( shading, key, moon );
	if ( fixed ) return target.copy( MOON_SHADING_DIRECTION );
	if ( ! lift ) return target.copy( key );
	const across = Math.cos( l ) / Math.hypot( key.x, key.z );
	return target.set( key.x * across, Math.sin( l ), key.z * across );

}

/** At every publish of the lighting (RenderStages.ts `publishLighting`). */
export function updateKeyLift( shading: KeyLiftShading, key: THREE.Vector3, moon = false ): void {

	moonShadingDirection.value.copy( moonDirection( MOON_SHADING_DIRECTION ) );
	const { elevation: e, lifted: l, lift, moon: fixed } = lifted( shading, key, moon );
	if ( fixed ) {

		scale.value = 0;
		up.value = 0;
		side.value = 1;
		return;

	}
	side.value = 0;
	if ( ! lift ) {

		scale.value = 1;
		up.value = 0;
		return;

	}
	const k = Math.cos( l ) / Math.cos( e );
	scale.value = k;
	up.value = Math.sin( l ) - Math.sin( e ) * k;

}

/** `liftedKeyDirection` on the GPU. */
export function liftKeyWorld( L: V3 ): V3 {

	return L.mul( scale ).add( vec3( 0, up, 0 ) ).add( moonShadingDirection.mul( side ) );

}

/** The same in view space. */
export function liftKey( L: V3 ): V3 {

	const U = cameraViewMatrix.mul( vec4( 0, 1, 0, 0 ) ).xyz;
	const W = cameraViewMatrix.mul( vec4( moonShadingDirection, 0 ) ).xyz;
	return L.mul( scale ).add( U.mul( up ) ).add( W.mul( side ) );

}
