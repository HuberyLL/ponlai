// The campfire bake's second step: the recorded frames packed into the looping asset the playback reads.
//
// tools/render/bake-campfire.mjs `pack` runs it on the frames `record` wrote (<out>/raw/: each frame
// the heat and the flame lifetime of fire-pro's fine cells and the smoke of its coarse ones, as half
// floats, over a fixed box; meta.json the lattice, the box and the preset's options). The asset's
// layout is packages/render/fire/FireFormat.ts's header. In order:
// - each fine cell's glow, clamp( 5 life, 0, 1 ), and temperature share, h / ( h + 2 ) (fire-pro's
//   fire-emission.wgsl); the smoke smoothed by [ 1, 2, 1 ] / 4 along each axis, as fire-pro's
//   renderer smooths it before it draws (lighting.wgsl `smoothSmoke`);
// - the flame kept on the fine lattice (5 cm), in its own box: every cell a frame of the loop glows
//   in, a cell more each way; for the light alone, also averaged onto the smoke's lattice (2 x 2 x 2
//   fine cells a voxel: the glow's mean, the temperature's mean weighted by the glow);
// - the box cut to `width` x `height` x `width` metres round the fire, the smoke faded to nothing
//   over `edgeFade` metres inside its sides and top (the flame lies well inside it);
// - the loop: `loop` frames, the first `fade` of them crossfaded from the frames that follow the
//   loop's end into the loop's start, so the last frame runs into the first;
// - quantised to a byte a channel (the smoke as the square root of its share of the largest);
// - each frame's light, summed over the quantised voxels as the playback decodes them, and the box
//   of what it holds (the flame where it glows, the smoke from a coded 8), which the playback
//   marches through;
// - the smoke's lattice keeps the temperature share beside the density (the coarse share above),
//   which the hot soot over the flame glows at;
// - the smoke's box cut to what the loop holds;
// - the whole file gzipped.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { blackbodyTable, emission, encodeFire } from '../../../packages/render/fire/FireFormat.ts';

const HALF = new Float32Array( 65536 );
for ( let h = 0; h < 65536; h ++ ) {

	const e = ( h >> 10 ) & 31, m = h & 1023, s = h & 32768 ? - 1 : 1;
	HALF[ h ] = s * ( e === 0 ? m * 2 ** - 24 : e === 31 ? 0 : ( 1 + m / 1024 ) * 2 ** ( e - 15 ) );

}

// sRGB hex to linear rgb, as three's Color takes a CSS colour
function linearColour( hex ) {

	const v = parseInt( hex.slice( 1 ), 16 );
	return [ v >> 16, ( v >> 8 ) & 255, v & 255 ].map( ( c ) => {

		const s = c / 255;
		return s <= 0.04045 ? s / 12.92 : ( ( s + 0.055 ) / 1.055 ) ** 2.4;

	} );

}

// [ 1, 2, 1 ] / 4 along each axis of a dense box, zero outside it
function smooth( a, [ nx, ny, nz ] ) {

	let src = a;
	for ( const axis of [ 0, 1, 2 ] ) {

		const out = new Float32Array( src.length );
		const step = axis === 0 ? 1 : axis === 1 ? nx : nx * ny, n = [ nx, ny, nz ][ axis ];
		for ( let z = 0; z < nz; z ++ ) for ( let y = 0; y < ny; y ++ ) for ( let x = 0; x < nx; x ++ ) {

			const i = ( z * ny + y ) * nx + x, c = [ x, y, z ][ axis ];
			out[ i ] = 0.5 * src[ i ] + ( c > 0 ? 0.25 * src[ i - step ] : 0 ) + ( c < n - 1 ? 0.25 * src[ i + step ] : 0 );

		}
		src = out;

	}
	return src;

}

