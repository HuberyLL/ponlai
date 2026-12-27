# /// script
# requires-python = ">=3.12"
# dependencies = [ "numpy==2.2.4" ]
# ///
"""Deals new NPCs: whole people, or the children of two, as cards that tools/people/make.py makes.

When to use: a world needs people it does not have yet. Nothing on a card is chosen by hand. A face is put
together out of two whole good ones of the library, brow, eyes, nose, mouth and jaw each mostly from one
of them; a build, a skin, hair, a beard, clothes and drawings on the skin come from the dice. Strangers
named together are dealt like playing cards, so that no face, way to wear the hair or colours come twice in
a small group. The same names always give the same people.

Usage:
    uv run game/tools/people/deal.py strangers p13=woman:27 p14=man:52
    uv run game/tools/people/deal.py children fa1 mo1 fk5=woman:9 fk6=man:20

Arguments:
    strangers <name>=<man|woman>:<age> …
    children <father> <mother> <name>=<man|woman>:<age> …     father and mother are names of cards

Options:
    --cards <dir>   the folder of cards/ and faces/ ( default game/content/people )
    --print         prints the cards and writes nothing
    --replace       writes over cards that are there

What it writes: <cards>/cards/<name>.json, and a line about each. No GPU, a few seconds.

Exit codes: 0 dealt; 2 a word it does not understand, a parent without a card, or a card that is there.
"""

import sys
from pathlib import Path

ROOT = Path( __file__ ).resolve().parents[ 3 ]
sys.path[ :0 ] = [ str( ROOT / 'tools/kit' ), str( ROOT / 'tools/people' ) ]
from help import answer_help
answer_help( __file__ )

import json
import os
import re
import textwrap
import zlib
import numpy as np
import styles
import worn

dice = lambda words: np.random.default_rng( zlib.crc32( words.encode() ) )
clipped = lambda v, lo, hi, d=3: round( float( np.clip( v, lo, hi ) ), d )

def of_face( name, sex ):
	"""What goes with a face of the library and is not seen in it: it was never a whole person"""
	rg = dice( f'{name}/card' )
	u = lambda a, b: round( float( rg.uniform( a, b ) ), 3 )
	# ( the skin, now given by `life`: thrown, or those who are there would not come again )
	u( 0, 1 ), u( -1, 1 )
	eye = u( 0, 1 )
	p = np.array( ( .55, .33, .12 ) if sex == 'woman' else ( .14, .30, .56 ) )
	return dict(
		face=name, sex=sex, eye=eye, fold=str( rg.choice( ( 'fan', 'inner', 'none' ), p=p / p.sum() ) ),
		browfull=u( -1, 1 ), lips=u( -1, 1 )
	)

def build( rg, sex, age ):
	n = lambda s: clipped( rg.normal( 0, s ), -1, 1, 2 )
	man = sex == 'man'
	tall = rg.normal( 177, 6.2 ) if man else rg.normal( 165, 5.6 )
	return dict(
		tall=clipped( tall, 163 if man else 152, 194 if man else 181, 1 ), leg=n( .42 ), shoulder=n( .40 ),
		hip=n( .42 ), bone=n( .42 ),
		fat=clipped(
			.30 + .11 * rg.normal() + .10 * max( 0, rg.normal() ) + .0022 * max( 0, age - 30 ), .14, .80, 2
		),
		fit=clipped( rg.normal( .64 if man else .56, .15 ), .25, .97, 2 ), age=age
	)

