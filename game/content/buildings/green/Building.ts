// Puts up a place where plants live on what was built: every part by the hands its name asks for ( Lists.ts ), then what
// the gardener added ( beds, wires, felt ), what no skeleton has a word for ( bows, ribs, roots, woven skins, water ), and
// last the plants themselves, which are not grown here: they are named, with a place, a turn and a size, and whoever
// draws the building draws them out of the stock of plants ( Build.plants ).
import type { Bearing, StructureBuild as Build } from '../../../../packages/render/making.ts';
import { massed } from '../Masses.ts';
import { raised } from '../Massed.ts';
import { housed as housedInChina } from '../china/Building.ts';
import { built } from '../Storeyed.ts';
import { housed as housedInEurope } from '../Carried.ts';
import { builtByHand } from '../tribe/Building.ts';
import { bedded, felted, watered, wired } from './Beds.ts';
import { HANDS } from './Lists.ts';
import { type GreenPart, type GreenPlace, agedBy, greeneryOf } from './Place.ts';
import { stranded } from './Strands.ts';
import { MENDED } from '../europe/Masonries.ts';
import { spread } from './Webs.ts';

function handed( build: Build, bearing: Bearing, seed: number, { by, house, decay }: GreenPart ): void {

	const all = HANDS[ by ];
	if ( ! all ) throw new Error( `nobody has said what "${ by }" is of` );
	for ( const h of all ) {

		if ( h.as === 'ancient' ) { raised( build, bearing, seed, house, h.kit, decay && { ...MENDED, decay } ); continue; }
		if ( h.as === 'europe' ) { housedInEurope( build, bearing, seed, house, h.kit, decay && { ...MENDED, decay } ); continue; }
		if ( h.as === 'china' ) { housedInChina( build, bearing, seed, house, h.kit ); continue; }
		if ( h.as === 'tribe' ) { builtByHand( build, bearing, seed, house, h.kit, decay ); continue; }
		const { grounds } = h.kit, of = new Map<string, typeof house.grounds>();
		for ( const g of house.grounds ) of.set( g.of ?? 'ground', [ ...of.get( g.of ?? 'ground' ) ?? [], g ] );
		if ( grounds ) for ( const [ name, some ] of of ) { const kit = grounds[ name ] === undefined ? grounds.other : grounds[ name ]; if ( kit ) massed( build.structure( bearing, seed * 64 + 41 ), name, some, kit, house.grounds ); }
		built( build, bearing, seed, house, h.kit );

	}

}

export function greened( build: Build, bearing: Bearing, seed: number, place: GreenPlace ): void {

	// ( what grows draws from lots of its own: with other plants every brick stays where it was )
	const own = ( k: number ) => build.structure( bearing, seed * 4096 + 6000 + k ), whole = { ...place, seed }, { plants, beds, wires, strands } = greeneryOf( whole ), kept = Math.max( 0, ...( place.green ?? [] ).map( ( g ) => g.wild ) ) < 0.35, soil = own( 0 ), felt = own( 1 ), line = own( 2 ), bent = own( 3 ), woven = own( 4 ), wet = own( 5 );
	place.parts.forEach( ( p, k ) => handed( build, bearing, agedBy( whole, k ), p ) );
	for ( const b of beds ) bedded( soil, b, kept );
	for ( const n of place.nets ?? [] ) felted( felt, n.face );
	for ( const w of wires ) wired( line, w );
	stranded( bent, [ ...place.strands ?? [], ...strands ] );
	for ( const s of place.skins ?? [] ) spread( woven, s );
	for ( const w of place.waters ?? [] ) watered( wet, w );
	build.plants.push( ...plants );

}
