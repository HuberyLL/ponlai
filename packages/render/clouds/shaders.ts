// The shaders of the sky, put together.
//
// A file names the ones it builds on, `//!use other.wgsl`; each is there once, before the first that
// needs it. The kit binds for an entry point only what that one reaches (detail/Gpu.ts).
import about from './about.wgsl?raw';
import apart from './apart.wgsl?raw';
import asks from './asks.wgsl?raw';
import bake from './bake.wgsl?raw';
import before from './before.wgsl?raw';
import between from './between.wgsl?raw';
import bricks from './bricks.wgsl?raw';
import brisk from './brisk.wgsl?raw';
import cells from './cells.wgsl?raw';
import clear from './clear.wgsl?raw';
import common from './common.wgsl?raw';
import covers from './covers.wgsl?raw';
import crest from './crest.wgsl?raw';
import develop from './develop.wgsl?raw';
import fill from './fill.wgsl?raw';
import fuse from './fuse.wgsl?raw';
import glance from './glance.wgsl?raw';
import glow from './glow.wgsl?raw';
import grains from './grains.wgsl?raw';
import keep from './keep.wgsl?raw';
import lamp from './lamp.wgsl?raw';
import lay from './lay.wgsl?raw';
import look from './look.wgsl?raw';
import nets from './nets.wgsl?raw';
import noise from './noise.wgsl?raw';
import open from './open.wgsl?raw';
import pick from './pick.wgsl?raw';
import pour from './pour.wgsl?raw';
import rain from './rain.wgsl?raw';
import ride from './ride.wgsl?raw';
import roam from './roam.wgsl?raw';
import sea from './sea.wgsl?raw';
import shade from './shade.wgsl?raw';
import shape from './shape.wgsl?raw';
import shower from './shower.wgsl?raw';
import sight from './sight.wgsl?raw';
import sky from './sky.wgsl?raw';
import steady from './steady.wgsl?raw';
import steps from './steps.wgsl?raw';
import stock from './stock.wgsl?raw';
import strides from './strides.wgsl?raw';
import trail from './trail.wgsl?raw';
import veil from './veil.wgsl?raw';
import wants from './wants.wgsl?raw';

export const FILES: Readonly<Record<string, string>> = {
	'about.wgsl': about, 'apart.wgsl': apart, 'asks.wgsl': asks, 'bake.wgsl': bake, 'before.wgsl': before, 'between.wgsl': between, 'bricks.wgsl': bricks, 'brisk.wgsl': brisk, 'cells.wgsl': cells, 'clear.wgsl': clear, 'common.wgsl': common, 'covers.wgsl': covers, 'crest.wgsl': crest, 'develop.wgsl': develop, 'fill.wgsl': fill, 'fuse.wgsl': fuse, 'glance.wgsl': glance, 'glow.wgsl': glow, 'grains.wgsl': grains, 'keep.wgsl': keep, 'lamp.wgsl': lamp, 'lay.wgsl': lay, 'look.wgsl': look, 'nets.wgsl': nets, 'noise.wgsl': noise, 'open.wgsl': open, 'pick.wgsl': pick, 'pour.wgsl': pour, 'rain.wgsl': rain, 'ride.wgsl': ride, 'roam.wgsl': roam, 'sea.wgsl': sea, 'shade.wgsl': shade, 'shape.wgsl': shape, 'shower.wgsl': shower, 'sight.wgsl': sight, 'sky.wgsl': sky, 'steady.wgsl': steady, 'steps.wgsl': steps, 'stock.wgsl': stock, 'strides.wgsl': strides, 'trail.wgsl': trail, 'veil.wgsl': veil, 'wants.wgsl': wants,
};

/** Tells a shader by its file's name, with all that it builds on. */
export function shadersOf( files: Readonly<Record<string, string>> ): ( name: string ) => string {

	const made = new Map<string, string>(), joined = ( name: string, there: Set<string> ): string => {

		if ( there.has( name ) ) return '';
		there.add( name );
		if ( ! files[ name ] ) throw new Error( `sky: no shader '${ name }'` );
		return files[ name ].replace( /^\/\/!use (\S+)[^\n]*\n/gm, ( _, other: string ) => joined( other, there ) );

	};
	return ( name ) => {

		if ( ! made.has( name ) ) made.set( name, joined( name, new Set() ) );
		return made.get( name )!;

	};

}
export const shader = shadersOf( FILES );