def life( rg, sex, age ):
	"""Pigment, blood and what the years, the sun and work have left"""
	y = min( 1., age / 26 )
	man = sex == 'man'
	u = lambda a, b: round( float( rg.uniform( a, b ) ), 3 )
	return dict(
		mel=clipped( rg.normal( .47 if man else .42, .065 ), .30, .62 ),
		blood=clipped( rg.normal( .5, .05 ), .38, .62 ), tan=round( u( .40, .95 ) * ( .6 + .4 * y ), 3 ),
		freckles=u( .35, .85 ) if rg.uniform() < .22 else u( 0, .12 ), moles=round( u( .10, .65 ) * y, 3 ),
		scars=round( float( rg.uniform() ** 1.6 ) * min( 1.2, age / 40 ) * ( 1. if man else .55 ), 3 ),
		rough=round( ( .48 if man else .30 ) * ( .55 + .45 * y ) + u( 0, .22 ) * y, 3 ), oily=u( .28, .62 )
	)

def curl( rg ):
	"""How much the hair curls: mostly straight to waves, some curls, seldom coils"""
	a = rg.uniform()
	return round(
		float(
			.36 * rg.uniform() ** 1.1 if a < .76 else rg.uniform( .38, .72 ) if a < .96
			else rg.uniform( .88, 1. )
		), 3
	)

mood = lambda name: clipped( dice( f'{name}/mood' ).normal( .50, .28 ), -.35, 1., 2 )

def born( father, mother, name, sex, age ):
	"""A child of two: what it is born with comes from the one or the other piece by piece, not as their
	mean, or in a few generations everybody would have one face. Colour is mixed, for it hangs on many
	small things. The face itself follows from the parents' names ( tools/people/faces.py )
	"""
	import faces
	F, M = father, mother
	_, rg = faces.shares( F[ 'name' ], M[ 'name' ], name )
	either = lambda: ( F, M )[ int( rg.integers( 2 ) ) ]
	one = lambda key, d: either().get( key, d )
	part = lambda who, key, d, of: who.get( of, {} ).get( key, d )
	middle = lambda key, d, of: .5 * ( part( F, key, d, of ) + part( M, key, d, of ) )
	z = .5 * (
		( part( F, 'tall', 180, 'frame' ) - 177 ) / 6.5 + ( part( M, 'tall', 167, 'frame' ) - 165 ) / 6.
	) + rg.normal( 0, .55 )
	frame = dict(
		tall=round( 177 + 6.5 * z if sex == 'man' else 165 + 6. * z, 1 ), age=age,
		fat=clipped( middle( 'fat', .3, 'frame' ) + rg.normal( 0, .07 ), .12, .8, 2 ),
		fit=clipped( middle( 'fit', .5, 'frame' ) + rg.normal( 0, .1 ), .2, .95, 2 ),
		**{
			b: clipped( part( either(), b, 0., 'frame' ) + rg.normal( 0, .25 ), -1, 1, 2 )
			for b in ( 'leg', 'shoulder', 'hip', 'bone' )
		}
	)
	if age < 15:
		kinds = ( 'twobuns', 'twinplaits', 'bob', 'fringed', 'lowtail' ) if sex == 'woman' else (
			'crop', 'topknot', 'buzz', 'foretop', 'mantail'
		)
	else:
		kinds = ( None, )
	c = dict( sex=sex, parents=[ F[ 'name' ], M[ 'name' ] ] )
	c.update(
		seed=int( rg.integers( 1, 1000 ) ), eye=one( 'eye', .5 ), fold=one( 'fold', 'fan' ),
		browfull=one( 'browfull', 0. ), lips=one( 'lips', 0. ),
		dark=( M if sex == 'woman' else F ).get( 'dark', .5 )
	)
	c[ 'curl' ] = clipped( one( 'curl', .2 ) + rg.normal( 0, .04 ), 0, 1 )
	c[ 'do' ] = styles.deal( sex, rg, kinds[ int( rg.integers( len( kinds ) ) ) ] )
	y = min( 1., age / 26 )
	c.update(
		frame=frame,
		life=dict(
			mel=clipped( middle( 'mel', .42, 'life' ) + rg.normal( 0, .03 ), .02, 1.3 ),
			blood=clipped( middle( 'blood', .5, 'life' ) + rg.normal( 0, .04 ), .02, 1.3 ),
			tan=round( .3 + .4 * y * float( rg.uniform( .5, 1.2 ) ), 2 ),
			freckles=round(
				max( 0., float( part( either(), 'freckles', 0, 'life' ) + rg.normal( 0, .08 ) ) )
				* min( 1., age / 9 ), 2
			),
			moles=round( .4 * y, 2 ), scars=round( .25 * y * float( rg.uniform() ), 2 ),
			rough=round( .15 + .35 * y, 2 ), oily=round( .3 + .2 * y, 2 )
		),
		nod=[ float( rg.uniform( 0, 3 ) ), float( rg.uniform( -2.5, 2.5 ) ), float( rg.uniform( -8, 8 ) ) ]
	)
	return c

