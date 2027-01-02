// Looks the WGSL shaders through as they are put together, with no browser and no GPU; with --compiler a browser's compiler reads them, too.
//
// A shader of the kit (packages/render/detail/Gpu.ts) is several files joined, so two that are each right can be
// wrong together, and neither the type check nor the build sees it: the page then draws nothing. This reads the
// calls `compute`, `render` and the world's `run` in the source, joins the files that each names, and finds in each:
// - one binding number for two variables that an entry point reaches;
// - a name that is declared twice;
// - a name that nothing declares;
// - an entry point that is called;
// - brackets that do not close.
// It is no compiler: types it does not check. Of a shader with a part that is only known as the page runs it looks at the
// other parts together, for names that are declared twice: the rest it cannot tell, and such a shader is counted.
// It then plants each of those faults in a shader of its own and fails unless it finds them.
//
// Usage:
//   node tools/render/verify-shaders.mjs [folder] [--left] [--texts file] [--compiler]
//
// Options:
//   folder    another worktree to look through; this one by default
//   --left    names the shaders that could not be put together, and why
//   --texts   writes every shader put together to a file, a list of { where, text }, for a compiler
//   --compiler   has the compiler of Playwright's Chromium read them: types and grammar. Nothing is drawn and no pipeline is made, so what
//             only a pipeline shows, as a limit that is passed, it does not tell: that does tools/world/verify-compiles.mjs
//
// Output: for each shader with a fault its file, its label and what is wrong; then one line with the counts.
//
// GPU lock and browser: neither; with --compiler a browser whose adapter is the CPU, and no lock.
//
// Cost: about two seconds, CPU only; some seconds more with --compiler.
//
// Exit codes: 0 nothing found; 1 a fault found, or a planted one missed.
import '../kit/help.mjs';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { assert, assertions } from '../kit/assert-count.mjs';
import { ROOT } from '../kit/root.mjs';

const args = process.argv.slice( 2 ), compiler = args.includes( '--compiler' ), into = args.includes( '--texts' ) ? args.splice( args.indexOf( '--texts' ), 2 )[ 1 ] : null, root = path.resolve( args.find( ( a ) => ! a.startsWith( '--' ) ) ?? ROOT );
const SKY = [ 'packages/render/clouds/shaders.ts', 'packages/render/heavens/shaders.ts' ].map( ( f ) => path.join( root, f ) );
/** What only the running page knows. */
class Unknown extends Error {}
/** Whether a list is taken without those of its parts that only the running page knows. */
let partly = false;

// ---- what an expression of the source comes to, where the source alone tells it: texts, lists, tables

const sources = new Map(), known = new Map();
function sourceOf( file ) {

	if ( ! sources.has( file ) ) sources.set( file, ts.createSourceFile( file, readFileSync( file, 'utf8' ), ts.ScriptTarget.Latest, true ) );
	return sources.get( file );

}

function either( node, other, file ) { try { return valueOf( node, file ); } catch ( e ) { if ( ! ( e instanceof Unknown ) ) throw e; return valueOf( other, file ); } }

