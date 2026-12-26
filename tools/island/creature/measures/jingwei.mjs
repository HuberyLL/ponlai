// The jingwei: a crow by its shape ( the raven's own ).
import raven from '../bases/raven.mjs';
import { standing } from '../joints.mjs';

export default standing( raven, { name: 'jingwei', build: { girth: { wing: [ 0.62, 0.7 ] } } } );
