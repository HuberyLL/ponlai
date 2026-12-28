"""What makes a face one person's own: how its points lie off the mean head ( cm ).

A face of the library is a row of numbers ( `faces/<name>.json`, x ): the scans' hundred ways to differ,
once for the whole head and once more for the nose, the mouth and the eyes each ( blended out softly, so
that a nose may be another person's nose and still be a real one ), then small free pushes.

A person with `parents` on the card has a face put together out of two whole ones. Each part ( brow, eyes,
nose, mouth, jaw, cheeks, ears, skull ) comes mostly from one of them, as its way from the mean face of
the parent's own sex, laid on the mean of the child's. It is never the mean of the two: that of everybody's
parents would in a few generations be one face.
"""

import zlib
from functools import cache
from scan import *
import paths
from pathlib import Path

# middle x, y; reach x, y; where it begins and ends to fade
ZONES = dict(
	nose=( 0., 1.3, 2.1, 2.6, .95, 1.55 ), mouth=( 0., -3.4, 3.0, 1.9, .9, 1.5 ),
	eyes=( 3.3, 4.0, 2.3, 1.75, .85, 1.6 )
)

def zone( V, name ):
	x, y, a, b, near, far = ZONES[ name ]
	d = np.hypot( ( abs( V[ :, 0 ] ) - x ) / a, ( V[ :, 1 ] - y ) / b )
	return ( 1 - ss( near, far, d ) ) * ss( 5., 7.5, V[ :, 2 ] )

@cache
def pushes():
	"""The free pushes: bells of three sizes on points of one half of the face and on their twins. Returns
	how strongly each moves every point sideways, and up or ahead
	"""
	V = data()[ 'V' ].astype( float )
	rg = np.random.default_rng( 2 )
	face = np.arange( FACE )
	x, y, z = V[ face ].T
	face = face[ ( x >= -.01 ) & ( z > 3.5 ) & ( y > -9 ) & ( y < 9.5 ) ]
	near = lambda c, r: face[ ( ( ( V[ face ] - c ) / r ) ** 2 ).sum( 1 ) < 1 ]
	at, reach = [], []
	for pool, n, r in (
		( face, 46, 2.6 ), ( face, 80, 1.3 ), ( near( ( 3.2, 3.5, 9.2 ), ( 2.2, 1.3, 2.5 ) ), 30, .55 ),
		( near( ( 1.2, -3.4, 11 ), ( 2.2, 1.5, 3 ) ), 22, .55 )
	):
		# spread evenly: each next one is the point farthest from all before it
		chosen = [ int( rg.choice( pool ) ) ]
		d = np.full( len( pool ), 9e9 )
		for _ in range( n - 1 ):
			d = np.minimum( d, ( ( V[ pool ] - V[ chosen[ -1 ] ] ) ** 2 ).sum( 1 ) )
			chosen.append( int( pool[ d.argmax() ] ) )
		at.append( V[ chosen ] )
		reach += [ r ] * n
	at, reach = np.concatenate( at ), np.array( reach )
	bell = lambda c: np.exp( -( ( V[ :, None ] - c ) ** 2 ).sum( 2 ) / ( 2 * reach ** 2 ) )
	a, b = bell( at ), bell( at * MIRROR )
	return a - b, a + b

@cache
def of_library( name, even=True ):
	"""How a face of the library lies off the mean head; even: the same on both sides"""
	ways_ = ways() if even else data()[ 'I' ].astype( float )
	x = np.array( paths.face( name )[ 'x' ] )
	V = data()[ 'V' ].astype( float )
	D = np.tensordot( x[ :100 ], ways_, 1 )
	for k, n in enumerate( ZONES ):
		D += zone( V, n )[ :, None ] * np.tensordot( x[ 100 * k + 100:100 * k + 200 ], ways(), 1 )
	side, up = pushes()
	n = side.shape[ 1 ]
	a, b, c = x[ 400: ].reshape( 3, n )
	return D + np.stack( [ side @ a, up @ b, up @ c ], 1 )

# where each part lies on the mean face, and how far it reaches ( cm )
PARTS = dict(
	brow=( ( 2.5, 7.2, 9.6 ), ( 5.5, 2.3, 4. ) ), eyes=( ( 3.2, 3.6, 9. ), ( 2.3, 1.3, 2.2 ) ),
	nose=( ( 0, 1.0, 11.8 ), ( 2.1, 2.7, 2.8 ) ), mouth=( ( 0, -3.3, 11. ), ( 3.4, 1.7, 2.8 ) ),
	jaw=( ( 3.2, -6.0, 7.4 ), ( 4.2, 2.6, 4.2 ) ), cheeks=( ( 5.0, -.4, 7.8 ), ( 2.3, 2.3, 3.2 ) ),
	ears=( ( 7.6, 1.5, 1. ), ( 1.6, 3.6, 3.2 ) ), skull=None
)

