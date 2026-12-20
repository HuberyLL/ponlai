import { register } from '../registry.ts';

// The kinds of reaction an islander may give to words it heard.
//
// The kinds of reaction to the last line someone said (chat.ts): a nod, a shake of the head, a
// smile, a frown, the few a person gives without a word. The core knows none by name; what each
// reads as is the catalogue's (`islander.reaction.<id>`).

register( { reactions: [ { id: 'nod' }, { id: 'shake' }, { id: 'smile' }, { id: 'frown' } ] } );