function valueOf( node, file ) {

	if ( ts.isStringLiteralLike( node ) ) return node.text;
	if ( ts.isNumericLiteral( node ) ) return Number( node.text );
	if ( ts.isParenthesizedExpression( node ) || ts.isAsExpression( node ) || ts.isSatisfiesExpression( node ) || ts.isNonNullExpression( node ) ) return valueOf( node.expression, file );
	if ( ts.isIdentifier( node ) ) return named( node.text, file, node );
	if ( ts.isArrayLiteralExpression( node ) ) return node.elements.flatMap( ( e ) => {

		try { return ts.isSpreadElement( e ) ? valueOf( e.expression, file ) : [ valueOf( e, file ) ]; } catch ( error ) { if ( ! partly || ! ( error instanceof Unknown ) ) throw error; return []; }

	} );
	if ( ts.isConditionalExpression( node ) ) return either( node.whenTrue, node.whenFalse, file );
	if ( ts.isBinaryExpression( node ) ) {

		if ( node.operatorToken.kind === ts.SyntaxKind.PlusToken ) return valueOf( node.left, file ) + valueOf( node.right, file );
		if ( node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken ) return either( node.left, node.right, file );

	}
	if ( ts.isTemplateExpression( node ) ) return node.head.text + node.templateSpans.map( ( { expression, literal } ) => {

		// ( a number that the page works out: any will do )
		let value = 1;
		try { value = valueOf( expression, file ); } catch ( e ) { if ( ! ( e instanceof Unknown ) ) throw e; }
		return ( typeof value === 'object' ? 1 : value ) + literal.text;

	} ).join( '' );
	if ( ts.isObjectLiteralExpression( node ) ) return tableOf( node, file );
	if ( ts.isPropertyAccessExpression( node ) ) {

		const name = node.name.text, value = node.expression.kind === ts.SyntaxKind.ThisKeyword ? member( name, file, node ) : valueOf( node.expression, file )[ name ];
		if ( value !== undefined ) return value;

	}
	if ( ts.isCallExpression( node ) ) {

		const { expression: call, arguments: [ first ] } = node;
		if ( ts.isPropertyAccessExpression( call ) && call.name.text === 'join' ) return [ valueOf( call.expression, file ) ].flat( 9 ).join( valueOf( first, file ) );
		if ( ts.isCallExpression( call ) && call.expression.getText() === 'shadersOf' ) return built( valueOf( call.arguments[ 0 ], file ), valueOf( first, file ) );
		if ( ts.isIdentifier( call ) && call.text === 'shader' ) return built( Object.assign( {}, ...SKY.slice( 0, file.includes( `${ path.sep }clouds${ path.sep }` ) ? 1 : 2 ).map( ( f ) => exportOf( f, 'FILES' ) ) ), valueOf( first, file ) );

	}
	throw new Unknown( node.getText().replace( /\s+/g, ' ' ).slice( 0, 60 ) );

}

function tableOf( node, file ) {

	const table = {};
	for ( const p of node.properties ) try {

		if ( ts.isSpreadAssignment( p ) ) Object.assign( table, valueOf( p.expression, file ) );
		else if ( ts.isShorthandPropertyAssignment( p ) ) table[ p.name.text ] = named( p.name.text, file, node );
		else if ( ts.isPropertyAssignment( p ) ) table[ p.name.text ?? p.name.getText() ] = valueOf( p.initializer, file );

	} catch ( e ) { if ( ! ( e instanceof Unknown ) ) throw e; }
	return table;

}

/** A shader of the sky with all that it builds on, each once (packages/render/clouds/shaders.ts). */
function built( files, name, there = new Set() ) {

	if ( there.has( name ) ) return '';
	there.add( name );
	if ( files[ name ] === undefined ) throw new Unknown( name );
	return files[ name ].split( '\n' ).map( ( line ) => { const use = line.match( /^\/\/!use (\S+)/ ); return use ? built( files, use[ 1 ], there ) : line; } ).join( '\n' );

}

function member( name, file, from ) {

	let owner = from;
	while ( owner && ! ts.isClassLike( owner ) ) owner = owner.parent;
	const one = owner?.members.find( ( m ) => m.name?.getText() === name ), gives = one && ts.isGetAccessor( one ) ? one.body.statements.find( ts.isReturnStatement )?.expression : one?.initializer;
	if ( ! gives ) throw new Unknown( `this.${ name }` );
	return valueOf( gives, file );

}

function declared( statements, name ) {

	for ( const s of statements ) if ( ts.isVariableStatement( s ) ) for ( const d of s.declarationList.declarations ) if ( ts.isIdentifier( d.name ) && d.name.text === name && d.initializer ) return d.initializer;
	return null;

}

