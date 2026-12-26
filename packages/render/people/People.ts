import * as THREE from 'three/webgpu';
import { MovingShadows } from '../lighting/MovingShadows.ts';
import { HairClouds, type HairCloud } from './OwnShade.ts';
import { Bones } from './Bones.ts';
import { eyeballs, eyeMaterial, eyeRows, eyesGeometry } from './Eyes.ts';
import { draws, hairGeometry, hairMaterial, hairRows } from './Hair.ts';
import { skinGeometry, skinHolds, skinMaterial, skinRows } from './Skin.ts';
import { wornGeometry, wornMaterial } from './Worn.ts';
import type { PersonUniforms } from './PeopleMaterial.ts';
import { PeopleFile, type PersonFile, type PersonNumbers, type SharedFile, type SharedNumbers, type Triple } from './PeopleFile.ts';
import { fetchAsset } from '../FetchAsset.ts';

// People: a set of persons, drawn from the one mesh they all share.
//
// A person is a group of four meshes: skin, eyes, hair, and what they wear. Four materials draw
// everybody: what differs from one to the next is in the person's vertices, in numbers a draw sets
// (`userData.person`), and in sheets that are layers of shared textures (wrinkles, tattoos, the hair as
// a cloud). So one more person costs their own vertices and no shader.
//
// The lengths are metres in the person's own space: x to their left, y up from the ground they stand
// on, z ahead.
//
// A person's group holds their bones, named as the VRM humanoid names them (Bones.ts). Whoever turns
// those poses the person; the first of them, `hips`, stays within a pace of where the group stands.

type Bytes = Uint8Array<ArrayBuffer>;

async function read<Numbers>( name: string ): Promise<PeopleFile<Numbers>> {

	const response = await fetchAsset( `people/${ name }.bin` );
	if ( ! response.ok || ! response.body ) throw new Error( `people: no file of ${ name } (${ response.status })` );
	// (a dev server answers for a missing file with its page, which does not unpack)
	const unpacked = new Response( response.body.pipeThrough( new DecompressionStream( 'gzip' ) ) ).arrayBuffer();
	return new PeopleFile<Numbers>( await unpacked.catch( () => {

		throw new Error( `people: ${ name } is not a people file` );

	} ), name );

}

/** What everybody shares, and one person's own file; one that is not there is an error that names it. */
export const readShared = (): Promise<SharedFile> => read<SharedNumbers>( 'shared' );
export const readPerson = ( who: string ): Promise<PersonFile> => read<PersonNumbers>( who );

function tile( data: Uint8Array, width: number, height: number, name: string ): THREE.DataTexture {

	const t = new THREE.DataTexture( data as Bytes, width, height, THREE.RGBAFormat );
	t.name = name;
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.magFilter = THREE.LinearFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.generateMipmaps = true;
	t.anisotropy = 8;
	t.needsUpdate = true;
	return t;

}

/** Sheets of one size, a layer each; one empty layer where nobody has one. */
function layers(
	sheets: Uint8Array[], width: number, height: number, format: THREE.PixelFormat, name: string,
	wrap: THREE.Wrapping = THREE.ClampToEdgeWrapping,
): THREE.DataArrayTexture {

	const channels = format === THREE.RGBAFormat ? 4 : 1, one = width * height * channels;
	const data = new Uint8Array( Math.max( sheets.length, 1 ) * one );
	sheets.forEach( ( sheet, k ) => data.set( sheet, k * one ) );
	const t = new THREE.DataArrayTexture( data, width, height, Math.max( sheets.length, 1 ) );
	t.format = format;
	t.name = name;
	t.wrapS = t.wrapT = wrap;
	t.magFilter = THREE.LinearFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.generateMipmaps = true;
	t.anisotropy = 4;
	t.unpackAlignment = 1;
	t.needsUpdate = true;
	return t;

}

export class People {

	private readonly shared: SharedFile;
	private readonly files: PersonFile[];
	private readonly clouds: HairClouds;
	private readonly eyes = eyeballs();
	private readonly bones: Bones;
	private readonly holds: THREE.BufferAttribute;
	private readonly materials: Record<'skin' | 'eyes' | 'hair' | 'worn', THREE.MeshStandardNodeMaterial>;
	private readonly folded: PersonFile[];
	private readonly inked: PersonFile[];
	private readonly owned: { dispose(): void }[] = [];

