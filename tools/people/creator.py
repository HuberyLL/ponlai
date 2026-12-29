#!/usr/bin/env -S uv run
# /// script
# requires-python = ">=3.12"
# dependencies = [ "numpy==2.2.4", "pillow==11.1.0" ]
# ///
"""Makes what a player shapes a person from: one plain man and one plain woman, and how each choice changes them.

Everybody has the same points, and what a slider, another face or more weight does to them can be added up:
a sum of finished people lies half a millimetre from the person truly made. So each choice is made once, by
the same steps as any person ( make.py ), and kept as its difference from the plain one; the page adds them
( packages/render/people/Shaping.ts ).

Usage:
    uv run tools/people/creator.py [ man | woman ] [ --jobs 8 ] [ --only pack ] [ --again <group> ]

Options:
    man, woman      one of the two ( default both )
    --jobs <n>      people made at once ( default 6: each takes about a gigabyte )
    --only pack     only packs again what has been made
    --again <group> makes the group again though it is there: face, fold, age, hair, beard, wear, slide
    --data <dir>    the library ( default artifacts/people/library )
    --out <dir>     where the packed files go ( default public/people/create )

What the choices are: game/content/people/create.json ( hair, beards, clothes, tattoos ); every face of
the library ( game/content/people/faces ); the sliders are SLIDERS below. A slider's end is as far as the
library's people differ from their mean ( REACH deviations ).

What it writes: shared.bin, what everybody shares; <sex>.bin, the plain person with the differences;
<sex>-hair-<kind>.bin, -beard-, -wear-: what is put on; ink.bin: the tattoos. No GPU; about half an hour for both the first time.

Exit codes: 0 made; 1 a step failed, its log is named; 2 a wrong argument or a source missing.
"""

import sys
from pathlib import Path

HERE = Path( __file__ ).resolve().parent
sys.path[ :0 ] = [ str( HERE.parent / 'kit' ), str( HERE ) ]
from help import answer_help
answer_help( __file__ )

import argparse
import json
import os
import shutil
from concurrent.futures import ThreadPoolExecutor

ROOT = HERE.parents[ 1 ]
CONTENT = ROOT / 'game/content/people'
SEXES, REACH = ( 'woman', 'man' ), 3.3
AGES = ( 45, 60, 75 )

# a slider of the face: the handles of head.py it moves, and how much of the way each goes. How far that is
# comes from the library's faces
MOVES = dict(
	faceWide=dict( zyg=( 1, 0, 0 ), temple=( .8, 0, 0 ), jaw5=( .7, 0, 0 ), bone=( .5, 0, 0 ) ),
	cheekbone=dict( bone=( .6, 0, .6 ), zyg=( .4, 0, .2 ) ),
	cheek=dict( cheek=( .6, 0, .8 ) ),
	foreheadHigh=dict( hair=( 0, 1, 0 ), fore=( 0, .4, 0 ), foreside=( 0, .4, 0 ) ),
	foreheadFull=dict( fore=( 0, 0, 1 ), foreside=( .2, 0, .7 ) ),
	browHigh=dict( brow=( 0, 1, 0 ), browin=( 0, .9, 0 ), browout=( 0, .9, 0 ) ),
	browRidge=dict( glab=( 0, 0, 1 ), browin=( 0, 0, 1 ), brow=( 0, 0, .8 ) ),
	jawWide=dict( jaw3=( .8, 0, 0 ), jaw4=( 1, 0, 0 ), jaw5=( .7, 0, 0 ) ),
	jawLow=dict( jaw4=( 0, -1, 0 ), jaw5=( 0, -.7, 0 ), jaw3=( 0, -.5, 0 ) ),
	chinLong=dict( chin=( 0, -1, 0 ), jaw1=( 0, -1, 0 ), chinf=( 0, -.6, 0 ), jaw2=( 0, -.6, 0 ) ),
	chinWide=dict( jaw1=( 1, 0, 0 ), jaw2=( .9, 0, 0 ) ),
	chinOut=dict( chin=( 0, 0, 1 ), chinf=( 0, 0, .8 ), jaw1=( 0, 0, .7 ) ),
	noseBridge=dict( nasion=( 0, 0, .8 ), bridge=( 0, 0, 1 ) ),
	noseBack=dict( side=( 1, 0, 0 ), side2=( 1, 0, 0 ) ),
	noseLong=dict( tip=( 0, -1, 0 ), tipside=( 0, -1, 0 ), wing=( 0, -.8, 0 ), sub=( 0, -.8, 0 ) ),
	noseTip=dict( tip=( 0, 0, 1 ), tipside=( 0, 0, .6 ), sub=( 0, 0, .3 ) ),
	noseUp=dict( tip=( 0, 1, 0 ), tipside=( 0, .7, 0 ) ),
	noseWing=dict( wing=( 1, 0, 0 ), tipside=( .5, 0, 0 ) ),
	mouthWide=dict( corner=( 1, 0, 0 ) ),
	mouthHigh={ k: ( 0, 1, 0 ) for k in ( 'corner', 'liptop', 'lipup', 'stomion', 'liplow', 'lipdown' ) },
	mouthOut={ k: ( 0, 0, 1 ) for k in ( 'liptop', 'lipup', 'stomion', 'liplow', 'lipdown' ) },
	lipUpper=dict( liptop=( 0, 1, .4 ), lipup=( 0, .9, .4 ) ),
	lipLower=dict( liplow=( 0, -1, .4 ), lipdown=( 0, -.9, .4 ) )
)
# what the handles do not reach: looks.slid. Both ends are made where the two are not each other's mirror
SLIDES = dict(
	eyesApart=dict( eyes=dict( apart=.20 ) ), eyesHigh=dict( eyes=dict( high=.22 ) ),
	eyesDeep=dict( eyes=dict( ahead=-.28 ) ), eyesLarge=dict( eyes=dict( large=.10 ) ),
	eyesOpen=dict( eyes=dict( open=.20 ) ), eyesSlant=dict( eyes=dict( slant=4.5 ) ),
	earsLarge=dict( ear=dict( size=.16 ) ), earsOut=dict( ear=dict( turn=16. ) )
)
MOOD = dict( mouthCorner=.9 )
# of the body: what the card's `frame` says at either end, or what is added to the proportions
FRAME = dict(
	tall=dict( woman=( 150., 180. ), man=( 160., 195. ) ), leg=( -2., 2. ), shoulder=( -3., 3. ), hip=( -3., 3. ),
	bone=( -2., 2. ), fat=( -.6, 1.3 ), fit=( 0., 1.1 )
)
BUILD = dict(
	waist=dict( build=dict( waist=.17 ) ), bust=dict( build=dict( bust=.36 ) ), arms=dict( build=dict( arm=.17 ) ),
	thighs=dict( build=dict( thigh=.14 ) ), calves=dict( build=dict( shin=.14 ) ), neck=dict( girth=.14 )
)