/** Packs `raw`'s frames into `asset`; writes `out`/pack.json. */
export async function pack( { raw, out, asset, loop, fade, width, height, edgeFade } ) {

	const meta = JSON.parse( readFileSync( path.join( raw, 'meta.json' ), 'utf8' ) );
	const ratio = meta.brickCells / meta.smokeBrickCells;
	const [ sx, sy, sz ] = meta.box.size;
	const coarse = [ sx / ratio, sy / ratio, sz / ratio ];
	const [ cx, cy, cz ] = coarse;
	const cells = cx * cy * cz;
	const cell = meta.voxel * ratio;
	const options = meta.options;
	const look = {
		temperature: options.flame.temperature, brightness: options.flame.brightness, opacity: options.flame.opacity,
		sootGlow: options.flame.sootGlow, smokeDensity: options.smoke.density, smokeAlbedo: linearColour( options.smoke.color ),
		anisotropy: options.smoke.scattering,
		// fire-pro's scene light: its emission's sum times twice its lighting intensity (SceneLights)
		light: 2 * options.lighting.intensity,
	};
	// every frame onto the smoke's lattice: glow, temperature share, smoke
	const frames = [];
	for ( let f = 0; f < meta.count; f ++ ) {

		const bytes = readFileSync( path.join( raw, `frame-${ String( f ).padStart( 4, '0' ) }.bin` ) );
		const bits = new Uint16Array( bytes.buffer, bytes.byteOffset, bytes.byteLength / 2 );
		const fine = sx * sy * sz;
		const glow = new Float32Array( cells ), share = new Float32Array( cells ), plain = new Float32Array( cells );
		// (the fine fields as bytes, the asset's own precision: a frame's float fields took 4 MiB)
		const fineGlow = new Uint8Array( fine ), fineShare = new Uint8Array( fine );
		for ( let z = 0; z < sz; z ++ ) for ( let y = 0; y < sy; y ++ ) for ( let x = 0; x < sx; x ++ ) {

			const j = ( ( z * sy + y ) * sx + x ) * 2;
			const heat = Math.max( 0, HALF[ bits[ j ] ] ), g = Math.min( Math.max( 5 * HALF[ bits[ j + 1 ] ], 0 ), 1 );
			const t = heat / ( heat + 2 );
			fineGlow[ j / 2 ] = Math.round( g * 255 ); fineShare[ j / 2 ] = Math.round( t * 255 );
			const k = ( ( z / ratio | 0 ) * cy + ( y / ratio | 0 ) ) * cx + ( x / ratio | 0 );
			glow[ k ] += g; share[ k ] += g * t; plain[ k ] += t;

		}
		const per = ratio ** 3;
		for ( let k = 0; k < cells; k ++ ) {

			share[ k ] = glow[ k ] > 1e-6 ? share[ k ] / glow[ k ] : plain[ k ] / per;
			glow[ k ] /= per;

		}
		const smoke = new Float32Array( cells );
		for ( let k = 0; k < cells; k ++ ) smoke[ k ] = Math.max( 0, HALF[ bits[ fine * 2 + k ] ] );
		frames.push( { glow, share, smoke: smooth( smoke, coarse ), fineGlow, fineShare } );

	}
	// the box: `width` across (x and z, centred on the fire's foot), `height` up; the smoke faded to
	// nothing over `fade` metres inside its sides and top, so the cut never shows as an edge
	const keep = [ width, height, width ].map( ( m ) => Math.round( m / cell ) );
	const lo = [ 0, 1, 2 ].map( ( a ) => a === 1 ? - meta.box.origin[ 1 ] / ratio : Math.round( - meta.box.origin[ a ] / ratio - width / cell / 2 ) );
	const size = keep;
	for ( let a = 0; a < 3; a ++ ) if ( lo[ a ] < 0 || lo[ a ] + size[ a ] > coarse[ a ] ) throw new Error( `the box (${ width } x ${ height } m) is larger than the recording's` );
	const ramp = ( v, n ) => Math.min( 1, Math.max( 0, ( Math.min( v + 0.5, n - v - 0.5 ) ) * cell / edgeFade ) );
	let kept = 0, total = 0, glowKept = 0, glowTotal = 0;
	for ( const frame of frames ) for ( let z = 0; z < cz; z ++ ) for ( let y = 0; y < cy; y ++ ) for ( let x = 0; x < cx; x ++ ) {

		const k = ( z * cy + y ) * cx + x;
		const ix = x - lo[ 0 ], iy = y - lo[ 1 ], iz = z - lo[ 2 ];
		const inside = ix >= 0 && iy >= 0 && iz >= 0 && ix < size[ 0 ] && iy < size[ 1 ] && iz < size[ 2 ];
		const w = inside ? Math.min( ramp( ix, size[ 0 ] ), ramp( iz, size[ 2 ] ), Math.min( 1, ( size[ 1 ] - iy - 0.5 ) * cell / edgeFade ) ) : 0;
		total += frame.smoke[ k ]; glowTotal += frame.glow[ k ];
		if ( inside ) glowKept += frame.glow[ k ];
		frame.smoke[ k ] *= w;
		kept += frame.smoke[ k ];

	}
	console.log( `box: ${ size.join( ' x ' ) } voxels of ${ cell } m (${ width } x ${ height } x ${ width } m); it keeps ${ ( 100 * glowKept / glowTotal ).toFixed( 2 ) }% of the flame, ${ ( 100 * kept / total ).toFixed( 1 ) }% of the smoke after the fade` );
	// the loop, its start crossfaded from what follows its end
	const length = loop ? Number( loop ) : frames.length - fade;
	if ( length + fade > frames.length ) throw new Error( `a loop of ${ length } and a fade of ${ fade } need ${ length + fade } frames; ${ frames.length } recorded` );
	// the flame's own box on the fine lattice: every cell any frame of the loop (or the frames its
	// start fades from) glows in, a cell more each way
	const flameLo = [ sx, sy, sz ], flameHi = [ - 1, - 1, - 1 ];
	for ( let f = 0; f < length + fade; f ++ ) {

		const g = frames[ f ].fineGlow;
		for ( let z = 0; z < sz; z ++ ) for ( let y = 0; y < sy; y ++ ) for ( let x = 0; x < sx; x ++ ) {

			if ( g[ ( z * sy + y ) * sx + x ] === 0 ) continue;
			const c = [ x, y, z ];
			for ( let a = 0; a < 3; a ++ ) { flameLo[ a ] = Math.min( flameLo[ a ], c[ a ] ); flameHi[ a ] = Math.max( flameHi[ a ], c[ a ] ); }

		}

	}
	for ( let a = 0; a < 3; a ++ ) { flameLo[ a ] = Math.max( 0, flameLo[ a ] - 1 ); flameHi[ a ] = Math.min( [ sx, sy, sz ][ a ] - 1, flameHi[ a ] + 1 ); }
	const flameSize = [ 0, 1, 2 ].map( ( a ) => flameHi[ a ] - flameLo[ a ] + 1 );
	const fineCell = meta.voxel;
	const flameOrigin = [ 0, 1, 2 ].map( ( a ) => ( meta.box.origin[ a ] + flameLo[ a ] ) * fineCell );
	const flameVoxels = flameSize[ 0 ] * flameSize[ 1 ] * flameSize[ 2 ];
	console.log( `flame: ${ flameSize.join( ' x ' ) } voxels of ${ fineCell } m` );
	const voxels = size[ 0 ] * size[ 1 ] * size[ 2 ];
	const smokeOrigin = [ 0, 1, 2 ].map( ( c ) => ( meta.box.origin[ c ] / ratio + lo[ c ] ) * cell );
	let smokeMax = 0;
	for ( let f = 0; f < length; f ++ ) for ( const v of frames[ f ].smoke ) smokeMax = Math.max( smokeMax, v );
	const flameBytes = new Uint8Array( length * flameVoxels * 2 );
	const smokeBytes = new Uint8Array( length * voxels * 2 );
	const table = blackbodyTable( look );
	const intensity = [], centre = [], bounds = [], rgb = [ 0, 0, 0 ];
	const volume = cell ** 3;
	for ( let f = 0; f < length; f ++ ) {

		const a = frames[ f ], b = f < fade ? frames[ length + f ] : null, w = b ? ( f + 0.5 ) / fade : 1;
		// what the frame holds (m from the foot): where the flame glows or the smoke shows
		const holdLo = [ Infinity, Infinity, Infinity ], holdHi = [ - Infinity, - Infinity, - Infinity ];
		const hold = ( p0, p1 ) => {

			for ( let c = 0; c < 3; c ++ ) { holdLo[ c ] = Math.min( holdLo[ c ], p0[ c ] ); holdHi[ c ] = Math.max( holdHi[ c ], p1[ c ] ); }

		};
		// the flame at its own resolution: glow and temperature share, the start's fade as the coarse's
		for ( let z = 0; z < flameSize[ 2 ]; z ++ ) for ( let y = 0; y < flameSize[ 1 ]; y ++ ) for ( let x = 0; x < flameSize[ 0 ]; x ++ ) {

			const k = ( ( z + flameLo[ 2 ] ) * sy + y + flameLo[ 1 ] ) * sx + x + flameLo[ 0 ];
			let glow = a.fineGlow[ k ] / 255, share = a.fineShare[ k ] / 255;
			if ( b ) {

				const bg = b.fineGlow[ k ] / 255, bs = b.fineShare[ k ] / 255;
				const g = glow * w + bg * ( 1 - w );
				share = g > 1e-6 ? ( glow * w * share + bg * ( 1 - w ) * bs ) / g : share * w + bs * ( 1 - w );
				glow = g;

			}
			const o = ( f * flameVoxels + ( z * flameSize[ 1 ] + y ) * flameSize[ 0 ] + x ) * 2;
			flameBytes[ o ] = Math.round( Math.min( glow, 1 ) * 255 );
			flameBytes[ o + 1 ] = Math.round( Math.min( share, 1 ) * 255 );
			if ( flameBytes[ o ] > 0 ) {

				const p = [ x, y, z ].map( ( v, c ) => flameOrigin[ c ] + v * fineCell );
				hold( p, p.map( ( v ) => v + fineCell ) );

			}

		}
		// the smoke, and the light from the coarse lattice (the flame averaged onto it) as the
		// playback's emission gives it
		const sum = [ 0, 0, 0 ], at = [ 0, 0, 0 ];
		let weight = 0;
		for ( let z = 0; z < size[ 2 ]; z ++ ) for ( let y = 0; y < size[ 1 ]; y ++ ) for ( let x = 0; x < size[ 0 ]; x ++ ) {

			const k = ( ( z + lo[ 2 ] ) * cy + y + lo[ 1 ] ) * cx + x + lo[ 0 ];
			let glow = a.glow[ k ], share = a.share[ k ], smoke = a.smoke[ k ];
			if ( b ) {

				const g = glow * w + b.glow[ k ] * ( 1 - w );
				share = g > 1e-6 ? ( glow * w * share + b.glow[ k ] * ( 1 - w ) * b.share[ k ] ) / g : share * w + b.share[ k ] * ( 1 - w );
				glow = g;
				smoke = smoke * w + b.smoke[ k ] * ( 1 - w );

			}
			const o = ( f * voxels + ( z * size[ 1 ] + y ) * size[ 0 ] + x ) * 2;
			smokeBytes[ o ] = Math.round( Math.sqrt( Math.min( smoke / smokeMax, 1 ) ) * 255 );
			// the gas's temperature share here, the hot soot's over the flame (where the flame's glow ends)
			smokeBytes[ o + 1 ] = Math.round( Math.min( share, 1 ) * 255 );
			// (the smoke counts as held from a coded 8: a density under a thousandth of the largest)
			if ( smokeBytes[ o ] >= 8 ) {

				const p = [ x, y, z ].map( ( v, c ) => smokeOrigin[ c ] + v * cell );
				hold( p, p.map( ( v ) => v + cell ) );

			}
			const q = smokeBytes[ o ] / 255;
			emission( Math.round( Math.min( glow, 1 ) * 255 ) / 255, smokeBytes[ o + 1 ] / 255, q * q * smokeMax, look, table, rgb );
			const lum = 0.2126 * rgb[ 0 ] + 0.7152 * rgb[ 1 ] + 0.0722 * rgb[ 2 ];
			for ( let c = 0; c < 3; c ++ ) sum[ c ] += rgb[ c ] * volume;
			weight += lum;
			at[ 0 ] += lum * ( x + 0.5 ); at[ 1 ] += lum * ( y + 0.5 ); at[ 2 ] += lum * ( z + 0.5 );

		}
		intensity.push( ...sum );
		centre.push( ...at.map( ( v, c ) => weight > 0 ? smokeOrigin[ c ] + v / weight * cell : smokeOrigin[ c ] + size[ c ] * cell / 2 ) );
		if ( holdLo[ 0 ] > holdHi[ 0 ] ) { holdLo.fill( 0 ); holdHi.fill( 0 ); }
		bounds.push( ...holdLo.map( ( v ) => + v.toFixed( 3 ) ), ...holdHi.map( ( v ) => + v.toFixed( 3 ) ) );

	}
	// the smoke's box cut to what the loop holds (a coded byte over 0), a voxel more each way
	const cropLo = [ size[ 0 ], size[ 1 ], size[ 2 ] ], cropHi = [ - 1, - 1, - 1 ];
	for ( let f = 0; f < length; f ++ ) for ( let z = 0; z < size[ 2 ]; z ++ ) for ( let y = 0; y < size[ 1 ]; y ++ ) for ( let x = 0; x < size[ 0 ]; x ++ ) {

		if ( smokeBytes[ ( f * voxels + ( z * size[ 1 ] + y ) * size[ 0 ] + x ) * 2 ] === 0 ) continue;
		const c = [ x, y, z ];
		for ( let a = 0; a < 3; a ++ ) { cropLo[ a ] = Math.min( cropLo[ a ], c[ a ] ); cropHi[ a ] = Math.max( cropHi[ a ], c[ a ] ); }

	}
	for ( let a = 0; a < 3; a ++ ) { cropLo[ a ] = Math.max( 0, cropLo[ a ] - 1 ); cropHi[ a ] = Math.min( size[ a ] - 1, cropHi[ a ] + 1 ); }
	const cropSize = [ 0, 1, 2 ].map( ( a ) => cropHi[ a ] - cropLo[ a ] + 1 );
	const cropVoxels = cropSize[ 0 ] * cropSize[ 1 ] * cropSize[ 2 ];
	const smokeCropped = new Uint8Array( length * cropVoxels * 2 );
	for ( let f = 0; f < length; f ++ ) for ( let z = 0; z < cropSize[ 2 ]; z ++ ) for ( let y = 0; y < cropSize[ 1 ]; y ++ ) {

		const from = ( f * voxels + ( ( z + cropLo[ 2 ] ) * size[ 1 ] + y + cropLo[ 1 ] ) * size[ 0 ] + cropLo[ 0 ] ) * 2;
		const to = ( f * cropVoxels + ( z * cropSize[ 1 ] + y ) * cropSize[ 0 ] ) * 2;
		smokeCropped.set( smokeBytes.subarray( from, from + cropSize[ 0 ] * 2 ), to );

	}
	const cropOrigin = smokeOrigin.map( ( v, a ) => + ( v + cropLo[ a ] * cell ).toFixed( 4 ) );
	console.log( `smoke: ${ cropSize.join( ' x ' ) } voxels of ${ cell } m, cut from ${ size.join( ' x ' ) }` );
	const header = {
		version: 4, frames: length, fps: 60 / meta.every,
		flame: { cell: fineCell, size: flameSize, origin: flameOrigin },
		smoke: { cell, size: cropSize, origin: cropOrigin },
		smokeScale: smokeMax, look, intensity, centre, bounds,
	};
	// gzip: the empty voxels, most of them, take next to nothing (the playback inflates it as it loads)
	const body = new Uint8Array( flameBytes.length + smokeCropped.length );
	body.set( flameBytes, 0 );
	body.set( smokeCropped, flameBytes.length );
	const file = gzipSync( encodeFire( header, body ), { level: 9 } );
	mkdirSync( path.dirname( asset ), { recursive: true } );
	writeFileSync( asset, file );
	const lum = ( i ) => 0.2126 * intensity[ i * 3 ] + 0.7152 * intensity[ i * 3 + 1 ] + 0.0722 * intensity[ i * 3 + 2 ];
	const lums = Array.from( { length }, ( _, i ) => lum( i ) );
	const mean = lums.reduce( ( s, v ) => s + v, 0 ) / length;
	console.log( `loop: ${ length } frames at ${ header.fps } a second (${ ( length / header.fps ).toFixed( 2 ) } s), its first ${ fade } crossfaded from the ${ fade } after its end` );
	console.log( `light: mean luminous intensity ${ mean.toPrecision( 4 ) }, from ${ Math.min( ...lums ).toPrecision( 4 ) } to ${ Math.max( ...lums ).toPrecision( 4 ) }; smoke scale ${ smokeMax.toPrecision( 4 ) }` );
	console.log( `asset: ${ asset } (${ ( file.length / 1048576 ).toFixed( 2 ) } MiB)` );
	writeFileSync( path.join( out, 'pack.json' ), JSON.stringify( { ...header, luminous: lums }, null, '\t' ) );

}
