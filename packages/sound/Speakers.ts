// Plays what is heard ( Hearing.ts ) on a browser's speakers, by Web Audio. Nothing is decided here.
//
//   a recording ─ comes ─ goes ─┬─ level ─ what the air takes ─┬─ from where it is ─┬─ its group ─ what the mood takes ─┬─ all ─ limiter ─ out
//                               │                              └─ from all round ───┘                                   │
//                               └─ thrown back: near by, round about ( echo.ts ) ───────────────────────────────────────┘
//
// A sound that goes on is played by pieces of its recordings, each from another second of them, which run into one another: so any recording will
// do for it, no end has to fit its beginning, and it never comes round the same.
import { chance, Deck } from './chance.ts';
import { echo } from './echo.ts';
import type { Hearing, Sounding } from './Hearing.ts';
import type { Recording } from './Recording.ts';
import { gainOf, GROUPS, inWorld, takeOf, type Group } from './Sound.ts';

/** how long two pieces run into one another, seconds, but no more than this part of one; how long a piece is at least, as a part of its recording; and how long before its time the next is made ready, seconds: a page that stands still for a moment is no reason for silence */
const RUNS = 2, PART = 0.25, LEAST = 0.6, READY = 1.5;
/** what began no longer ago than this is played from its beginning, seconds */
const NEW = 0.1;
/** how fast a level follows, seconds */
const FOLLOWS = 0.03;
/** how long one that was heard from another side by the better way has to be so before the way is changed, seconds */
const SWAPS = 1;
/** the limiter, which only stands by: what it lets through at the most, and the gain that browsers add to one, decibels; the first instant of a bang it lets pass, so at last what is over `BENDS` of the most is bent under it */
const LIMIT = - 3, ADDED = 1.7, BENDS = 0.8, MOST = 0.98;
const bent = Float32Array.from( { length: 2049 }, ( _, k ) => { const v = k / 1024 - 1, over = Math.max( 0, Math.abs( v ) - BENDS ) / ( 1 - BENDS ); return Math.sign( v ) * ( Math.min( Math.abs( v ), BENDS ) + ( MOST - BENDS ) * ( 1.5 * over - 0.5 * over ** 3 ) * ( over > 0 ? 1 : 0 ) ); } );

const risen = ( up: boolean ): Float32Array<ArrayBuffer> => Float32Array.from( { length: 33 }, ( _, k ) => Math.sin( ( up ? k : 32 - k ) / 32 * Math.PI / 2 ) ), RISE = risen( true ), FALL = risen( false );

interface Spot { node: PannerNode; gain: GainNode; both: boolean }

/** One sounding as it is played. */
class Channel {

	private readonly gate: GainNode;
	private readonly goes: GainNode;
	private readonly level: GainNode;
	private readonly air: BiquadFilterNode;
	private readonly round: GainNode;
	private readonly back: { near: GainNode; far: GainNode } | null;
	private spot: Spot | null = null;
	private differs = 0;
	private readonly sources: { node: AudioBufferSourceNode; until: number }[] = [];
	private readonly deck: Deck;
	private readonly next: () => number;
	private due = 0;
	/** how long the last piece takes to go, so that the next one comes just as it does */
	private runs = 0;
	private own = 0;
	private going = false;
	private gone = Infinity;

	private readonly context: BaseAudioContext;
	private readonly one: Sounding;
	private readonly out: AudioNode;
	private readonly known: ( take: string ) => Recording | null;

