// How the interface is drawn: in ink, its two colours that mean something chosen for the player's eyes.
import { ink } from '../../packages/ui/index.ts';
import type { Settings } from './Settings.ts';
import { word } from './words.ts';

/** what is chosen and what is dangerous, for eyes that see red and green alike, or blue and yellow */
const BLUE = { gold: '#ca6924', red: '#b0a4e3' };
const SIGNS: Readonly<Record<string, typeof BLUE | undefined>> = { protan: BLUE, deutan: BLUE, tritan: { gold: '#f0c239', red: '#ee5a3e' } };

export const lookOf = ( settings: Settings ): ReturnType<typeof ink> => ink( { quotes: [ word( 'own.open' ), word( 'own.close' ) ], metres: word( 'own.metres' ) }, SIGNS[ settings.choice( 'colourVision' ) ] );