def shares( father, mother, name ):
	"""For each part which parent it comes from ( 0 the father, 1 the mother ) and how much of it; and the
	dice after that, for what else the child is given ( game/tools/people )
	"""
	rg = np.random.default_rng( zlib.crc32( f'{father}+{mother}>{name}'.encode() ) )
	of = rg.permutation( np.arange( len( PARTS ) ) % 2 )
	return {
		p: ( int( t ), float( np.clip( rg.normal( .86, .06 ), .7, .97 ) ) ) for p, t in zip( PARTS, of )
	}, rg

@cache
def mean( sex ):
	"""The mean of the library's first twenty of a sex"""
	return np.mean( [ of_library( f'{sex[ 0 ]}{i:02d}', False ) for i in range( 1, 21 ) ], 0 )

@cache
def mean_features( sex ):
	"""What of that mean is not its shape; it looks level"""
	S = [ paths.face( f'{sex[ 0 ]}{i:02d}' ) for i in range( 1, 21 ) ]
	of = lambda get: np.mean( [ get( s ) for s in S ], 0 ).round( 3 ).tolist()
	return dict(
		open=of( lambda s: s[ 'open' ] ), lid=of( lambda s: s[ 'lid' ] ), stands=0.,
		brow={ k: of( lambda s: s[ 'brow' ][ k ] ) for k in ( 'line', 'half' ) }
	)

def parent( name ):
	"""A parent is somebody with a card or a face of the library: the face, and its sex"""
	if Path( paths.CARDS, 'cards', f'{name}.json' ).exists():
		name = paths.card( name )[ 'face' ]
	return name, paths.face( name )[ 'sex' ]

def mixed( sex, name, parents ):
	V = data()[ 'V' ].astype( float )
	q = np.stack( [ abs( V[ :, 0 ] ), V[ :, 1 ], V[ :, 2 ] ], 1 )
	weigh = {
		p: np.full( len( V ), .10 ) if at is None
		else np.exp( -( ( ( q - at[ 0 ] ) / at[ 1 ] ) ** 2 ).sum( 1 ) ) for p, at in PARTS.items()
	}
	total = sum( weigh.values() )
	# ( the scans' ways are not quite the same on both sides, and a little of that is left here )
	off = [ of_library( f, False ) - mean( s ) for f, s in map( parent, parents ) ]
	D = np.zeros_like( V )
	for p, ( t, share ) in shares( *parents, name )[ 0 ].items():
		D += ( weigh[ p ] / total )[ :, None ] * ( share * off[ t ] + ( 1 - share ) * off[ 1 - t ] )
	return mean( sex ) + D * 1.06

def shape( name, card ):
	"""How the points of this person's head lie off the mean head's"""
	if 'parents' in card:
		return mixed( card[ 'sex' ], name, card[ 'parents' ] )
	return mean( card[ 'sex' ] ) if card[ 'face' ] == 'mean' else of_library( card[ 'face' ] )

def features( name, card ):
	"""What of a face is not its shape: `open`, how wide the eyes stand; `lid`, the outline of the opening
	( degrees on the ball: inner corner, three points of the upper lid, outer corner, three of the lower
	); `brow`, its middle line and half widths ( cm ); `stands`, how far the head must bow to look level
	"""
	if card.get( 'face' ) == 'mean':
		return mean_features( card[ 'sex' ] )
	if 'parents' not in card:
		return paths.face( card[ 'face' ] )
	of, _ = shares( *card[ 'parents' ], name )
	S = [ paths.face( parent( p )[ 0 ] ) for p in card[ 'parents' ] ]

	def mix( part, get ):
		t, share = of[ part ]
		a, b = np.array( get( S[ t ] ), float ), np.array( get( S[ 1 - t ] ), float )
		return ( share * a + ( 1 - share ) * b ).round( 3 ).tolist()

	return dict(
		open=mix( 'eyes', lambda s: s[ 'open' ] ), lid=mix( 'eyes', lambda s: s[ 'lid' ] ),
		brow={ k: mix( 'brow', lambda s: s[ 'brow' ][ k ] ) for k in ( 'line', 'half' ) },
		stands=mix( 'skull', lambda s: s[ 'stands' ] )
	)