def dressed( c, name, rg, scheme ):
	"""The rest of a card: a beard, the mood, hair on the body, clothes, drawings"""
	sex, age = c[ 'sex' ], c[ 'frame' ][ 'age' ]
	b = worn.beard( rg, age ) if sex == 'man' and age >= 17 else None
	c.update( { 'whiskers': b } if b else {} )
	c[ 'mood' ] = mood( name )
	c[ 'fur' ] = worn.fur( rg, age, sex )
	c[ 'wear' ] = worn.clothes( sex, rg, age, scheme )
	c[ 'ink' ] = worn.ink( rg, age, sex )
	return c

def strangers( people, library ):
	"""library: the faces' names, by sex"""
	lot = dice( ' '.join( n for n, _, _ in people ) )
	fathers, mothers = lot.permutation( library[ 'man' ] ), lot.permutation( library[ 'woman' ] )
	kinds = dict(
		man=lot.permutation( list( styles.MAN ) ), woman=lot.permutation( list( styles.WOMAN ) )
	)
	schemes = lot.permutation( len( worn.SCHEME ) )
	count = dict( man=0, woman=0 )
	out = {}
	for i, ( name, sex, age ) in enumerate( people ):
		rg = dice( f'islander {name}' )
		f, m = str( fathers[ i % len( fathers ) ] ), str( mothers[ i % len( mothers ) ] )
		c = born( dict( of_face( f, 'man' ), name=f ), dict( of_face( m, 'woman' ), name=m ), name, sex, age )
		kind = str( kinds[ sex ][ count[ sex ] % len( kinds[ sex ] ) ] )
		count[ sex ] += 1
		u = lambda a, b: round( float( rg.uniform( a, b ) ), 3 )
		c.update(
			frame=build( rg, sex, age ), life=life( rg, sex, age ), curl=curl( rg ), eye=u( 0, 1 ), dark=u( 0, 1 ),
			browfull=u( -1, 1 ), lips=u( -1, 1 )
		)
		# ( a side, now in the way the hair is worn: thrown for the same reason as in of_face )
		rg.choice( ( -1, 1 ) )
		c[ 'grey' ] = round( float( rg.uniform( -1, 1 ) ), 2 )
		if age >= 15:
			c[ 'do' ] = styles.deal( sex, rg, kind )
		out[ name ] = dressed( c, name, rg, int( schemes[ i % len( schemes ) ] ) )
	return out

def children( father, mother, people ):
	out = {}
	for name, sex, age in people:
		rg = dice( f'child {name}' )
		c = born( father, mother, name, sex, age )
		out[ name ] = dressed( c, name, rg, int( rg.integers( len( worn.SCHEME ) ) ) )
	return out

ORDER = (
	'sex', 'face', 'parents', 'seed', 'eye', 'fold', 'browfull', 'lips', 'nod', 'dark', 'curl', 'do', 'frame',
	'life', 'grey', 'mood', 'whiskers', 'stubble', 'wear', 'ink', 'fur'
)

def tidy( v ):
	"""Four decimals are enough for anything on a card"""
	if isinstance( v, dict ):
		return { k: tidy( x ) for k, x in v.items() }
	if isinstance( v, ( list, tuple ) ):
		return [ tidy( x ) for x in v ]
	return round( v, 4 ) if isinstance( v, float ) else v

