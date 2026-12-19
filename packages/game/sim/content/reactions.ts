import { register } from '../registry.ts';

// The kinds of reaction an islander or the player may put on a message in a chat.
//
// The kinds of reaction to a message (chat.ts): a thumb up, a heart, a laugh, surprise, sorrow, the
// few that chat software of every kind offers. The core knows none by name; what each reads as is
// the catalogue's (`islander.reaction.<id>`); the chat window that shows them is not built yet.

register( { reactions: [ { id: 'like' }, { id: 'love' }, { id: 'laugh' }, { id: 'wow' }, { id: 'sad' } ] } );
