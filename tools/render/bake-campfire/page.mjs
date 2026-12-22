// The campfire bake's browser page: fire-pro's editor stepped by hand, its flame and smoke read back into a dense box.
//
// tools/render/bake-campfire.mjs serves this module from its own Vite server, with `@fire-pro`
// aliased to a clone of threejs-fire-pro, and drives it through `window.bake`.
//
// The runtime's animation loop is paused: `step` waits for the GPU, so the bake is the same however
// fast the machine draws. `read` copies the simulation's sparse pools to the CPU: the field pool
// (rgba16float: smoke or this step's smoke production, heat, flame lifetime, fuel), the smoke pool
// (r16float, at a coarser lattice when the preset's smokeDivisor is 2), each brick id's page and
// each tile slot's coordinates. Fire-pro's pool.wgsl and volume-common.wgsl give the layout: a
// brick's slot `(page & 255, page >> 8 & 255, page >> 16)` holds its cells plus one apron texel a
// side, a tile slot holds 4^3 bricks, brick id = slot x 64 + x + 4 y + 16 z.
import { SimulationRuntime } from '@fire-pro/editor/runtime.ts';
import preset from '@fire-pro/editor/presets/campfire.json';

let runtime = null, document_ = null, fluid = null, device = null, box = null, container = null;

const frames = ( n ) => new Promise( ( resolve ) => {

	let left = n;
	const tick = () => ( -- left <= 0 ? resolve() : requestAnimationFrame( tick ) );
	requestAnimationFrame( tick );

} );

/** `wind`: keep the preset's wind force (off, the flame stands upright). `box`: the fine cells kept,
 * in fire-pro's voxels (a whole number of coarse cells). Returns the lattice's facts. */
async function start( { wind = false, box: cells, width = 640, height = 360 } ) {

	const doc = structuredClone( preset );
	if ( ! wind ) doc.forces = doc.forces.filter( ( force ) => force.options.type !== 'wind' );
	document_ = doc;
	container = document.createElement( 'div' );
	Object.assign( container.style, { width: `${ width }px`, height: `${ height }px`, position: 'absolute', left: '0', top: '0' } );
	document.body.style.margin = '0';
	document.body.append( container );
	runtime = new SimulationRuntime( container, doc );
	runtime.paused = true;
	await runtime.initialize();
	const simulation = runtime.live.simulation;
	// private in TypeScript only
	fluid = simulation.fluid;
	device = fluid.device;
	box = cells;
	return {
		voxel: fluid.voxelSize, brickCells: fluid.brickCells, smokeBrickCells: fluid.smokeBrickCells,
		forces: doc.forces.map( ( force ) => force.options.type ), options: simulation.getOptions(),
	};

}

/** Each step is finished on the GPU before the next. */
async function step( n ) {

	for ( let i = 0; i < n; i ++ ) {

		runtime.advance( 1 / 60 );
		await device.queue.onSubmittedWorkDone();
		// the simulation's own readbacks (its content measurements) land between steps
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

	}

}

// rows padded to 256 bytes
function copyTexture( encoder, texture, texel ) {

	const bytesPerRow = Math.ceil( texture.width * texel / 256 ) * 256;
	const size = bytesPerRow * texture.height * texture.depthOrArrayLayers;
	const buffer = device.createBuffer( { size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ } );
	encoder.copyTextureToBuffer( { texture }, { buffer, bytesPerRow, rowsPerImage: texture.height }, [ texture.width, texture.height, texture.depthOrArrayLayers ] );
	return { buffer, bytesPerRow, height: texture.height };

}

const HALF = new Float32Array( 65536 );
for ( let h = 0; h < 65536; h ++ ) {

	const e = ( h >> 10 ) & 31, m = h & 1023, s = h & 32768 ? - 1 : 1;
	HALF[ h ] = s * ( e === 0 ? m * 2 ** - 24 : e === 31 ? ( m ? NaN : Infinity ) : ( 1 + m / 1024 ) * 2 ** ( e - 15 ) );

}

/** Posts the state as frame `index` to the tool's server. Returns the bounds (fine cells) of the
 * flame and the smoke over the whole grid, not only the box, so the tool sees what the box cuts
 * off. */
