// The small things that sit on a reef's rock, or stand together as one colony: each a form with its
// numbers, grown along x.
import type { Rng } from '../util/noise.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { type Arms, addArms } from './Arms.ts';
import { type Chain, type Fans, type Plumes, addChain, addFans, addPlumes } from './Leafy.ts';
import { type Feathers, addFeathers } from './Feather.ts';
import { type Lobes, addLobes } from './Lobes.ts';
import { type Pen, addPen } from './Pen.ts';
import { type Tuft, addTuft } from './Turf.ts';
import { type Vase, addVase } from './Vase.ts';

export type Small =
	| ( { form: 'vase' } & Vase ) | ( { form: 'tuft' } & Tuft ) | ( { form: 'arms' } & Arms )
	| ( { form: 'fans' } & Fans ) | ( { form: 'chain' } & Chain ) | ( { form: 'plumes' } & Plumes ) | ( { form: 'lobes' } & Lobes )
	| ( { form: 'feathers' } & Feathers ) | ( { form: 'pen' } & Pen );

export function addSmall( mesh: GrownMesh, small: Small, rng: Rng ): void {

	switch ( small.form ) {

		case 'vase': return addVase( mesh, small, rng );
		case 'tuft': return addTuft( mesh, small, rng );
		case 'arms': return addArms( mesh, small, rng );
		case 'fans': return addFans( mesh, small, rng );
		case 'chain': return addChain( mesh, small, rng );
		case 'plumes': return addPlumes( mesh, small, rng );
		case 'lobes': return addLobes( mesh, small, rng );
		case 'feathers': return addFeathers( mesh, small, rng );
		case 'pen': return addPen( mesh, small, rng );

	}

}