def fail( code, *words ):
	print( *words, file=sys.stderr )
	sys.exit( code )

def plain( sex, content ):
	"""The card of the plain one"""
	woman = sex == 'woman'
	return dict(
		sex=sex, face='mean', seed=75, eye=.5, fold='fan' if woman else 'inner', browfull=0., lips=.3,
		nod=[ 1.5, 0., 0. ], dark=.5, curl=.5, do=content[ sex ][ 'plain' ],
		frame=dict(
			tall=166. if woman else 177., leg=0., shoulder=0., hip=0., bone=0., fat=.3, fit=.5, age=25.
		),
		life=dict( mel=.4, blood=.5, tan=.4, freckles=.5, moles=.5, scars=0., rough=.4, oily=.4 ),
		grey=0., mood=0., wear=next( iter( content[ sex ][ 'wear' ].values() ) ), ink=[], fur=0.
	)

def reach( sex ):
	"""How far each slider of MOVES goes, cm: REACH deviations of the library's faces along its way"""
	import numpy as np
	import faces
	import head
	V = faces.data()[ 'V' ].astype( float )
	at = { k: np.linalg.norm( V[ :11248 ] - p, axis=1 ).argmin() for k, p in head.AT.items() }
	D = np.array( [ faces.of_library( f, False ) for f in library( sex ) ] )
	D = D - D.mean( 0 )
	out = {}
	for name, ways in MOVES.items():
		w = np.array( list( ways.values() ), float )
		d = np.stack( [ D[ :, at[ k ] ] for k in ways ], 1 )
		out[ name ] = round( float( REACH * ( ( d * w ).sum( ( 1, 2 ) ) / ( w ** 2 ).sum() ).std() ), 3 )
	return out

def library( sex ):
	return sorted( p.stem for p in ( CONTENT / 'faces' ).glob( f'{sex[ 0 ]}[0-9][0-9].json' ) )

def variants( sex, content ):
	"""Everybody there is to make: name -> ( card, whether the whole person or only the bare figure )"""
	base, c = plain( sex, content ), content[ sex ]
	out = { 'plain': ( base, True ) }
	add = lambda group, name, whole=True, **k: out.__setitem__( f'{group}-{name}', ( base | k, whole ) )
	for f in library( sex ):
		add( 'face', f, face=f )
	for f in ( 'fan', 'inner', 'none' ):
		if f != base[ 'fold' ]:
			add( 'fold', f, fold=f )
	for a in AGES:
		add( 'age', a, frame=base[ 'frame' ] | dict( age=float( a ) ) )
	for k, do in c[ 'hair' ].items():
		add( 'hair', k, do=do )
	for k, v in c.get( 'beard', {} ).items():
		add( 'beard', k, whiskers=v, frame=base[ 'frame' ] | dict( age=29. ) )
	for k, v in c[ 'wear' ].items():
		if v is not base[ 'wear' ]:
			add( 'wear', k, wear=v )
	far = reach( sex )
	both = lambda name, get: [ add( 'slide', f'{name}{"+" if s > 0 else "-"}', False, **get( s ) ) for s in ( 1, -1 ) ]
	times = lambda v, s: { k: times( w, s ) for k, w in v.items() } if isinstance( v, dict ) else v * s
	for k, ways in MOVES.items():
		both( k, lambda s: dict( slides=dict( moves={ h: [ far[ k ] * s * q for q in w ] for h, w in ways.items() } ) ) )
	for k, v in ( SLIDES | { k: v for k, v in BUILD.items() if k != 'bust' or sex == 'woman' } ).items():
		both( k, lambda s: dict( slides=times( v, s ) ) )
	for k, v in MOOD.items():
		both( k, lambda s: dict( mood=v * s ) )
	for k, v in FRAME.items():
		lo, hi = v[ sex ] if isinstance( v, dict ) else v
		both( k, lambda s: dict( frame=base[ 'frame' ] | { k: hi if s > 0 else lo } ) )
	return out