async function read( index ) {

	const field = fluid.field, smoke = fluid.smoke, bricks = fluid.renderBricks;
	const tiles = bricks.tiles.slice();
	const encoder = device.createCommandEncoder();
	const f = copyTexture( encoder, field, 8 );
	const separate = smoke !== field;
	const s = separate ? copyTexture( encoder, smoke, 2 ) : null;
	const pages = device.createBuffer( { size: bricks.pages.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ } );
	encoder.copyBufferToBuffer( bricks.pages, 0, pages, 0, bricks.pages.size );
	device.queue.submit( [ encoder.finish() ] );
	await Promise.all( [ f.buffer.mapAsync( GPUMapMode.READ ), s?.buffer.mapAsync( GPUMapMode.READ ), pages.mapAsync( GPUMapMode.READ ) ] );
	const fieldBits = new Uint16Array( f.buffer.getMappedRange() );
	const smokeBits = s ? new Uint16Array( s.buffer.getMappedRange() ) : null;
	const pageOf = new Int32Array( pages.getMappedRange() );
	const n = fluid.brickCells, shift = Math.log2( n ), edge = n + 1;
	const sn = separate ? fluid.smokeBrickCells : n, sedge = sn + 1, ratio = n / sn;
	const [ ox, oy, oz ] = box.origin, [ sx, sy, sz ] = box.size;
	const cx = sx / ratio, cy = sy / ratio, cz = sz / ratio;
	const fine = new Uint16Array( sx * sy * sz * 2 );
	const coarse = new Uint16Array( cx * cy * cz );
	const flame = { lo: [ Infinity, Infinity, Infinity ], hi: [ - Infinity, - Infinity, - Infinity ] };
	const smokeBounds = { lo: [ Infinity, Infinity, Infinity ], hi: [ - Infinity, - Infinity, - Infinity ] };
	const grow = ( b, x, y, z ) => {

		b.lo[ 0 ] = Math.min( b.lo[ 0 ], x ); b.lo[ 1 ] = Math.min( b.lo[ 1 ], y ); b.lo[ 2 ] = Math.min( b.lo[ 2 ], z );
		b.hi[ 0 ] = Math.max( b.hi[ 0 ], x ); b.hi[ 1 ] = Math.max( b.hi[ 1 ], y ); b.hi[ 2 ] = Math.max( b.hi[ 2 ], z );

	};
	// offsets in half floats in the copies: an image's and a row's, a texel 4 (field) or 1 (smoke)
	const fRow = f.bytesPerRow / 2, fImage = fRow * f.height;
	const sRow = s ? s.bytesPerRow / 2 : 0, sImage = s ? sRow * s.height : 0;
	let slots = 0;
	for ( let t = 0; t < tiles.length / 4; t ++ ) for ( let l = 0; l < 64; l ++ ) {

		const page = pageOf[ t * 64 + l ];
		if ( page === undefined || page < 0 ) continue;
		slots ++;
		const bx = tiles[ t * 4 ] * 4 + ( l & 3 ), by = tiles[ t * 4 + 1 ] * 4 + ( ( l >> 2 ) & 3 ), bz = tiles[ t * 4 + 2 ] * 4 + ( l >> 4 );
		const px = ( page & 255 ) * edge, py = ( ( page >> 8 ) & 255 ) * edge, pz = ( page >> 16 ) * edge;
		for ( let z = 0; z < n; z ++ ) for ( let y = 0; y < n; y ++ ) for ( let x = 0; x < n; x ++ ) {

			const k = ( pz + z ) * fImage + ( py + y ) * fRow + ( px + x ) * 4;
			const heat = fieldBits[ k + 1 ], life = fieldBits[ k + 2 ];
			const wx = ( bx << shift ) + x, wy = ( by << shift ) + y, wz = ( bz << shift ) + z;
			if ( HALF[ life ] > 0.001 ) grow( flame, wx, wy, wz );
			const ix = wx - ox, iy = wy - oy, iz = wz - oz;
			if ( ix < 0 || iy < 0 || iz < 0 || ix >= sx || iy >= sy || iz >= sz ) continue;
			const j = ( ( iz * sy + iy ) * sx + ix ) * 2;
			fine[ j ] = heat;
			fine[ j + 1 ] = life;

		}
		const spx = ( page & 255 ) * sedge, spy = ( ( page >> 8 ) & 255 ) * sedge, spz = ( page >> 16 ) * sedge;
		for ( let z = 0; z < sn; z ++ ) for ( let y = 0; y < sn; y ++ ) for ( let x = 0; x < sn; x ++ ) {

			const value = s
				? smokeBits[ ( spz + z ) * sImage + ( spy + y ) * sRow + spx + x ]
				: fieldBits[ ( spz + z ) * fImage + ( spy + y ) * fRow + ( spx + x ) * 4 ];
			const wx = bx * sn + x, wy = by * sn + y, wz = bz * sn + z;
			if ( HALF[ value ] > 0.02 ) grow( smokeBounds, wx * ratio, wy * ratio, wz * ratio );
			const ix = wx - ox / ratio, iy = wy - oy / ratio, iz = wz - oz / ratio;
			if ( ix < 0 || iy < 0 || iz < 0 || ix >= cx || iy >= cy || iz >= cz ) continue;
			coarse[ ( iz * cy + iy ) * cx + ix ] = value;

		}

	}
	f.buffer.destroy();
	s?.buffer.destroy();
	pages.destroy();
	const body = new Uint8Array( fine.byteLength + coarse.byteLength );
	body.set( new Uint8Array( fine.buffer ), 0 );
	body.set( new Uint8Array( coarse.buffer ), fine.byteLength );
	const response = await fetch( `/__bake-campfire/frame?index=${ index }`, { method: 'POST', body } );
	if ( ! response.ok ) throw new Error( `frame ${ index }: the server answered ${ response.status }` );
	return { slots, flame, smoke: smokeBounds, time: fluid.time };

}

/** fire-pro's own rendering, with its scene's sky, sun and fill lights on (`sky`) or off, at `width`
 * x `height` CSS px; `eye` and `target` in m. */
async function view( { eye, target, sky, width, height, fov = 44 } ) {

	Object.assign( container.style, { width: `${ width }px`, height: `${ height }px` } );
	await runtime.apply( { ...document_, scene: { ...document_.scene, sky } } );
	runtime.camera.fov = fov;
	runtime.camera.position.set( ...eye );
	runtime.controls.target.set( ...target );
	runtime.controls.enableDamping = false;
	runtime.controls.update();
	runtime.camera.updateProjectionMatrix();
	await frames( 8 );

}

export const bake = { start, step, read, view };
window.bake = bake;
