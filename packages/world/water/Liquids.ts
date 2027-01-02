// What the waters of a world are made of. A liquid is a row of numbers, and one way of drawing serves them all: clear water with a net of light in it,
// milk that is stirred, lava under its crust, a sea with stars in it.
//
// Which one lies where is told by a small map of the whole world, once for its seas, which go over into each
// other, and once for what stands and runs on its land, where one ends and the next begins ( tools/world/waters.mjs ). What a liquid does is told by three
// things: what it is made of, water.wgsl lights that; what lies on it, for foam, crust, cream and scum are drawn as one, surface.wgsl; and how it moves.
import { BUFFER, halfOf, TEXTURE, type Bindings, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { POURED } from '../land/format.ts';
import type { Vec } from '../maths.ts';
import code from './liquids.wgsl?raw';
import patterned from './patterns.wgsl?raw';

/** what a shader that asks for them begins with */
export const LIQUID = code;

/** What a liquid is like. Colours are shares of light; what glows is told for a night's lens ( `NIGHT` ). */
export interface Liquid {
	/** what a metre of it takes of the light that goes through; how soon its own light fills one; and that light, as a share of what a white card sends back */
	takes: Vec;
	fills: Vec;
	own: Vec;
	/** the same full of bubbles, and what lies on it: foam, or its own skin */
	milk: Vec;
	skin: Vec;
	/** how much of a mirror it is, of its own colour, as metal is */
	metal: number;
	/** the light that comes from inside, and what the skin on it takes of that */
	glow: Vec;
	dims: Vec;
	/** whether that skin is dry, 0, or wet and mirrors as the liquid does, 1 */
	gloss: number;
	/** that of the veins in it, how large their pattern is, metres, and whether they stand as a net, 0, or strike, 1 */
	veins: Vec;
	vein: number;
	flickers: number;
	/** how many stars hang in it */
	stars: number;
	/** how much steam creeps over it, and how many lights float in that, 0 to 1 ( steam.wgsl, motes.wgsl ) */
	mist: number;
	motes: number;
	/** how much of its waves it has, 1 water; how sluggish it is, 0 water, 1 lava; and how many bubbles rise in it */
	waves: number;
	stiff: number;
	boils: number;
	/** the skin: how much of it that covers, 0 to 1; how large its pattern is, metres; whether it is stirred in, 0, or lies in plates with cracks between them, 1; how far it stands out, metres; how gradually it begins, 0 to 1 */
	covers: number;
	size: number;
	cracked: number;
	relief: number;
	soft: number;
}

const NONE: Vec = [ 0, 0, 0 ];
/** clear water with nothing in it; what follows is told by what is another in it */
const WATER: Liquid = {
	takes: [ 0.18, 0.0738, 0.038 ], fills: [ 0.6, 0.3, 0.35 ], own: [ 0, 0.0748, 0.0959 ], milk: [ 0.13, 0.46, 0.52 ], skin: [ 0.86, 0.88, 0.89 ], metal: 0,
	glow: NONE, dims: NONE, gloss: 0, veins: NONE, vein: 6, flickers: 0, stars: 0, mist: 0, motes: 0, waves: 1, stiff: 0, boils: 0, covers: 0, size: 4, cracked: 0, relief: 0, soft: 0.3,
};
const CLEAR: Liquid = { ...WATER, takes: [ 0.32, 0.075, 0.07 ], fills: [ 0.8, 0.3, 0.3 ], own: [ 0.0063, 0.025, 0.0219 ], milk: [ 0.36, 0.5, 0.48 ], skin: [ 0.84, 0.86, 0.86 ] };
/** What a world has that names no other: the water of the sea and of rivers, in the numbers of the pages that show them ( demos/scenes/cove, demos/scenes/glade ). */
export const PLAIN: Readonly<Record<'sea' | 'land', Liquid>> = {
	sea: WATER,
	land: CLEAR,
};
const takesOf = ( { takes }: Liquid ): string => takes.join( ', ' );
/** What the light asks that falls on what lies under water: how deep that is, told with whether it is water of the land, and what a metre of it takes. Another liquid's depth is told as that of so much plain water as takes the same ( sunken.wgsl ). */
export const UNDER = `
fn deepTold( deep: f32, land: bool ) -> f32 { return select( deep, -deep - 1e-3, land ); }
fn takesUnder( told: f32 ) -> vec3f { return select( vec3f( ${ takesOf( PLAIN.sea ) } ), vec3f( ${ takesOf( PLAIN.land ) } ), told < 0 ); }
`;
/** What lies under more metres of water than this is lit as what is far off: too little of its light comes up again to tell the one from the other. */
export const SINKS = 'const SINKS = 30.0;\n';
/** Each by the name that a world has for it. */
export const LIQUIDS: Readonly<Record<string, Liquid>> = {
	// melted rock under a crust that tears: yellow where it has just come up, red where it cools, black where it has
	lava: {
		...CLEAR, takes: [ 40, 60, 80 ], fills: [ 40, 40, 40 ], own: [ 0.02, 0.008, 0.005 ], milk: [ 0.03, 0.02, 0.018 ], skin: [ 0.036, 0.03, 0.026 ],
		glow: [ 0.15, 0.033, 0.003 ], dims: [ 4.2, 9, 16 ], waves: 0.05, stiff: 1, boils: 0.25, covers: 0.66, size: 3.2, cracked: 0.8, relief: 0.22, soft: 0.6,
	},
	// milk of the spirit veins: white, half clear, slow, with a light of its own low in it
	milk: {
		...CLEAR, takes: [ 1.5, 1.15, 1.3 ], fills: [ 2.6, 2.6, 2.6 ], own: [ 0.27, 0.37, 0.345 ], milk: [ 0.36, 0.46, 0.43 ], skin: [ 0.37, 0.465, 0.435 ], gloss: 1,
		glow: [ 0.005, 0.009, 0.0074 ], veins: [ 0.0014, 0.003, 0.0024 ], vein: 11, dims: [ 0.12, 0.16, 0.24 ], waves: 0.25, stiff: 0.6, covers: 0.4, size: 5, cracked: 0, relief: 0.05, soft: 1, mist: 0.5, motes: 0.25,
	},
	// a spring with power in it, as large as a pool: pale, with fine ripples, and a light of its own that stands in the steam over it, where lights float
	spirit: {
		...CLEAR, takes: [ 0.3, 0.06, 0.04 ], fills: [ 0.9, 0.5, 0.5 ], own: [ 0.03, 0.075, 0.1 ], milk: [ 0.3, 0.55, 0.62 ], skin: [ 0.86, 0.89, 0.9 ], glow: [ 0.0098, 0.0127, 0.0134 ], waves: 0.5, mist: 1, motes: 0.35, stars: 0.15,
	},
	// where it wells up out of the rock of a cave: a green that one sees through, and warm
	well: { ...CLEAR, takes: [ 0.3, 0.06, 0.11 ], own: [ 0.012, 0.05, 0.032 ], milk: [ 0.36, 0.55, 0.46 ], waves: 0.7, boils: 0.4, mist: 0.55, motes: 0.1 },
	// a brook among herbs that live on it: blue, and lights go up from it
	azure: { ...CLEAR, takes: [ 0.4, 0.12, 0.035 ], fills: [ 0.5, 0.25, 0.3 ], own: [ 0.004, 0.032, 0.085 ], glow: [ 0.0002, 0.0012, 0.0036 ], mist: 0.15, motes: 0.5 },
	// a still pool that mirrors what stands round it, over stones of jade
	jade: { ...CLEAR, takes: [ 0.3, 0.05, 0.05 ], fills: [ 0.5, 0.2, 0.2 ], own: [ 0.006, 0.05, 0.052 ], milk: [ 0.2, 0.55, 0.56 ], waves: 0.35, mist: 0.06, motes: 0.05 },
	// a pool that no sun has ever warmed: still, blue far down, and mist over it
	cold: { ...CLEAR, takes: [ 0.5, 0.07, 0.03 ], fills: [ 0.5, 0.2, 0.2 ], own: [ 0.008, 0.05, 0.085 ], skin: [ 0.78, 0.88, 0.95 ], glow: [ 0.0003, 0.002, 0.004 ], stars: 0.1, waves: 0.12, mist: 0.8, motes: 0.15 },
	// ink: black glass, with thicker black in it that is still being ground
	ink: { ...CLEAR, takes: [ 3, 2.6, 2.2 ], fills: [ 2, 2, 2 ], own: [ 0.006, 0.008, 0.011 ], milk: [ 0.05, 0.055, 0.06 ], skin: [ 0.04, 0.045, 0.05 ], waves: 0.18, covers: 0.3, size: 7, soft: 1, mist: 0.15 },
	// weak water, on which not even a feather floats: heavy and smooth, a green that goes down for ever
	weak: { ...CLEAR, takes: [ 0.5, 0.17, 0.115 ], own: [ 0.003, 0.028, 0.031 ], glow: [ 0.0001, 0.0007, 0.0008 ], waves: 0.2, mist: 0.16 },
	// the red river: clear cinnabar
	red: { ...CLEAR, takes: [ 0.09, 0.55, 0.7 ], fills: [ 0.35, 0.35, 0.35 ], own: [ 0.22, 0.024, 0.015 ], glow: [ 0.004, 0.0003, 0.0002 ], milk: [ 0.68, 0.28, 0.22 ], skin: [ 0.9, 0.64, 0.57 ] },
	// blood, that has begun to clot
	blood: {
		...CLEAR, takes: [ 2.5, 12, 14 ], fills: [ 4, 4, 4 ], own: [ 0.12, 0.006, 0.008 ], milk: [ 0.3, 0.03, 0.03 ], skin: [ 0.05, 0.004, 0.006 ], glow: [ 0.0055, 0.0002, 0.0003 ], dims: [ 2, 3, 3 ], waves: 0.25, stiff: 0.5, boils: 0.3, covers: 0.36, size: 2.4, relief: 0.05, soft: 0.4, mist: 0.2, gloss: 1,
	},
	// venom: green that shines a little, violet scum, and it ferments
	venom: {
		...CLEAR, takes: [ 0.9, 0.35, 1.7 ], fills: [ 1.4, 1.4, 1.4 ], own: [ 0.042, 0.09, 0.013 ], milk: [ 0.3, 0.4, 0.12 ], skin: [ 0.12, 0.085, 0.13 ], glow: [ 0.0011, 0.0034, 0.0004 ], dims: [ 2, 3, 2 ], waves: 0.35, stiff: 0.25, boils: 0.85,
		covers: 0.3, size: 1.9, relief: 0.04, soft: 0.35, mist: 0.12, gloss: 0.7,
	},
	// where all water goes down: the sky is in it, with other stars
	stars: {
		...WATER, takes: [ 0.3, 0.2, 0.09 ], fills: [ 0.3, 0.3, 0.3 ], own: [ 0.004, 0.014, 0.05 ], milk: [ 0.1, 0.2, 0.42 ], glow: [ 0.004, 0.0032, 0.014 ], veins: [ 0.001, 0.0125, 0.015 ], vein: 60, stars: 1, waves: 0.25,
	},
	// the thunder's lake: a charge runs through it
	thunder: { ...WATER, takes: [ 0.5, 0.42, 0.24 ], own: [ 0.02, 0.02, 0.055 ], milk: [ 0.34, 0.33, 0.5 ], glow: [ 0.0006, 0.0004, 0.0022 ], veins: [ 0.022, 0.019, 0.06 ], vein: 9, flickers: 0.85, waves: 0.6 },
	// molten gold, or what drips from the moon
	gold: { ...CLEAR, takes: [ 20, 20, 20 ], fills: [ 6, 6, 6 ], own: [ 0.85, 0.38, 0.06 ], milk: [ 0.24, 0.11, 0.016 ], skin: [ 0.6, 0.33, 0.07 ], metal: 1, glow: [ 0.0125, 0.0044, 0.0003 ], dims: [ 0.5, 0.7, 1 ], waves: 0.45, stiff: 0.5, covers: 0.14, size: 3, relief: 0.04, soft: 0.8, gloss: 1 },
	// where the suns bathe: warm through and through
	dawn: { ...WATER, takes: [ 0.2, 0.09, 0.17 ], own: [ 0.1, 0.078, 0.032 ], milk: [ 0.7, 0.55, 0.34 ], skin: [ 0.95, 0.88, 0.76 ], glow: [ 0.012, 0.0055, 0.0012 ], waves: 0.6, boils: 0.5, mist: 0.35 },
	// the sea round the islands of those who do not die: green as the inside of a shell
	pearl: { ...WATER, takes: [ 0.31, 0.055, 0.045 ], fills: [ 0.5, 0.25, 0.25 ], own: [ 0.008, 0.07, 0.072 ], milk: [ 0.2, 0.55, 0.56 ], waves: 0.75 },
	// the yellow river, that brings half its bed along
	silt: { ...CLEAR, takes: [ 0.6, 0.9, 1.7 ], fills: [ 2, 2, 2 ], own: [ 0.27, 0.185, 0.085 ], milk: [ 0.5, 0.38, 0.22 ], skin: [ 0.55, 0.43, 0.27 ], covers: 0.34, size: 9, soft: 1 },
	// the green river
	green: { ...CLEAR, takes: [ 0.42, 0.06, 0.16 ], own: [ 0.006, 0.045, 0.026 ], glow: [ 0.0001, 0.001, 0.0004 ], milk: [ 0.35, 0.6, 0.45 ] },
};

/** what is told of one, in the order of liquids.wgsl */
const row = ( l: Liquid ): number[] => [
	...l.takes, l.motes, ...l.fills, l.stars, ...l.own, l.metal, ...l.milk, l.flickers, ...l.skin, l.mist, ...l.dims, l.gloss, ...l.glow, 0, ...l.veins, l.vein,
	l.waves, l.stiff, l.covers, l.size, l.cracked, l.relief, l.soft, l.boils,
];
const LAYERS = 10, EACH = LAYERS * 4;
/** how many a world may have, the two plain ones and whatever lies in its seas and on its land ( liquids.wgsl `rows` ) */
const KINDS = 40;
/** Which of these tell how large a pattern is and what kind of one: where one sea goes over into another these do not, or the pattern would be torn. */
const PATTERNS = [ 31, 35, 36 ];
/** Texels a side of the patterns, and how often they are there, each time half as large. */
const TILE = 1024, LEVELS = 11;
/** What glows goes along with the lens: so by day it is not lost. */
const NIGHT = 26, GLOWS = 0.8;
/** What shines less than so much is seen itself, but nothing is seen by it. */
const FAINT = 0.008;
/** Lights that float over water are seen so near by, metres; and by day so many of them. */
const FLOATS = 60, BY_DAY = 0.4;

/** Which liquids a world has besides the plain ones, in the order in which `lie` tells how much of each a place has, POURED by POURED bytes for each: first the seas', then the land's. */
export interface Waters { sea: readonly string[]; land: readonly string[]; lie: Uint8Array }

export class Liquids {

	/** what liquids.wgsl reads */
	readonly lies: Readonly<Record<'liquids' | 'liquids_lie' | 'liquids_by' | 'patterns', GpuBuffer | GpuTexture | GpuSampler>>;
	private readonly told: GpuBuffer;
	private readonly maps: GpuTexture;
	private readonly size: number;
	private readonly rows: Record<'sea' | 'land', Float32Array>;
	/** which one lies at a place, by its number among all that the world has: first the two plain ones, then the seas', then the land's; -1 where that is not one alone */
	private readonly ones: Record<'sea' | 'land', Int8Array>;

	/** how many places where a skin lies on the sea or on the land's water, or bubbles rise in it, come before each row and column of the map: of any rectangle that is told by its four corners ( Crow 1984 ) */
	private readonly skinned: Record<'sea' | 'land', Uint32Array>;

	/** `side`: how wide the world is, metres. */
	constructor( private readonly kit: Kit, private readonly side: number, private readonly waters: Waters = { sea: [], land: [], lie: new Uint8Array( 0 ) } ) {

		this.size = waters.sea.length + waters.land.length > 0 ? POURED : 1;
		this.rows = { sea: new Float32Array( this.size ** 2 * EACH ), land: new Float32Array( this.size ** 2 * EACH ) };
		this.ones = { sea: new Int8Array( this.size ** 2 ), land: new Int8Array( this.size ** 2 ) };
		this.skinned = { sea: new Uint32Array( ( this.size + 1 ) ** 2 ), land: new Uint32Array( ( this.size + 1 ) ** 2 ) };
		if ( 2 + waters.sea.length + waters.land.length > KINDS ) throw new RangeError( `world: more than ${ KINDS } liquids` );
		this.told = kit.buffer( 'liquids', 16 + KINDS * EACH * 4, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.maps = kit.texture( 'liquids, where', 'rgba16float', [ this.size, this.size, 2 * LAYERS + 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		this.lies = { liquids: this.told, liquids_lie: this.maps, liquids_by: kit.sampler( 'liquids', true ), patterns: patternsOf( kit ) };
		this.lay();
		this.go( NIGHT );

	}

	/** Works out from the table what lies where, and hands it to the card. */
	lay(): void {

		const { kit, size, waters: { sea, land, lie } } = this;
		this.fill( 'sea', sea, lie, 2 );
		this.fill( 'land', land, lie.subarray( sea.length * POURED * POURED ), 2 + sea.length );
		kit.device.queue.writeBuffer( this.told, 16, Float32Array.from( [ PLAIN.sea, PLAIN.land, ...[ ...sea, ...land ].map( ( name ) => LIQUIDS[ name ] ) ].flatMap( row ) ) );
		kit.device.queue.writeTexture( { texture: this.maps, origin: [ 0, 0, 2 * LAYERS ] }, Uint16Array.from( { length: size * size * 4 }, ( _, q ) => halfOf( q % 4 < 2 ? this.ones[ q % 4 ? 'land' : 'sea' ][ q >> 2 ] : 0 ) ), { bytesPerRow: size * 8 }, [ size, size, 1 ] );
		[ this.rows.sea, this.rows.land ].forEach( ( rows, k ) => {

			for ( let layer = 0; layer < LAYERS; layer ++ ) kit.device.queue.writeTexture( { texture: this.maps, origin: [ 0, 0, k * LAYERS + layer ] }, Uint16Array.from( { length: size * size * 4 }, ( _, q ) => halfOf( rows[ Math.floor( q / 4 ) * EACH + layer * 4 + q % 4 ] ) ), { bytesPerRow: size * 8 }, [ size, size, 1 ] );

		} );

	}

	/** how many times brighter all that glows is in this picture than at night */
	brighter = 1;

	/** whether any of them gives light */
	get shines(): boolean { return [ ...this.waters.sea, ...this.waters.land ].some( ( name ) => [ ...LIQUIDS[ name ].glow, ...LIQUIDS[ name ].veins ].some( ( v ) => v > 0 ) ); }

	/** whether any of them steams, or has lights that float over it */
	get steams(): boolean { return [ ...this.waters.sea, ...this.waters.land ].some( ( name ) => LIQUIDS[ name ].mist > 0 || LIQUIDS[ name ].motes > 0 ); }

	/** whether there are any but the plain ones */
	get some(): boolean { return this.size > 1; }

	/** What lies where, EACH numbers a place. Seas go over into each other; on land it is the one of which there is most. `first`: the number of the first of them among all. */
	private fill( kind: 'sea' | 'land', names: readonly string[], lie: Uint8Array, first: number ): void {

		const all = this.size * this.size, own = names.map( ( name ) => { if ( ! LIQUIDS[ name ] ) throw new Error( `world: there is no liquid ${ name }` ); return row( LIQUIDS[ name ] ); } ), plain = row( PLAIN[ kind ] ), out = this.rows[ kind ], ones = this.ones[ kind ];
		for ( let k = 0; k < all; k ++ ) {

			const much = own.map( ( _, q ) => lie[ q * all + k ] / 255 ), sum = Math.max( much.reduce( ( a, b ) => a + b, 0 ), 1 );
			if ( kind === 'land' ) { const most = much.reduce( ( a, v, q ) => v > ( much[ a ] ?? 0.5 ) ? q : a, - 1 ); out.set( own[ most ] ?? plain, k * EACH ); ones[ k ] = most < 0 ? 1 : first + most; continue; }
			for ( let n = 0; n < EACH; n ++ ) out[ k * EACH + n ] = much.reduce( ( v, w, q ) => v + w / sum * ( own[ q ][ n ] - plain[ n ] ), plain[ n ] );
			ones[ k ] = much.every( ( v ) => v === 0 ) ? 0 : much.filter( ( v ) => v > 0 ).length === 1 && sum === 1 && much.includes( 1 ) ? first + much.indexOf( 1 ) : - 1;
			// ( its pattern is that of which there is most, here or right beside )
			let one = - 1, most = 0;
			for ( let y = - 1; y <= 1; y ++ ) for ( let x = - 1; x <= 1; x ++ ) {

				const at = k + y * this.size + x;
				if ( at >= 0 && at < all ) own.forEach( ( _, q ) => { const counts = lie[ q * all + at ] * ( x || y ? 1 : 1000 ); if ( counts > most ) { most = counts; one = q; } } );

			}
			for ( const n of PATTERNS ) out[ k * EACH + n ] = ( own[ one ] ?? plain )[ n ];

		}
		const { size } = this, n = size + 1, sums = this.skinned[ kind ];
		for ( let j = 0; j < size; j ++ ) for ( let i = 0; i < size; i ++ ) {

			const k = ( j * size + i ) * EACH;
			sums[ ( j + 1 ) * n + i + 1 ] = sums[ j * n + i + 1 ] + sums[ ( j + 1 ) * n + i ] - sums[ j * n + i ] + ( out[ k + 33 ] + out[ k + 34 ] + out[ k + 39 ] > 0 ? 1 : 0 );

		}
		if ( kind === 'land' ) return;
		// ( what is seen of a place goes over into the places beside it: so it is one alone only where these are the same )
		const alone = ones.slice(), on = ( v: number ): number => Math.min( Math.max( v, 0 ), size - 1 );
		for ( let k = 0; k < all; k ++ ) for ( let y = - 1; y <= 1; y ++ ) for ( let x = - 1; x <= 1; x ++ ) if ( alone[ on( Math.floor( k / size ) + y ) * size + on( k % size + x ) ] !== alone[ k ] ) ones[ k ] = - 1;

	}

	/** Goes on to the next picture, whose lens multiplies light by `gain` on open land. */
	go( gain: number ): void {

		this.brighter = Math.max( NIGHT / gain, 1 ) ** GLOWS;
		this.kit.device.queue.writeBuffer( this.told, 0, Float32Array.of( this.side, this.size, this.brighter, this.some ? 1 : 0 ) );

	}

	/** The liquid on the land at a place: how sluggish it is, 0 to 1. */
	stiffAt( x: number, z: number ): number { return this.rows.land[ this.at( x, z ) * EACH + 33 ]; }

	/** Whether any liquid within `reach` metres of a place, to each side, shines enough to light what stands round it. */
	shinesBy( x: number, z: number, reach: number ): boolean { return this.mostBy( x, z, reach, ( of, k ) => of[ k + 24 ] + of[ k + 25 ] + of[ k + 26 ] + 0.3 * ( of[ k + 28 ] + of[ k + 29 ] + of[ k + 30 ] ) ) > FAINT; }

	/** Whether any there steams, or has lights that float over it. */
	steamsBy( x: number, z: number, reach: number ): boolean { return this.mostBy( x, z, reach, ( of, k ) => of[ k + 3 ] + of[ k + 19 ] ) > 0; }

	/** How many lights float over the liquids near an eye, where there are most, 0 to 1: by day fewer of them are seen. `night`: how much of it is there, 0 to 1. */
	floats( [ x, , z ]: readonly number[], night: number ): number { return this.mostBy( x, z, FLOATS, ( of, k ) => of[ k + 3 ] ) * ( BY_DAY + ( 1 - BY_DAY ) * night ); }

	private mostBy( x: number, z: number, reach: number, asks: ( of: Float32Array, k: number ) => number ): number {

		const from = this.at( x - reach, z - reach ), to = this.at( x + reach, z + reach ), { size, rows: { sea, land } } = this;
		let most = 0;
		for ( let j = Math.floor( from / size ); j <= Math.floor( to / size ); j ++ ) for ( let i = from % size; i <= to % size; i ++ ) for ( const of of [ sea, land ] ) most = Math.max( most, asks( of, ( j * size + i ) * EACH ) );
		return most;

	}

	/** Whether the sea or the land's water is but water between two corners, x and z, whatever its colour and however high its waves: no skin lies on it, and nothing boils. */
	bare( kind: 'sea' | 'land', x0: number, z0: number, x1: number, z1: number ): boolean {

		// ( what is told of a place is a mean with the one beside it )
		const { size } = this, skinned = this.skinned[ kind ], n = size + 1, on = ( v: number, more: number ): number => Math.min( Math.max( Math.floor( ( v / this.side + 0.5 ) * size ) + more, 0 ), size - 1 ), a = on( x0, - 1 ), b = on( z0, - 1 ), c = on( x1, 1 ) + 1, d = on( z1, 1 ) + 1;
		return skinned[ d * n + c ] - skinned[ b * n + c ] - skinned[ d * n + a ] + skinned[ b * n + a ] === 0;

	}

	/** How much of its waves the sea has at a place. */
	wavesAt( x: number, z: number ): number { return this.rows.sea[ this.at( x, z ) * EACH + 32 ]; }

	private at( x: number, z: number ): number { const on = ( v: number ): number => Math.min( Math.max( Math.floor( ( v / this.side + 0.5 ) * this.size ), 0 ), this.size - 1 ); return on( z ) * this.size + on( x ); }

}

/** The patterns that they are drawn with, worked out once. */
function patternsOf( kit: Kit ): GpuTexture {

	const made = kit.texture( 'patterns', 'rgba8unorm', [ TILE, TILE ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '2d', LEVELS ), level = ( k: number ): Bindings[ string ] => ( { texture: made, view: made.createView( { baseMipLevel: k, mipLevelCount: 1 } ) } );
	for ( let k = 0; k < LEVELS; k ++ ) kit.computing( 'patterns', ( pass ) => kit.compute( 'patterns', patterned, k ? 'halve' : 'main' ).run( pass, { made: level( k ), ...( k ? { large: level( k - 1 ) } : {} ) }, Math.ceil( ( TILE >> k ) / 8 ), Math.ceil( ( TILE >> k ) / 8 ) ) );
	return made;

}