def written( v, indent='' ):
	"""JSON to be read: what fits stands on one line"""
	s = json.dumps( v, ensure_ascii=False )
	if len( s ) + len( indent ) < 100 or not isinstance( v, ( dict, list ) ):
		return s
	i = indent + '\t'
	if isinstance( v, dict ):
		return '{\n' + ',\n'.join( f'{i}{json.dumps( k )}: {written( x, i )}' for k, x in v.items() ) + f'\n{indent}}}'
	if all( len( json.dumps( x ) ) < 60 for x in v ):
		return '[\n' + textwrap.fill(
			', '.join( json.dumps( x ).replace( ' ', '\0' ) for x in v ), 97, initial_indent=i, subsequent_indent=i,
			expand_tabs=False, break_long_words=False, break_on_hyphens=False
		).replace( '\0', ' ' ) + f'\n{indent}]'
	return '[\n' + ',\n'.join( i + written( x, i ) for x in v ) + f'\n{indent}]'

def stop( *words ):
	print( *words, file=sys.stderr )
	sys.exit( 2 )

def main( args ):
	flags = [ a for a in args if a in ( '--print', '--replace' ) ]
	args = [ a for a in args if a not in flags ]
	if '--cards' in args:
		i = args.index( '--cards' )
		if i + 1 >= len( args ):
			stop( '--cards needs a folder' )
		os.environ[ 'PEOPLE_CARDS' ] = args[ i + 1 ]
		del args[ i:i + 2 ]
	import paths
	folder = Path( paths.CARDS )
	way, rest = ( args[ 0 ], args[ 1: ] ) if args else ( '', [] )
	if way == 'children' and len( rest ) > 2:
		parents, rest = rest[ :2 ], rest[ 2: ]
	elif way != 'strangers' or not rest:
		stop( 'strangers <name>=<sex>:<age> …, or children <father> <mother> <name>=<sex>:<age> …: see --help' )
	people = []
	for a in rest:
		m = re.fullmatch( r'([A-Za-z0-9-]+)=(man|woman):(\d+(?:\.\d+)?)', a )
		if not m:
			stop( f'"{a}" is not <name>=<man|woman>:<age>' )
		people.append( ( m[ 1 ], m[ 2 ], float( m[ 3 ] ) ) )
	there = [ n for n, _, _ in people if ( folder / 'cards' / f'{n}.json' ).exists() ]
	if there and not flags:
		stop( 'there is a card already for', ', '.join( there ), '( --replace writes over it )' )
	if way == 'strangers':
		library = dict( man=[], woman=[] )
		# ( m01 … m28, then mn1 … mn6 )
		for f in sorted( p.stem for p in ( folder / 'faces' ).glob( '*.json' ) ):
			library[ paths.face( f )[ 'sex' ] ].append( f )
		new = strangers( people, library )
	else:
		for p in parents:
			if not ( folder / 'cards' / f'{p}.json' ).exists():
				stop( f'no card for {p}' )
		new = children( *( dict( paths.card( p ), name=p ) for p in parents ), people )
	for n, c in new.items():
		text = written( tidy( { k: c[ k ] for k in ORDER if k in c } ) ) + '\n'
		if '--print' in flags:
			print( f'{n}: {text}', end='' )
			continue
		( folder / 'cards' / f'{n}.json' ).write_text( text )
		f = c[ 'frame' ]
		print(
			n, c[ 'sex' ], f'{f[ "age" ]:g}', 'of', *c[ 'parents' ], f'{f[ "tall" ]} cm', 'hair', c[ 'do' ][ 'kind' ],
			'beard', c.get( 'whiskers', {} ).get( 'kind', 'none' )
		)

if __name__ == '__main__':
	main( sys.argv[ 1: ] )
