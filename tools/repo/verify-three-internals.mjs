// Checks what the code depends on of three.js beyond its public interface, against the installed three.
//
// Run it after an upgrade of three (docs/reference/gpu-behaviour.md, Upgrade three.js). The upscaler
// runs on three's renderer over the GPU device the world draws with, and takes from it what
// @types/three does not declare: packages/render/util/ThreeDevice.ts, and nothing else.
//
// Usage:
//   node tools/repo/verify-three-internals.mjs
//
// Options: none.
//
// Three checks, each a failure (exit 1) when broken:
// - Version. three and @types/three installed are of one version, CHECKED below, and package.json pins
//   both to it exactly (no ^ or ~).
// - Shape. What ThreeDevice.ts reads is where it reads it: each of RELIES_ON occurs in its file of the
//   installed three.
// - Location. No other file under packages/, game/ or demos/ uses three's internals: no `.backend`, and no
//   cast to a structural type with a member whose name starts with an underscore (comments are not read).
//
// Output: a summary on stdout, then PASS or FAIL with the failures.
//
// GPU lock and browser: neither. Cost: under a second.
//
// Exit codes: 0 everything passes; 1 a failure (listed) or any argument.
import '../kit/help.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from '../kit/root.mjs';

if ( process.argv.length > 2 ) {

	console.error( `verify-three-internals: unknown option '${ process.argv[ 2 ] }' (it takes none)` );
	process.exit( 1 );

}

const CHECKED = '0.187.0';
const RELIES_ON = [
	[ 'src/renderers/common/Renderer.js', /this\.backend = backend/, '`renderer.backend`, the backend' ],
	[ 'src/renderers/webgpu/WebGPUBackend.js', /this\.device = device/, '`backend.device`, the GPUDevice' ],
	[ 'src/renderers/common/Backend.js', /^\tget\( object \)/m, '`backend.get( texture )`, what three made for a texture' ],
	[ 'src/renderers/webgpu/utils/WebGPUTextureUtils.js', /textureData\.texture = /, '`.texture` of that, the GPUTexture' ],
];
const HOME = 'packages/render/util/ThreeDevice.ts';
const REACHES = [
	[ '`.backend`', /\.\s*backend(?![\w$])/ ],
	// `as { _x: ... }`, `as unknown as { ...; _x(): ... }`, one level of nested braces
	[ 'a cast to a private member', /\bas\s+(?:unknown\s+as\s+)?(?:\w+\s*&\s*)?\{(?:[^{}]|\{[^{}]*\})*?(?<![\w$])_[A-Za-z]\w*\s*\??\s*[:(]/ ],
];

const failures = [], json = ( file ) => JSON.parse( readFileSync( path.join( ROOT, file ), 'utf8' ) ), pkg = json( 'package.json' );
for ( const [ name, asked ] of [ [ 'three', pkg.dependencies.three ], [ '@types/three', pkg.devDependencies[ '@types/three' ] ] ] ) {

	const { version } = json( `node_modules/${ name }/package.json` );
	if ( version !== CHECKED || asked !== CHECKED ) failures.push( `${ name }: ${ version } is installed and package.json asks for ${ asked }, but this check was last read against ${ CHECKED }: docs/reference/gpu-behaviour.md, Upgrade three.js` );

}
for ( const [ file, pattern, what ] of RELIES_ON ) if ( ! pattern.test( readFileSync( path.join( ROOT, 'node_modules/three', file ), 'utf8' ) ) ) failures.push( `three ${ file } no longer holds ${ what }: ${ HOME } reads it` );

let read = 0;
for ( const root of [ 'packages', 'game', 'demos' ] ) for ( const f of readdirSync( path.join( ROOT, root ), { recursive: true } ) ) {

	const file = `${ root }/${ f }`;
	if ( ! /\.(ts|js|mjs)$/.test( file ) || file === HOME ) continue;
	read ++;
	const text = readFileSync( path.join( ROOT, file ), 'utf8' ).replace( /\/\*[\s\S]*?\*\/|(?<![:'"`])\/\/.*$/gm, ( c ) => c.replace( /[^\n]/g, ' ' ) );
	for ( const [ what, pattern ] of REACHES ) {

		const m = pattern.exec( text );
		if ( m ) failures.push( `${ file }:${ text.slice( 0, m.index ).split( '\n' ).length } uses three's internals (${ what }): take it from ${ HOME }` );

	}

}

console.log( `verify-three-internals: three ${ CHECKED }, ${ RELIES_ON.length } things relied on, ${ read } code files read` );
if ( failures.length ) {

	console.log( `FAIL (${ failures.length })` );
	for ( const f of failures ) console.log( `  ${ f }` );
	process.exit( 1 );

}
console.log( 'PASS' );