	constructor( context: BaseAudioContext, one: Sounding, out: AudioNode, thrown: Record<'near' | 'far', AudioNode>, known: ( take: string ) => Recording | null ) {

		this.context = context;
		this.one = one;
		this.out = out;
		this.known = known;
		const gain = (): GainNode => { const g = context.createGain(); g.gain.value = 0; return g; };
		this.gate = gain();
		this.goes = gain();
		this.goes.gain.value = 1;
		this.level = gain();
		this.air = context.createBiquadFilter();
		this.air.type = 'lowpass';
		this.air.Q.value = - 3;
		this.round = gain();
		this.gate.connect( this.goes ).connect( this.level ).connect( this.air );
		this.air.connect( this.round ).connect( out );
		this.back = one.at && inWorld( one.sound.group ) ? { near: gain(), far: gain() } : null;
		if ( this.back ) for ( const k of [ 'near', 'far' ] as const ) this.goes.connect( this.back[ k ] ).connect( thrown[ k ] );
		this.next = chance( one.seed + 1 );
		this.deck = new Deck( one.sound.takes, this.next );

	}

	/** One step on; false: nothing is left of it. */
	step( now: number, step: number, groups: Record<Group, number> ): boolean {

		const { one, gate } = this;
		if ( this.gone < now ) { this.end(); return false; }
		if ( this.gone < Infinity ) return true;
		const first = ! this.going;
		if ( first ) {

			// ( what begins just now is there at once; what is taken up again comes in )
			const late = one.sound.goes ? Infinity : now - one.from;
			if ( ! this.starts( now ) ) return true;
			this.going = true;
			if ( late < NEW ) gate.gain.setValueAtTime( 1, now );
			else gate.gain.setTargetAtTime( 1, now, one.sound.goes ? 0.25 : FOLLOWS );

		} else if ( one.sound.goes && this.due - now < READY ) this.piece( Math.max( this.due, now ) );
		this.follow( first, now, step, groups );
		// ( what is too soft beside the rest goes at once, though it has no end: it is taken up again when it can be heard )
		if ( ! one.heard ) this.leave( now, FOLLOWS * 4 ); else if ( one.ends < Infinity ) this.leave( Math.max( now, one.ends ), one.fades );
		return true;

	}

	/** It is heard no more from a second on. */
	leave( at: number, fades: number ): void {

		// ( evenly and to nothing: what is left when it is cut off would be a crack )
		this.goes.gain.setValueAtTime( 1, at );
		this.goes.gain.linearRampToValueAtTime( 0, at + fades );
		this.gone = at + fades;

	}

	end(): void {

		for ( const { node } of this.sources ) { node.stop(); node.disconnect(); }
		for ( const node of [ this.gate, this.goes, this.level, this.air, this.round, this.back?.near, this.back?.far, this.spot?.node, this.spot?.gain ] ) node?.disconnect();

	}

	private starts( now: number ): boolean {

		const { one, context, known } = this;
		if ( one.sound.goes ) return this.piece( now );
		const got = known( one.take! ), ago = now - one.from;
		if ( ! got ) return false;
		const node = context.createBufferSource(), { loops } = one.sound;
		node.buffer = got.sounds as AudioBuffer;
		node.playbackRate.value = one.tune * one.rate;
		if ( loops ) { node.loop = true; node.loopEnd = loops; }
		node.connect( this.gate );
		// ( what began since the last picture begins now: its first instant is what one hears most of a blow )
		node.start( Math.max( now, one.from ), ago <= 0 ? 0 : loops ? ago % loops : ago < NEW ? 0 : ago * one.tune );
		this.own = got.level;
		this.sources.push( { node, until: Infinity } );
		return true;

	}