function named( name, file, from ) {

	for ( let block = from; block; block = block.parent ) if ( block.statements ) { const d = declared( block.statements, name ); if ( d ) return valueOf( d, file ); }
	for ( const s of sourceOf( file ).statements ) if ( ts.isImportDeclaration( s ) ) {

		const { text } = s.moduleSpecifier, to = path.resolve( path.dirname( file ), text.replace( /\?raw$/, '' ) );
		if ( s.importClause?.name?.text === name && text.endsWith( '?raw' ) ) return readFileSync( to, 'utf8' );
		for ( const e of s.importClause?.namedBindings?.elements ?? [] ) if ( e.name.text === name && text.startsWith( '.' ) ) return exportOf( to, ( e.propertyName ?? e.name ).text );

	}
	throw new Unknown( name );

}

function exportOf( file, name ) {

	const key = `${ file } ${ name }`;
	if ( known.has( key ) ) return known.get( key );
	const { statements } = sourceOf( file ), own = declared( statements, name );
	let value = own ? valueOf( own, file ) : undefined;
	if ( ! own ) for ( const s of statements ) if ( ts.isExportDeclaration( s ) && s.moduleSpecifier ) for ( const e of s.exportClause?.elements ?? [] ) if ( e.name.text === name ) value = exportOf( path.resolve( path.dirname( file ), s.moduleSpecifier.text ), ( e.propertyName ?? e.name ).text );
	if ( value === undefined ) throw new Unknown( name );
	known.set( key, value );
	return value;

}

// ---- what is wrong with a shader

const words = ( text ) => new Set( text.trim().split( /\s+/ ) );
const LANGUAGE = words( `if else for while loop continuing switch case default return break continue discard let var const fn struct true false array atomic ptr bitcast override alias enable requires
	diagnostic const_assert f32 f16 u32 i32 bool sampler sampler_comparison read write read_write storage uniform workgroup private function` );
const BUILT_IN = words( `abs acos acosh all any arrayLength asin asinh atan atan2 atanh atomicAdd atomicAnd atomicCompareExchangeWeak atomicExchange atomicLoad atomicMax atomicMin atomicOr atomicStore atomicSub
	atomicXor ceil clamp cos cosh countLeadingZeros countOneBits countTrailingZeros cross degrees determinant distance dot dot4I8Packed dot4U8Packed dpdx dpdxCoarse dpdxFine dpdy dpdyCoarse dpdyFine exp exp2
	extractBits faceForward firstLeadingBit firstTrailingBit floor fma fract frexp fwidth fwidthCoarse fwidthFine insertBits inverseSqrt ldexp length log log2 max min mix modf normalize pack2x16float
	pack2x16snorm pack2x16unorm pack4x8snorm pack4x8unorm pack4xI8 pack4xU8 pow quantizeToF16 radians reflect refract reverseBits round saturate select sign sin sinh smoothstep sqrt step storageBarrier tan
	tanh textureBarrier textureDimensions textureGather textureGatherCompare textureLoad textureNumLayers textureNumLevels textureNumSamples textureSample textureSampleBaseClampToEdge textureSampleBias
	textureSampleCompare textureSampleCompareLevel textureSampleGrad textureSampleLevel textureStore transpose trunc unpack2x16float unpack2x16snorm unpack2x16unorm unpack4x8snorm unpack4x8unorm unpack4xI8
	unpack4xU8 workgroupBarrier workgroupUniformLoad` );
/** types with a size in their name, the formats of textures, numbers with letters in them, and what a card may have beside the rest */
const OTHER = /^(vec[234][fuih]?|mat[234]x[234][fh]?|texture_\w+|subgroup\w+|quad\w+|(rgba?|bgra|rg|r)\d+\w*|0x[0-9a-f]+[ui]?|\d.*)$/i;
const word = /\b[A-Za-z_]\w*/g;

