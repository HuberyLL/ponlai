// Draws the curves of one or more headless games (play-game's curves.json) as one chart.
//
// A story about the islanders is judged by eye: how each one's needs, body temperature and health
// run over the days, against the air's temperature and the states each was in. This draws that
// chart from the files tools/game/play-game.mjs writes, so a story needs no plotting script of its
// own; several runs (a story told twice, with one thing changed) go on one chart, their islanders
// told apart by the run's label.
//
// Usage:
//   node tools/game/plot-curves.mjs <curves.json[=label]>... [--title text] [--days N] [--keys k,...]
//       --out file.html
//
// Options:
//   <curves.json[=label]>  a run's curves (repeatable); with `=label`, its islanders are named
//                   `label: name`, else by name alone
//   --title T       the chart's title (default: the files' folders)
//   --days N        draw only the first N game days (default: all of the longest run)
//   --keys K,...    the panels, by the body key's path (`needs.satiety,temperature,health`);
//                   default: every number that changes for some islander
//   --out F         the HTML file to write; an .svg beside it holds the chart alone
//
// What it draws, on one time axis in game hours from the start, a vertical line at each midnight:
// a panel for each number asked for, or each that changes for some islander (`needs.<id>`,
// `temperature`, `health`: the needs first, then the body's temperature, health, any other), each islander a line of its own colour; on
// the body temperature's panel the air's temperature as a grey line behind them (each run's own
// air); and under the panels a strip per islander with a band for each state it was in. A line
// stops where its islander died.
//
// Generic: no need, state or key is named here; each panel's range is fixed from its values (0 to
// the largest for a need or health, the values' own span widened to whole degrees for
// temperatures).
//
// GPU lock and browser: neither; it reads JSON and writes text.
//
// Exit codes: 0 written; 2 a bad option or an unreadable file.
import '../kit/help.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const USAGE = 'usage: node tools/game/plot-curves.mjs <curves.json[=label]>... [--title text] [--days N] [--keys k,...] --out file.html (see the header)';

function fail( message ) {

	console.error( `plot-curves: ${ message }\n${ USAGE }` );
	process.exit( 2 );

}

// ------------------------------------------------------------------ options

const runs = [];
let title = null, days = null, out = null, only = null;
for ( let i = 2; i < process.argv.length; i ++ ) {

	const arg = process.argv[ i ];
	const value = () => {

		const x = process.argv[ ++ i ];
		if ( x === undefined ) fail( `${ arg } needs a value` );
		return x;

	};
	if ( arg === '--title' ) title = value();
	else if ( arg === '--days' ) {

		days = Number( value() );
		if ( ! ( days > 0 ) ) fail( '--days takes a positive number' );

	} else if ( arg === '--out' ) out = value();
	else if ( arg === '--keys' ) only = value().split( ',' ).filter( Boolean );
	else if ( arg.startsWith( '--' ) ) fail( `unknown option ${ arg }` );
	else {

		const at = arg.lastIndexOf( '=' );
		const file = at > 0 ? arg.slice( 0, at ) : arg, label = at > 0 ? arg.slice( at + 1 ) : null;
		let data;
		try {

			data = JSON.parse( readFileSync( file, 'utf8' ) );

		} catch ( error ) {

			fail( `cannot read ${ file }: ${ error.message }` );

		}
		if ( ! Array.isArray( data.t ) || ! data.islanders ) fail( `${ file } is not a curves.json of play-game` );
		runs.push( { file, label, data } );

	}

}
if ( runs.length === 0 ) fail( 'no curves.json given' );
if ( only && only.length === 0 ) fail( '--keys names no key' );
if ( ! out ) fail( '--out is required' );
title ??= runs.map( ( r ) => path.basename( path.dirname( path.resolve( r.file ) ) ) ).join( ', ' );

// ------------------------------------------------------------------ what to draw

// the hours drawn
const lastHour = Math.min( Math.max( ...runs.map( ( r ) => r.data.t.at( - 1 ) ?? 0 ) ), days === null ? Infinity : days * 24 );
const startHour = runs[ 0 ].data.options?.hour ?? 8;
// every islander of every run: its line's name, points and states
const lines = [];
for ( const run of runs ) for ( const [ id, c ] of Object.entries( run.data.islanders ) ) {

	lines.push( { run, id, name: run.label ? `${ run.label }: ${ c.name }` : c.name, from: c.from, series: c.series, states: c.states } );

}
// the panels: the keys asked for, else every key that changes for some islander, the needs first,
// then temperature and health, then the rest
const changes = ( xs ) => xs.some( ( v ) => v !== null && v !== xs.find( ( y ) => y !== null ) );
const keys = only ?? [ ...new Set( lines.flatMap( ( l ) => Object.keys( l.series ).filter( ( k ) => changes( l.series[ k ] ) ) ) ) ];
for ( const k of keys ) if ( ! lines.some( ( l ) => l.series[ k ] ) ) fail( `no islander has a curve of ${ k }` );
const order = ( k ) => k.startsWith( 'needs.' ) ? 0 : k === 'temperature' ? 1 : k === 'health' ? 2 : 3;
if ( ! only ) keys.sort( ( a, b ) => order( a ) - order( b ) );
const isTemperature = ( k ) => /temperature/i.test( k );