	/** `files`: everybody there is, known before the materials are built, since each has a place in
	 * the shared textures. */
	constructor( shared: SharedFile, files: PersonFile[] ) {

		this.shared = shared;
		this.files = files;
		this.clouds = new HairClouds( files );
		this.bones = new Bones( shared, files.length );
		this.holds = skinHolds( shared );
		this.folded = files.filter( ( f ) => f.has( 'folds' ) );
		this.inked = files.filter( ( f ) => f.has( 'ink' ) );
		const square = ( name: string ): THREE.DataTexture => {

			const [ height, width ] = shared.shape( name );
			return tile( shared.array( name, 'uint8' ), width, height, `people ${ name }` );

		};
		const relief = square( 'relief' ), soft = square( 'soft' ), spots = square( 'spots' ), weave = square( 'weave' );
		const flat = new Uint8Array( 4 ).fill( 128 );
		flat[ 2 ] = 0;
		const sheet = ( name: 'folds' | 'ink', of: PersonFile[], format: THREE.PixelFormat ): THREE.DataArrayTexture => {

			const [ height, width ] = of.length > 0 ? of[ 0 ].shape( name ) : [ 1, 1 ];
			const empty = format === THREE.RGBAFormat ? flat : new Uint8Array( 1 );
			return layers( of.length > 0 ? of.map( ( f ) => f.array( name, 'uint8' ) ) : [ empty ], width, height, format, `people ${ name }` );

		};
		const folds = sheet( 'folds', this.folded, THREE.RGBAFormat ), ink = sheet( 'ink', this.inked, THREE.RedFormat );
		const [ many, high, wide ] = shared.shape( 'figures' ), figured = shared.array( 'figures', 'uint8' );
		const each = Array.from( { length: many }, ( _, k ) => figured.subarray( k * high * wide, ( k + 1 ) * high * wide ) );
		const figures = layers( each, wide, high, THREE.RedFormat, 'people figures', THREE.RepeatWrapping );
		this.materials = {
			skin: skinMaterial( { relief, soft, spots, folds, ink }, this.clouds, this.bones ), eyes: eyeMaterial( soft, this.clouds, this.bones ),
			hair: hairMaterial( this.clouds, this.bones ), worn: wornMaterial( { weave, figures, soft }, this.clouds, this.bones ),
		};
		this.owned.push( relief, soft, spots, weave, folds, ink, figures, this.clouds.texture, this.clouds.around, this.bones.sheets, ...Object.values( this.materials ) );

	}

	/** One of them, standing at the origin and looking along z. `gaze`: where their eyes look, a
	 * direction in their own space; ahead when none. */
	person( index: number, gaze?: Triple ): THREE.Group {

		const file = this.files[ index ], { name } = file.numbers, cloud: HairCloud = this.clouds.slots[ index ];
		const rows = { ...skinRows( file, this.folded.indexOf( file ), this.inked.indexOf( file ) ), ...eyeRows( file, gaze ), ...hairRows( file ) };
		const group = new THREE.Group(), { row, onHead } = this.bones.add( group, file );
		const person: PersonUniforms = { cloud, rows: { ...rows, bones: row } };
		// (however they are posed: arms over the head, lying, a leap)
		const reach = new THREE.Sphere( new THREE.Vector3( 0, file.numbers.height * 0.55, 0 ), file.numbers.height * 1.1 );
		group.name = name;
		const add = ( part: string, geometry: THREE.BufferGeometry, material: THREE.Material ): THREE.Mesh => {

			const mesh = new THREE.Mesh( geometry, material );
			mesh.name = `${ name } ${ part }`;
			mesh.userData.person = person;
			mesh.receiveShadow = true;
			// (their shade is in the map of what moves, never in the sun's own)
			mesh.castShadow = false;
			mesh.layers.enable( MovingShadows.LAYER );
			this.owned.push( geometry );
			group.add( mesh );
			return mesh;

		};
		const worn = wornGeometry( file );
		if ( file.numbers.child && worn === null ) throw new Error( `${ name }: a child without its dress` );
		add( 'skin', skinGeometry( this.shared, file, this.holds ), this.materials.skin );
		add( 'eyes', eyesGeometry( this.eyes, file ), this.materials.eyes ).layers.disable( MovingShadows.LAYER );
		draws( add( 'hair', hairGeometry( file ), this.materials.hair ), file, person.rows, onHead );
		if ( worn !== null ) add( 'worn', worn, this.materials.worn );
		for ( const mesh of group.children ) if ( mesh instanceof THREE.Mesh ) mesh.geometry.boundingSphere = reach;
		return group;

	}

	/** Lets time pass for what falls by its own weight: once before each frame in which people move. Without it
	 * their clothes lie at rest. */
	pass( seconds: number ): void {

		this.bones.pass( seconds );

	}

	dispose(): void {

		for ( const one of this.owned ) one.dispose();

	}

}