/** What the outermost level of a shader declares, by name, and what is wrong with its brackets. */
function outermost( code ) {

	const wrong = [], pieces = [], all = new Map();
	let deep = 0, from = 0;
	for ( let k = 0; k < code.length; k ++ ) {

		if ( code[ k ] === '{' ) deep ++;
		else if ( code[ k ] === '}' ) deep --;
		if ( deep < 0 ) return { all, wrong: [ 'a bracket closes that was never opened' ] };
		if ( deep === 0 && ( code[ k ] === '}' || code[ k ] === ';' ) ) { pieces.push( code.slice( from, k + 1 ) ); from = k + 1; }

	}
	if ( deep > 0 ) return { all, wrong: [ 'a bracket is not closed' ] };
	for ( const text of pieces ) {

		const name = text.match( /\b(?:fn|struct|alias|override|const|var(?:\s*<[^>]*>)?)\s+(\w+)/ )?.[ 1 ];
		if ( ! name ) continue;
		if ( all.has( name ) ) wrong.push( `${ name } is declared twice` );
		const bound = text.match( /@binding\(\s*(\d+)/ )?.[ 1 ], group = text.match( /@group\(\s*(\d+)/ )?.[ 1 ];
		// ( what follows a dot belongs to something, and what follows an @ is no name of the shader's )
		all.set( name, { text, bound: bound && `${ group ?? 0 }, ${ bound }`, asks: new Set( text.replace( /\.\s*[A-Za-z_]\w*/g, ' ' ).replace( /@\w+(\s*\([^)]*\))?/g, ' ' ).match( word ) ?? [] ) } );

	}
	return { all, wrong };

}

const bare = ( text ) => text.replace( /\/\*[\s\S]*?\*\//g, ' ' ).replace( /\/\/[^\n]*/g, '' );

export function faultsOf( text, entries ) {

	const { all, wrong } = outermost( bare( text ) );
	for ( const entry of entries ) {

		if ( ! all.has( entry ) ) { if ( wrong.length === 0 ) wrong.push( `there is no ${ entry }` ); continue; }
		const reached = new Set( [ entry ] ), at = new Map();
		for ( const name of reached ) for ( const asked of all.get( name ).asks ) if ( all.has( asked ) ) reached.add( asked );
		for ( const name of reached ) {

			const { bound } = all.get( name );
			if ( ! bound ) continue;
			if ( at.has( bound ) ) wrong.push( `${ entry } reaches ${ at.get( bound ) } and ${ name }, both bound at ${ bound }` );
			at.set( bound, name );

		}

	}
	for ( const [ name, { text: own, asks } ] of all ) {

		for ( const asked of asks ) if ( asked !== name && /^\s*(@\w+(\s*\([^)]*\))?\s*)*@(compute|vertex|fragment)\b/.test( all.get( asked )?.text ?? '' ) && new RegExp( `\\b${ asked }\\s*\\(` ).test( own ) ) wrong.push( `${ name } calls ${ asked }, an entry point` );
		const inside = new Set( [ ...own.matchAll( /\b(?:let|const|var(?:\s*<[^>]*>)?)\s+(\w+)|\b(\w+)\s*:/g ) ].map( ( m ) => m[ 1 ] ?? m[ 2 ] ) );
		for ( const asked of asks ) if ( ! all.has( asked ) && ! inside.has( asked ) && ! LANGUAGE.has( asked ) && ! BUILT_IN.has( asked ) && ! OTHER.test( asked ) ) wrong.push( `${ name } asks for ${ asked }, which nothing declares` );

	}
	return wrong;

}

/** The names alone that are declared twice, of a text with parts missing. */
const doublesOf = ( text ) => outermost( bare( text ) ).wrong.filter( ( w ) => w.endsWith( 'twice' ) );

// ---- the calls that put one together

function filesIn( folder ) {

	return existsSync( folder ) ? readdirSync( folder, { recursive: true } ).filter( ( f ) => f.endsWith( '.ts' ) ).map( ( f ) => path.join( folder, f ) ) : [];

}

/** The text and the entry points of a call that makes a shader; null: it is another one. */
function shaderOf( call, file ) {

	const { expression: by, arguments: [ , code, how, ...rest ] } = call, kind = ts.isPropertyAccessExpression( by ) ? by.name.text : by.getText();
	if ( ! code || ! ( ts.isPropertyAccessExpression( by ) ? kind === 'compute' || kind === 'render' : kind === 'run' && call.arguments.length > 3 ) ) return null;
	const parts = valueOf( code, file ), text = [ parts ].flat( 9 ).join( '\n' );
	if ( ! /@(compute|vertex|fragment)/.test( text ) ) return null;
	// ( how many cells it goes over may be one argument or three: the entry point is the text among them )
	if ( kind === 'run' ) return { text, entries: [ rest.find( ts.isStringLiteralLike )?.text ?? 'main' ] };
	if ( kind === 'compute' ) {

		if ( ! how ) return { text, entries: [ 'main' ] };
		// ( where the page chooses one: all there are )
		try { return { text, entries: [ valueOf( how, file ) ] }; } catch ( e ) { if ( ! ( e instanceof Unknown ) ) throw e; }
		return { text, entries: [ ...text.matchAll( /@compute[^{}]*?\bfn\s+(\w+)/g ) ].map( ( m ) => m[ 1 ] ) };

	}
	const state = how ? valueOf( how, file ) : {}, has = ( name ) => new RegExp( `\\bfn\\s+${ name }\\b` ).test( text );
	return { text, entries: [ state.vertex ?? 'vs', state.fragment ?? 'fs' ].filter( has ) };

}

/** What is wrong with those parts of a shader that the source tells, where it does not tell all. */
function faultsOfParts( call, file ) {

	partly = true;
	try {

		const shader = shaderOf( call, file );
		return shader ? doublesOf( shader.text ) : [];

	} catch ( e ) { if ( ! ( e instanceof Unknown ) ) throw e; return []; } finally { partly = false; }

}

let count = 0, faulty = 0;
const left = [], texts = new Map();
for ( const file of [ 'packages', 'demos', 'game' ].flatMap( ( f ) => filesIn( path.join( root, f ) ) ) ) {

	if ( ! /\.(compute|render)\(/.test( readFileSync( file, 'utf8' ) ) ) continue;
	const where = path.relative( root, file ), tell = ( node, wrong ) => {

		if ( wrong.length === 0 ) return;
		faulty ++;
		console.error( `${ where } ${ node.arguments[ 0 ].getText() }\n  ${ [ ...new Set( wrong ) ].slice( 0, 12 ).join( '\n  ' ) }` );

	}, visit = ( node ) => {

		if ( ts.isCallExpression( node ) ) try {

			const shader = shaderOf( node, file ), wrong = shader ? faultsOf( shader.text, shader.entries ) : [];
			if ( shader ) { count ++; texts.set( shader.text, `${ where } ${ node.arguments[ 0 ].getText() }` ); }
			tell( node, wrong );

		} catch ( e ) {

			if ( ! ( e instanceof Unknown ) ) throw e;
			left.push( `${ where } ${ node.arguments[ 0 ].getText().slice( 0, 60 ) }: ${ e.message }` );
			tell( node, faultsOfParts( node, file ) );

		}
		ts.forEachChild( node, visit );

	};
	visit( sourceOf( file ) );

}

// ---- each kind of fault, planted

const SOUND = `@group( 0 ) @binding( 0 ) var<uniform> how: vec4f; // how
@group( 0 ) @binding( 1 ) var into: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 1 ) var apart: texture_2d<f32>;
fn half_( v: f32 ) -> f32 { let w = v * 0.5; return w; }
@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) { textureStore( into, at.xy, vec4f( half_( how.x ) ) ); }
@compute @workgroup_size( 8 ) fn other() { let c = textureLoad( apart, vec2u( 0 ), 0 ); }`;
assert.deepEqual( faultsOf( SOUND, [ 'main', 'other' ] ), [], 'a sound shader is found faulty' );
for ( const [ text, other, says ] of [
	[ 'binding( 0 )', 'binding( 1 )', /both bound at 0, 1/ ],
	[ 'fn half_', 'const half_ = 2.0;\nfn half_', /half_ is declared twice/ ],
	[ 'how.x', 'now.x', /asks for now/ ],
	[ 'return w; }', 'return w;', /not closed/ ],
	[ 'return w; }', 'return w; } }', /never opened/ ],
	[ 'fn main', 'fn mine', /no main/ ],
	[ 'let c =', 'main( vec3u() ); let c =', /other calls main, an entry point/ ],
] ) assert.match( faultsOf( SOUND.replace( text, other ), [ 'main', 'other' ] ).join( '; ' ), says, `planted and not found: ${ other }` );
// ( and a name declared twice beside a part that only the page knows )
const PLANT = 'planted.ts';
sources.set( PLANT, ts.createSourceFile( PLANT, `const a = '@compute @workgroup_size( 8 ) fn main() {} fn same() {}', b = 'fn same() {}'; kit.compute( 'planted', [ a, page.tells, b ] );`, ts.ScriptTarget.Latest, true ) );
assert.deepEqual( faultsOfParts( sourceOf( PLANT ).statements[ 1 ].expression, PLANT ), [ 'same is declared twice' ], 'planted and not found: a name declared twice beside an unknown part' );

/** What a browser's compiler says is wrong in some texts. */
async function read( all ) {

	const { chromium } = await import( 'playwright' ), browser = await chromium.launch( { args: [ '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader' ] } );
	try {

		// ( WebGPU is given to secure pages alone: this one is nowhere )
		const page = await browser.newPage();
		await page.route( '**/*', ( route ) => route.fulfill( { contentType: 'text/html', body: '' } ) );
		await page.goto( 'http://localhost/' );
		return await page.evaluate( async ( texts ) => {

			const adapter = await navigator.gpu?.requestAdapter();
			if ( ! adapter ) throw new Error( 'this browser has no WebGPU' );
			const device = await adapter.requestDevice( { requiredFeatures: [ ...adapter.features ].filter( ( f ) => ! f.startsWith( 'chromium' ) ) } ), said = [];
			for ( const { where, text } of texts ) {

				device.pushErrorScope( 'validation' );
				const { messages } = await device.createShaderModule( { code: text } ).getCompilationInfo();
				await device.popErrorScope();
				for ( const { type, message, lineNum } of messages ) if ( type === 'error' ) said.push( { where, message, line: text.split( '\n' )[ lineNum - 1 ]?.trim().slice( 0, 160 ) ?? '' } );

			}
			return said;

		}, all );

	} finally { await browser.close(); }

}
if ( into ) writeFileSync( into, JSON.stringify( [ ...texts ].map( ( [ text, where ] ) => ( { where, text } ) ) ) );
if ( compiler ) {

	// ( only what it is told itself counts: a compiler that reads nothing would find nothing )
	const said = await read( [ { where: 'planted', text: SOUND.replace( 'v * 0.5', 'v > 0.5 & v < 1.0' ) }, ...[ ...texts ].map( ( [ text, where ] ) => ( { where, text } ) ) ] );
	assert( said.some( ( { where } ) => where === 'planted' ), 'planted and not found: two comparisons with no brackets' );
	for ( const { where, message, line } of said ) if ( where !== 'planted' ) { faulty ++; console.log( `${ where }: ${ message }: ${ line }` ); }
	console.log( `verify-shaders: ${ texts.size } read by a compiler` );

}
if ( args.includes( '--left' ) ) console.log( left.join( '\n' ) );
console.log( `verify-shaders: ${ count } shaders looked through, ${ faulty } faulty; ${ left.length } known only as the page runs ( ${ assertions() } assertions )` );
process.exit( faulty > 0 ? 1 : 0 );