def main():
	a = argparse.ArgumentParser( add_help=False )
	a.add_argument( 'sex', nargs='*' )
	a.add_argument( '--jobs', type=int, default=6 )
	a.add_argument( '--only' )
	a.add_argument( '--again', action='append', default=[] )
	a.add_argument( '--data' )
	a.add_argument( '--out', default=str( ROOT / 'public/people/create' ) )
	o = a.parse_args()
	if set( o.sex ) - set( SEXES ) or o.only not in ( None, 'pack' ):
		fail( 2, 'see --help: only man and woman, and --only pack' )
	if o.data:
		os.environ[ 'PEOPLE_DATA' ] = str( Path( o.data ).resolve() )
	import paths
	library_ = Path( paths.DATA )
	if not ( library_ / 'bones.npz' ).exists():
		fail( 2, 'the library is not made yet: uv run tools/people/make.py library' )
	# its own folder, which finds the library's files under their own names
	data = library_.parent / 'create'
	( data / 'cards' ).mkdir( parents=True, exist_ok=True )
	( data / 'logs' ).mkdir( exist_ok=True )
	for f in library_.glob( '*.npz' ):
		if f.stem.split( '-' )[ 0 ] in ( 'whole', 'neck', 'nails', 'ink', 'anybody', 'atlas', 'gamemesh', 'bones', 'body', 'ict' ):
			link = data / f.name
			link.unlink( missing_ok=True )
			link.symlink_to( f )
	if not ( data / 'faces' ).exists():
		( data / 'faces' ).symlink_to( CONTENT / 'faces' )
	os.environ.update( PEOPLE_DATA=str( data ), PEOPLE_CARDS=str( data ), PEOPLE_OUT=str( data / 'made' ) )
	( data / 'made' ).mkdir( exist_ok=True )
	import make
	content = json.loads( ( CONTENT / 'create.json' ).read_text() )
	sexes = [ s for s in SEXES if s in o.sex or not o.sex ]
	jobs = []
	for sex in sexes:
		for name, ( card, whole ) in variants( sex, content ).items():
			who, file = f'{sex}-{name}', data / 'cards' / f'{sex}-{name}.json'
			text = json.dumps( card )
			done = data / 'made' / f'{who}.bin' if whole else data / f'{who}.npz'
			same = file.exists() and file.read_text() == text and done.exists()
			if o.only == 'pack' or same and name.split( '-' )[ 0 ] not in o.again:
				continue
			file.write_text( text )
			jobs.append( ( who, make.PERSON if whole else make.PERSON[ :1 ] ) )
	print( len( jobs ), 'to make', flush=True )

	def one( job ):
		who, steps = job
		for m in steps:
			log = data / 'logs' / f'{who}-{m}.txt'
			why = make.step( m, f'make( {who!r} )', log )
			if why:
				print( f'{who}: {m} failed: {why}\n  {log}', flush=True )
				return False
		print( who, flush=True )
		return True

	with ThreadPoolExecutor( max( 1, o.jobs ) ) as pool:
		if not all( list( pool.map( one, jobs ) ) ):
			sys.exit( 1 )
	out = Path( o.out )
	out.mkdir( parents=True, exist_ok=True )
	os.environ[ 'PEOPLE_OUT' ] = str( out )
	shutil.copyfile( library_.parent / 'files/shared.bin', out / 'shared.bin' )
	calls = {
		s: f'make( {s!r}, {sorted( variants( s, content ) )!r}, {str( out )!r} )' for s in sexes
	} | { 'tattoos': f'drawn( {str( out )!r} )' }
	log = lambda what: data / 'logs' / f'{what}-choices.txt'
	with ThreadPoolExecutor() as pool:
		for what, why in zip( calls, pool.map( lambda w: make.step( 'choices', calls[ w ], log( w ) ), calls ) ):
			if why:
				fail( 1, f'{what}: packing failed: {why}\n  {log( what )}' )
			print( log( what ).read_text().strip().split( '\n' )[ -1 ], flush=True )

if __name__ == '__main__':
	main()