	/** The next piece of what goes on, which begins at a second. */
	private piece( due: number ): boolean {

		const { one, context, sources, next } = this, got = this.known( takeOf( one.name, this.deck.deal() ) ), whole = ( s: number ): number => Math.round( s * context.sampleRate ) / context.sampleRate, at = whole( due );
		if ( ! got ) return false;
		while ( sources.length && sources[ 0 ].until < at - RUNS ) sources.shift()!.node.disconnect();
		const takes = got.long * ( LEAST + ( 1 - LEAST ) * next() ), long = takes / ( one.tune * 1.02 ), runs = Math.min( RUNS, long * PART ), from = whole( ( got.long - takes ) * next() ), node = context.createBufferSource(), run = context.createGain();
		node.buffer = got.sounds as AudioBuffer;
		node.playbackRate.value = one.tune * one.rate;
		// ( it begins with a whole sample of both: between two of them the browser takes their mean, and the highest notes are gone. Each is made as loud as the first, whatever it was recorded at )
		const even = this.going ? gainOf( this.own - got.level ) : 1;
		if ( ! this.going ) this.own = got.level;
		run.gain.value = 0;
		if ( this.going ) run.gain.setValueCurveAtTime( RISE.map( ( v ) => v * even ), at, Math.min( this.runs, long / 2 ) ); else run.gain.setValueAtTime( 1, at );
		run.gain.setValueCurveAtTime( FALL.map( ( v ) => v * even ), at + long - runs, runs );
		node.connect( run ).connect( this.gate );
		node.start( at, from, long * 2 );
		node.stop( at + long + 0.05 );
		sources.push( { node, until: at + long } );
		this.runs = runs;
		this.due = at + long - runs;
		return true;

	}

	private follow( first: boolean, now: number, step: number, groups: Record<Group, number> ): void {

		const { one, level, air, round, back, own, sources } = this, { plays, pointed, above, way, rate, tune } = one, set = ( param: AudioParam, to: number, by = FOLLOWS ): void => { if ( first ) param.setValueAtTime( to, now ); else if ( Math.abs( param.value - to ) > 1e-4 * Math.abs( to ) + 1e-7 ) param.setTargetAtTime( to, now, by ); };
		const placed = one.at ? pointed : 0;
		set( level.gain, gainOf( plays - own ) );
		set( air.frequency, Math.min( above, this.context.sampleRate / 2 ) );
		set( round.gain, Math.sqrt( 1 - placed ) );
		if ( back ) for ( const k of [ 'near', 'far' ] as const ) set( back[ k ].gain, gainOf( one.back[ k ] + groups[ one.sound.group ] - own ), 0.1 );
		if ( ! one.sound.loops ) for ( const { node } of sources ) if ( Math.abs( node.playbackRate.value - rate * tune ) > 1e-3 ) node.playbackRate.setTargetAtTime( rate * tune, now, 0.04 );
		if ( ! one.at ) return;
		this.differs = this.spot && this.spot.both !== one.bothEars ? this.differs + step : 0;
		if ( ! this.spot ) this.spot = this.stands( one.bothEars, 1, now );
		else if ( this.differs > SWAPS ) {

			const old = this.spot;
			old.gain.gain.setTargetAtTime( 0, now, 0.05 );
			// ( it is unheard long before the channel ends, which then lets go of all of it )
			this.spot = this.stands( one.bothEars, 0, now );
			this.differs = 0;
			first = true;

		}
		const { node, gain } = this.spot, places = [ node.positionX, node.positionY, node.positionZ ];
		places.forEach( ( p, k ) => { if ( first ) p.setValueAtTime( way[ k ], now ); else if ( Math.abs( p.value - way[ k ] ) > 1e-3 ) p.setTargetAtTime( way[ k ], now, FOLLOWS ); } );
		gain.gain.setTargetAtTime( Math.sqrt( 2 * placed ), now, FOLLOWS );

	}

	/** The way by which it comes from where it is. How loud it is, is settled already: the browser is only asked for the direction. */
	private stands( both: boolean, much: number, now: number ): Spot {

		const { context } = this, node = context.createPanner(), gain = context.createGain();
		node.panningModel = both ? 'HRTF' : 'equalpower';
		node.rolloffFactor = 0;
		node.channelCount = 1;
		node.channelCountMode = 'explicit';
		// ( the browser gives one power to both ears together, and what comes from all round has it in each )
		gain.gain.setValueAtTime( much * Math.sqrt( 2 * this.one.pointed ), now );
		this.air.connect( node ).connect( gain ).connect( this.out );
		return { node, gain, both };

	}

}

/** How loud something is just now, decibels under the loudest a speaker can give: its highest peak, and on the whole. */
export interface Metered { peak: number; level: number }

export class Speakers {

