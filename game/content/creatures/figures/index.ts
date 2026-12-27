// The animals without four legs that are told on a card ( Figure.ts ).
import type { Creature } from '../../../../packages/render/creatures.ts';
import { BIRD_LINKS, birdOf, crawlerOf, FISH_LINKS, fishOf, leggedOf, SNAKE_LINKS, snakeOf, SOARER_LINKS, soarerOf, TURTLE_LINKS, turtleOf, type Figure, type Form } from '../Figure.ts';
import { BIRDS } from './birds.ts';
import { CRAWLERS } from './crawlers.ts';
import { DRAGONS, FLOOD_DRAGON } from './dragons.ts';
import { FISHES } from './fishes.ts';
import { LEGGED } from './legged.ts';
import { SNAKES as OTHERS } from './snakes.ts';
import { TURTLES } from './turtles.ts';

const SNAKES = [ ...OTHERS, FLOOD_DRAGON ];

/** A card with the bones that all of its sort have, where it does not say how many it has. */
const linked = ( links: Form['links'] ) => <F extends Figure>( f: F ): F => ( { ...f, body: { links, ...f.body } } );

export const FIGURES: readonly Figure[] = [ ...SNAKES.map( linked( SNAKE_LINKS ) ), ...FISHES.map( linked( FISH_LINKS ) ), ...TURTLES.map( linked( TURTLE_LINKS ) ), ...BIRDS.map( linked( BIRD_LINKS ) ), ...CRAWLERS.map( ( f ) => linked( f.links.trunk.length )( f ) ), ...DRAGONS.map( linked( SOARER_LINKS ) ), ...LEGGED ];
export const FIGURE_KINDS: readonly Creature[] = [ ...SNAKES.map( snakeOf ), ...FISHES.map( fishOf ), ...TURTLES.map( turtleOf ), ...BIRDS.map( birdOf ), ...CRAWLERS.map( crawlerOf ), ...DRAGONS.map( soarerOf ), ...LEGGED.map( leggedOf ) ];