// colours told apart with every colour-vision type (Okabe and Ito's palette)
const COLOURS = [ '#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9', '#000000', '#F0E442' ];
const STATE_COLOURS = [ '#E69F00', '#56B4E9', '#CC79A7', '#009E73', '#D55E00', '#0072B2', '#999999', '#F0E442' ];
const colourOf = ( i ) => COLOURS[ i % COLOURS.length ];
const stateIds = [ ...new Set( lines.flatMap( ( l ) => l.states.map( ( s ) => s.state ) ) ) ].sort();
const stateColour = ( id ) => STATE_COLOURS[ stateIds.indexOf( id ) % STATE_COLOURS.length ];

// ------------------------------------------------------------------ layout

const W = 1100, LEFT = 70, RIGHT = 180, PANEL = 150, GAP = 26, STRIP = 16, TOP = 50;
const plotW = W - LEFT - RIGHT;
const x = ( hour ) => LEFT + plotW * hour / ( lastHour || 1 );
const panelTop = ( i ) => TOP + i * ( PANEL + GAP );
const stripsTop = panelTop( keys.length ) + 10;
const H = stripsTop + lines.length * ( STRIP + 4 ) + ( stateIds.length ? 40 : 10 ) + 20;
const esc = ( s ) => String( s ).replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' );
const num = ( v ) => Number( v.toFixed( 1 ) );

const svg = [];
svg.push( `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ W } ${ H }" width="${ W }" height="${ H }" font-family="system-ui, sans-serif" font-size="12">` );
svg.push( `<rect width="${ W }" height="${ H }" fill="#fff"/>` );
svg.push( `<text x="${ LEFT }" y="24" font-size="16" font-weight="600">${ esc( title ) }</text>` );

// midnights and six-hour marks (hours from the start: the start is startHour on day 1)
const marks = [];
for ( let h = ( 24 - startHour ) % 24 || 24; h <= lastHour; h += 24 ) marks.push( h );
const day = ( h ) => 1 + Math.floor( ( startHour + h ) / 24 );

/** A run's points of one key, within the hours drawn, as [hour, value]; null values skipped. */
function pointsOf( run, from, values ) {

	const pts = [];
	for ( let i = 0; i < values.length; i ++ ) {

		const hour = run.data.t[ from + i ];
		if ( hour === undefined || hour > lastHour || values[ i ] === null ) continue;
		pts.push( [ hour, values[ i ] ] );

	}
	return pts;

}

keys.forEach( ( key, p ) => {

	const top = panelTop( p ), bottom = top + PANEL;
	// the panel's range from every value drawn in it (the air's too on a temperature)
	const values = lines.flatMap( ( l ) => l.series[ key ] ? pointsOf( l.run, l.from, l.series[ key ] ).map( ( q ) => q[ 1 ] ) : [] );
	if ( isTemperature( key ) ) for ( const run of runs ) values.push( ...pointsOf( run, 0, run.data.air ).map( ( q ) => q[ 1 ] ) );
	let lo, hi, step;
	if ( isTemperature( key ) ) {

		// whole degrees a degree clear of the values, a line every 5 or 10
		step = Math.max( ...values ) - Math.min( ...values ) > 30 ? 10 : 5;
		lo = step * Math.floor( ( Math.min( ...values ) - 1 ) / step );
		hi = step * Math.ceil( ( Math.max( ...values ) + 1 ) / step );

	} else {

		lo = Math.min( 0, Math.floor( Math.min( ...values ) ) );
		hi = Math.max( 100, Math.ceil( Math.max( ...values ) ) );
		step = ( hi - lo ) / 4;

	}
	// a few pixels inside the frame, so a line along the top or the bottom shows
	const y = ( v ) => bottom - 4 - ( PANEL - 8 ) * ( v - lo ) / ( hi - lo || 1 );
	svg.push( `<rect x="${ LEFT }" y="${ top }" width="${ plotW }" height="${ PANEL }" fill="#fafafa" stroke="#ccc"/>` );
	svg.push( `<text x="${ LEFT }" y="${ top - 6 }" font-weight="600">${ esc( key ) }${ isTemperature( key ) ? ' (°C; grey: the air)' : '' }</text>` );
	// the value axis: a line at each step
	for ( let v = lo; v <= hi + 1e-9; v += step ) {

		svg.push( `<line x1="${ LEFT }" x2="${ LEFT + plotW }" y1="${ num( y( v ) ) }" y2="${ num( y( v ) ) }" stroke="#eee"/>` );
		svg.push( `<text x="${ LEFT - 6 }" y="${ num( y( v ) + 4 ) }" text-anchor="end" fill="#555">${ Number( v.toFixed( 1 ) ) }</text>` );

	}
	for ( const h of marks ) svg.push( `<line x1="${ num( x( h ) ) }" x2="${ num( x( h ) ) }" y1="${ top }" y2="${ bottom }" stroke="#bbb" stroke-dasharray="3 3"/>` );
	if ( isTemperature( key ) ) for ( const run of runs ) {

		const pts = pointsOf( run, 0, run.data.air );
		svg.push( `<polyline fill="none" stroke="#aaa" stroke-width="1.5" points="${ pts.map( ( [ h, v ] ) => `${ num( x( h ) ) },${ num( y( v ) ) }` ).join( ' ' ) }"/>` );
		// several runs: each air line named by its run, at its end
		const last = pts.at( - 1 );
		if ( runs.length > 1 && run.label && last ) svg.push( `<text x="${ num( x( last[ 0 ] ) + 4 ) }" y="${ num( y( last[ 1 ] ) + 4 ) }" fill="#888">air: ${ esc( run.label ) }</text>` );

	}
	lines.forEach( ( l, i ) => {

		if ( ! l.series[ key ] ) return;
		const pts = pointsOf( l.run, l.from, l.series[ key ] );
		svg.push( `<polyline fill="none" stroke="${ colourOf( i ) }" stroke-width="2" points="${ pts.map( ( [ h, v ] ) => `${ num( x( h ) ) },${ num( y( v ) ) }` ).join( ' ' ) }"/>` );

	} );

} );