	private readonly channels = new Map<Sounding, Channel>();
	private readonly groups: Record<Group, GainNode>;
	private readonly meters = new Map<Group | 'all', AnalyserNode>();
	private readonly mood: BiquadFilterNode;
	private readonly thrown: Record<'near' | 'far', ConvolverNode>;
	private readonly waves = new Float32Array( 2048 );
	private last = 0;

	private readonly context: BaseAudioContext;
	private readonly known: ( take: string ) => Recording | null;

	/** `known`: the recordings that have come. */
	constructor( context: BaseAudioContext, known: ( take: string ) => Recording | null ) {

		this.context = context;
		this.known = known;
		const gain = ( db = 0 ): GainNode => { const g = context.createGain(); g.gain.value = gainOf( db ); return g; }, meter = ( of: AudioNode, name: Group | 'all' ): void => { const a = context.createAnalyser(); a.fftSize = this.waves.length; of.connect( a ); this.meters.set( name, a ); };
		const all = gain(), limiter = context.createDynamicsCompressor(), least = gain( - ADDED ), out = context.createWaveShaper();
		for ( const [ name, to ] of [ [ 'threshold', LIMIT ], [ 'knee', 0 ], [ 'ratio', 20 ], [ 'attack', 0.002 ], [ 'release', 0.12 ] ] as const ) limiter[ name ].value = to;
		out.curve = bent;
		all.connect( limiter ).connect( least ).connect( out ).connect( context.destination );
		this.mood = context.createBiquadFilter();
		this.mood.type = 'lowpass';
		this.mood.Q.value = - 3;
		this.mood.frequency.value = Math.min( 20000, context.sampleRate / 2 );
		this.mood.connect( all );
		this.groups = Object.fromEntries( GROUPS.map( ( g ) => { const one = gain(); one.connect( inWorld( g ) ? this.mood : all ); meter( one, g ); return [ g, one ]; } ) ) as Record<Group, GainNode>;
		meter( out, 'all' );
		const throws = ( kind: 'near' | 'far' ): ConvolverNode => {

			const node = context.createConvolver(), tracks = echo( kind, context.sampleRate ), kept = context.createBuffer( 2, tracks[ 0 ].length, context.sampleRate );
			tracks.forEach( ( track, k ) => kept.copyToChannel( track, k ) );
			node.normalize = false;
			node.buffer = kept;
			node.connect( this.mood );
			return node;

		};
		this.thrown = { near: throws( 'near' ), far: throws( 'far' ) };

	}

	/** Plays on, as it is heard now. */
	step( hearing: Hearing ): void {

		const { context, channels, groups, thrown, known } = this, now = context.currentTime, step = Math.max( 0, now - this.last );
		this.last = now;
		for ( const g of GROUPS ) groups[ g ].gain.setTargetAtTime( gainOf( hearing.groups[ g ] ), now, FOLLOWS );
		this.mood.frequency.setTargetAtTime( Math.min( hearing.dull, context.sampleRate / 2 ), now, FOLLOWS );
		for ( const one of hearing.soundings ) if ( one.heard && ! channels.has( one ) && one.ends > now ) channels.set( one, new Channel( context, one, groups[ one.sound.group ], thrown, known ) );
		const there = new Set( hearing.soundings );
		for ( const [ one, channel ] of channels ) {

			if ( ! there.has( one ) ) { channel.end(); channels.delete( one ); } else if ( ! channel.step( now, step, hearing.groups ) ) channels.delete( one );

		}

	}

	/** How loud a group is played just now, or all of it as it goes out. */
	metered( of: Group | 'all' ): Metered {

		const { waves } = this;
		this.meters.get( of )!.getFloatTimeDomainData( waves );
		let peak = 0, sum = 0;
		for ( const v of waves ) { peak = Math.max( peak, Math.abs( v ) ); sum += v * v; }
		return { peak: 20 * Math.log10( Math.max( peak, 1e-6 ) ), level: 10 * Math.log10( Math.max( sum / waves.length, 1e-12 ) ) };

	}

}
