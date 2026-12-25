// The shaders of the sky, put together.
//
// A file names the ones it builds on, `//!use other.wgsl`; each is there once, before the first that
// needs it. The kit binds for an entry point only what that one reaches (detail/Gpu.ts).
import apart from './apart.wgsl?raw';
import bricks from './bricks.wgsl?raw';
import clear from './clear.wgsl?raw';
import common from './common.wgsl?raw';
import develop from './develop.wgsl?raw';
import fill from './fill.wgsl?raw';
import glow from './glow.wgsl?raw';
import lamp from './lamp.wgsl?raw';
import lay from './lay.wgsl?raw';
import look from './look.wgsl?raw';
import nets from './nets.wgsl?raw';
import noise from './noise.wgsl?raw';
import open from './open.wgsl?raw';
import shape from './shape.wgsl?raw';
import shower from './shower.wgsl?raw';
import sky from './sky.wgsl?raw';
import steady from './steady.wgsl?raw';

export const FILES: Readonly<Record<string, string>> = {
	'apart.wgsl': apart, 'bricks.wgsl': bricks, 'clear.wgsl': clear, 'common.wgsl': common, 'develop.wgsl': develop, 'fill.wgsl': fill, 'glow.wgsl': glow, 'lamp.wgsl': lamp, 'lay.wgsl': lay, 'look.wgsl': look, 'nets.wgsl': nets, 'noise.wgsl': noise, 'open.wgsl': open, 'shape.wgsl': shape, 'shower.wgsl': shower, 'sky.wgsl': sky, 'steady.wgsl': steady,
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