// the time axis under the last panel: each midnight's day
const axisY = panelTop( keys.length ) - GAP + 14;
for ( const h of marks ) svg.push( `<text x="${ num( x( h ) ) }" y="${ axisY }" text-anchor="middle" fill="#555">day ${ day( h ) }</text>` );
if ( ! marks.some( ( h ) => x( lastHour ) - x( h ) < 60 ) ) svg.push( `<text x="${ LEFT + plotW }" y="${ axisY }" text-anchor="end" fill="#555">${ num( lastHour ) } h</text>` );

// the state strips
lines.forEach( ( l, i ) => {

	const top = stripsTop + i * ( STRIP + 4 );
	svg.push( `<rect x="${ LEFT }" y="${ top }" width="${ plotW }" height="${ STRIP }" fill="#f3f3f3"/>` );
	const lanes = Math.max( 1, new Set( l.states.map( ( s ) => s.state ) ).size ), laneOf = [ ...new Set( l.states.map( ( s ) => s.state ) ) ];
	for ( const s of l.states ) {

		const a = l.run.data.t[ s.from ], b = l.run.data.t[ s.to ];
		if ( a === undefined || a > lastHour ) continue;
		const h = STRIP / lanes, lane = laneOf.indexOf( s.state );
		svg.push( `<rect x="${ num( x( a ) ) }" y="${ num( top + lane * h ) }" width="${ Math.max( 1, num( x( Math.min( b, lastHour ) ) - x( a ) ) ) }" height="${ num( h ) }" fill="${ stateColour( s.state ) }"><title>${ esc( s.state ) }</title></rect>` );

	}

} );

// the legend: islanders beside the panels, states under the strips
lines.forEach( ( l, i ) => {

	const ly = TOP + 10 + i * 18;
	svg.push( `<line x1="${ W - RIGHT + 12 }" x2="${ W - RIGHT + 34 }" y1="${ ly }" y2="${ ly }" stroke="${ colourOf( i ) }" stroke-width="3"/>` );
	svg.push( `<text x="${ W - RIGHT + 40 }" y="${ ly + 4 }">${ esc( l.name ) }</text>` );
	svg.push( `<text x="${ W - RIGHT + 12 }" y="${ stripsTop + i * ( STRIP + 4 ) + 12 }">${ esc( l.name ) }</text>` );

} );
let lx = LEFT;
const legendY = stripsTop + lines.length * ( STRIP + 4 ) + 22;
if ( stateIds.length ) svg.push( `<text x="${ LEFT - 6 }" y="${ legendY + 4 }" text-anchor="end" fill="#555">states</text>` );
for ( const id of stateIds ) {

	svg.push( `<rect x="${ lx }" y="${ legendY - 6 }" width="14" height="12" fill="${ stateColour( id ) }"/>` );
	svg.push( `<text x="${ lx + 18 }" y="${ legendY + 4 }">${ esc( id ) }</text>` );
	lx += 30 + 7.5 * id.length;

}
svg.push( '</svg>' );

// ------------------------------------------------------------------ write

const target = path.resolve( out );
mkdirSync( path.dirname( target ), { recursive: true } );
const chart = svg.join( '\n' ) + '\n';
writeFileSync( target.replace( /\.html?$/i, '' ) + '.svg', chart );
writeFileSync( target, `<!DOCTYPE html>\n<meta charset="utf-8">\n<title>${ esc( title ) }</title>\n${ chart }` );
console.log( `plot-curves: ${ lines.length } islanders in ${ runs.length } run${ runs.length === 1 ? '' : 's' }, ${ keys.length } panels, ${ num( lastHour ) } h -> ${ path.relative( process.cwd(), target ).startsWith( '..' ) ? target : path.relative( process.cwd(), target ) }` );
