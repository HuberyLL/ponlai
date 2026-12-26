// The shaders of what stands beyond the air and of the light that rain and ice turn, put together (clouds/shaders.ts).
import { FILES as CLOUDS, shadersOf } from '../clouds/shaders.ts';
import ball from './ball.wgsl?raw';
import beyond from './beyond.wgsl?raw';
import bolt from './bolt.wgsl?raw';
import bow from './bow.wgsl?raw';
import curtain from './curtain.wgsl?raw';
import dome from './dome.wgsl?raw';
import drapes from './drapes.wgsl?raw';
import galaxy from './galaxy.wgsl?raw';
import moon from './moon.wgsl?raw';
import noise from './noise.wgsl?raw';
import rings from './rings.wgsl?raw';
import sun from './sun.wgsl?raw';

export const FILES: Readonly<Record<string, string>> = { ...CLOUDS, '../heavens/noise.wgsl': noise, 'ball.wgsl': ball, 'beyond.wgsl': beyond, 'bolt.wgsl': bolt, 'bow.wgsl': bow, 'curtain.wgsl': curtain, 'dome.wgsl': dome, 'drapes.wgsl': drapes, 'galaxy.wgsl': galaxy, 'moon.wgsl': moon, 'rings.wgsl': rings, 'sun.wgsl': sun };
export const shader = shadersOf( FILES );
