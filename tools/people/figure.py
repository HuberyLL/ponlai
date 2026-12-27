"""One person, bare: head and body in one skin, standing as they stand, with the eyes, lashes, brows and
short hairs, the marks on the skin, and what is drawn on it. make( name ) leaves DATA<name>.npz for
attire.py and export.py.

Everybody has the same points and faces ( whole.py ), and a `rest`: each point's place on the mean head
and on the unmoved body, in cm in the head's frame, by which everything on the skin is placed.
"""

from surface import *
import ages
import brows
import build
import fur
import ink
import looks
import neck
import skin
import stance
import traits
from hairline import EDGE
from head import headmesh
from lashes import lashes, pressed

def place( v, off ):
	"""From the head's frame ( cm ) to the body's ( metres, z up, facing -y )"""
	return np.stack( [ v[ ..., 0 ], -v[ ..., 2 ], v[ ..., 1 ] ], -1 ) * .01 + off

def back( v, off ):
	q = ( v - off ) * 100
	return np.stack( [ q[ ..., 0 ], q[ ..., 2 ], -q[ ..., 1 ] ], -1 )

def head_at( p, up=0. ):
	"""Where the head's frame stands on the body: by the base mesh's own eyes"""
	e = np.load( DATA + f'body-{p[ "body" ]}.npz' )[ 'eyeL' ]
	return np.array( [ 0, e[ 1 ] + .0793 + p[ 'back' ], e[ 2 ] - .0361 + up ] )

def flesh( p ):
	"""The unmoved body ( metres ), its own muscles, bones and fat standing out, in the one order of points
	that man and woman share; and each point's way to the nearest hand's tip. The chest of a woman and
	the groin stay as they are
	"""
	b = np.load( DATA + f'body-{p[ "body" ]}.npz' )
	B, F = b[ 'v2' ].astype( float ), b[ 'L2' ]
	g = stance.reach( p[ 'body' ] )
	n = vnormals( B, F )
	x, y, z = abs( B[ :, 0 ] ), B[ :, 1 ], B[ :, 2 ]
	below = lambda a, b: 1 - ss( p[ 'cut' ] - a, p[ 'cut' ] - b, z )
	still = np.maximum(
		np.exp( -( ( x / .075 ) ** 2 + ( ( z - .80 ) / .085 ) ** 2 ) ** 2 ) * ( y < .06 ),
		np.exp( -( ( ( x - .085 ) / .085 ) ** 2 + ( ( z - 1.20 ) / .085 ) ** 2 ) ** 2 ) * ( y < -.02 )
		* ( 1. if p[ 'body' ] == 'female' else .45 )
	)
	k = p[ 'relief' ] * ( 1 - still ) * below( .075, .03 ) * ss( .16, .28, g ) * (
		1 - .45 * ( 1 - ss( .50, .70, g ) )
	) * ss( .05, .14, z ) * stance.flesh( p[ 'body' ], B, g )
	rise = k * np.clip( stance.relief( p[ 'body' ] ), -.006, .006 ) + stance.muscles(
		p[ 'body' ], B, n, g, { k: v for k, v in p[ 'muscle' ].items() if k != 'trap' }
	) * below( .035, .005 )
	if p[ 'fat' ]:
		# along the body's even direction, not each fold's own
		even = nz( smooth( n, F, np.ones( len( B ) ), 60, .6 ) )
		B = B + even * ( build.layer( p[ 'body' ], B, n, g, p[ 'fat' ] ) * below( .055, .010 ) )[ :, None ]
	B = navel( B + n * rise[ :, None ], *p[ 'navel' ] )
	if p[ 'body' ] == 'female':
		o = np.load( DATA + 'whole.npz' )[ 'her' ]
		B, g = B[ o ], g[ o ]
	return B, g

def navel( B, z0, wide, tall, deep, R=.034 ):
	"""A navel with an edge: the mesh is too coarse there, so its points are drawn together round the place
	first, along the skin; then a small pit, a low rim, a hood above
	"""
	d = np.hypot( B[ :, 0 ], B[ :, 2 ] - z0 )
	front = B[ :, 1 ] < -.05
	k, near = np.nonzero( front & ( d < R ) )[ 0 ], np.nonzero( front & ( d < R * 1.7 ) )[ 0 ]
	Q, y = B[ near ][ :, [ 0, 2 ] ] - ( 0, z0 ), B[ near, 1 ].copy()
	q = B[ k ][ :, [ 0, 2 ] ] - ( 0, z0 )
	q = q * ( ( np.linalg.norm( q, axis=1 ) / R ) ** .8 )[ :, None ]
	out = []
	for c in q:
		w = np.sqrt( np.exp( -( ( Q - c ) ** 2 ).sum( 1 ) / .0065 ** 2 ) )
		A = np.stack( [ np.ones( len( Q ) ), *( Q - c ).T ], 1 )
		out.append( np.linalg.lstsq( A * w[ :, None ], y * w, rcond=None )[ 0 ][ 0 ] )
	B = B.copy()
	B[ k, 0 ], B[ k, 1 ], B[ k, 2 ] = q[ :, 0 ], out, q[ :, 1 ] + z0
	e = np.hypot( B[ k, 0 ] / wide, q[ :, 1 ] / tall )
	up = np.clip( q[ :, 1 ] / tall, -1.5, 1.5 )
	B[ k, 1 ] += deep * np.exp( -e ** 2.4 ) * ( 1 + .30 * up ) - .0012 * np.exp(
		-( ( e - 1.9 ) / .55 ) ** 2
	) * ( 1 + .55 * up )
	return B

def set_by_chin( p, X ):
	"""How much higher than by the eyes the head stands, so that its chin, bowed, is where it belongs"""
	R = X[ :, 3:6 ]
	m = ( abs( R[ :, 0 ] ) < .02 ) & ( R[ :, 1 ] > -11 ) & ( R[ :, 1 ] < -7 ) & ( R[ :, 2 ] > 6.5 )
	nod = Nod( p[ 'nod' ], p[ 'cut' ] )
	T = nod.R()
	q = ( place( X[ m, :3 ], head_at( p ) ) - nod.k ) @ T.T + nod.k
	z = q[ ( q @ np.array( [ 0, -.5, -1. ] ) ).argmax(), 2 ]
	return ( p[ 'chin' ] - z ) / T[ 2, 2 ]

def figure( p ):
	"""The whole person of the look p, not yet standing: V ( place; rest; how much of a lid's edge; how much
	of the inside of mouth and eyes; way to the hand's tip ), F, 1 on the head's points, the eyes, the
	head's frame, the scan's own points, how much of the head's turn each point takes, the frame of `rest`
	"""
	X, _, eyes, raw = headmesh( p, 2 )
	off = head_at( p, set_by_chin( p, X ) )
	B, g = flesh( p )
	M = neck.Neck( 'f' if p[ 'body' ] == 'female' else 'm' )
	nh, b, at = int( M.w[ 'nh' ] ), M.w[ 'body' ], M.n[ 'off' ]
	joined = lambda girth: M( place( X[ :, :3 ], off ), B, girth, p[ 'under' ], p[ 'slope' ] )
	P = joined( p[ 'girth' ] )
	if p[ 'slim' ]:
		thin = neck.narrowest( P, off )
		if thin < p[ 'slim' ]:
			P = joined( p[ 'girth' ] * p[ 'slim' ] / thin )
	if p[ 'tuck' ]:
		P = neck.tucked( P, off, p[ 'tuck' ] )
	V = np.zeros( ( len( P ), 9 ) )
	V[ :, :3 ] = P
	V[ :nh, 3:6 ] = M.rest( X[ :, 3:6 ], back( M.n[ 'Z' ], at ) )
	V[ nh:, 3:6 ] = back( B[ b ], at )
	V[ :nh, 6:8 ] = X[ :, 6:8 ]
	V[ :nh, 8 ], V[ nh:, 8 ] = 9., g[ b ]
	h = np.zeros( len( V ) )
	h[ :nh ] = 1
	say( 'head and body', V.shape )
	return V, M.w[ 'F' ], h, eyes, off, raw, M.n[ 'turn' ], at

def turn3( rx, ry, rz ):
	a, b, c = np.radians( ( rx, ry, rz ) )
	X = np.array( [ [ 1, 0, 0 ], [ 0, np.cos( a ), -np.sin( a ) ], [ 0, np.sin( a ), np.cos( a ) ] ] )
	Y = np.array( [ [ np.cos( b ), 0, np.sin( b ) ], [ 0, 1, 0 ], [ -np.sin( b ), 0, np.cos( b ) ] ] )
	Z = np.array( [ [ np.cos( c ), -np.sin( c ), 0 ], [ np.sin( c ), np.cos( c ), 0 ], [ 0, 0, 1 ] ] )
	return Z @ Y @ X

class Nod:
	"""The head turned on the neck: pitch ( + looks down ), roll ( + toward their left shoulder ), yaw ( +
	toward their left ), in degrees; w: the share of it a point takes
	"""

	def __init__( s, angles, zc ):
		s.a = np.array( angles, float )
		s.z = zc
		s.k = np.array( [ 0, .012, zc - .015 ] )

	def __call__( s, v, w ):
		w = np.broadcast_to( np.asarray( w, float ), len( v ) )
		lo = np.floor( w * 64 ).astype( int )
		t = w * 64 - lo
		out = np.zeros_like( v )
		for i in np.unique( np.concatenate( [ lo, lo + 1 ] ) ):
			R = turn3( *( s.a * min( i, 64 ) / 64 ) )
			a = lo == i
			b = lo + 1 == i
			r = lambda m: ( v[ m ] - s.k ) @ R.T + s.k
			out[ a ] += ( 1 - t[ a ] )[ :, None ] * r( a )
			out[ b ] += t[ b ][ :, None ] * r( b )
		return out

	def R( s ):
		return turn3( *s.a )

def standing( p, V, F, turn, off ):
	"""The unmoved figure V standing as this person stands. Returns its points, how the head is turned, and
	the head's frame, carried along where a back rounds
	"""
	body, g = p[ 'body' ], V[ :, 8 ]
	B = V[ :, :3 ]
	B = B + vnormals( B, F ) * stance.muscles(
		body, B, vnormals( B, F ), g, dict( trap=p[ 'muscle' ][ 'trap' ] )
	)[ :, None ]
	nod = Nod( p[ 'nod' ], p[ 'cut' ] )
	W = nod( stance.Stance( body, p[ 'build' ], p[ 'stand' ], p[ 'cut' ] )( B, g ), turn )
	if p.get( 'stoop' ):
		W, d = stance.stooped( body, V[ :, :3 ], W, g, turn, p[ 'stoop' ], p[ 'cut' ] )
		nod.k, off = nod.k + d, off + d
	return W, nod, off

def straight( W, V, h, nod, off ):
	"""How far the middle line of the face leaves the middle, mm"""
	P = V[ :, 3:6 ]
	m = ( h > .5 ) & ( abs( P[ :, 0 ] ) < .02 ) & ( P[ :, 1 ] > -8. ) & ( P[ :, 2 ] > 7. )
	assert m.sum() > 40
	return abs( back( ( W[ m ] - nod.k ) @ nod.R() + nod.k, off )[ :, 0 ] ).max() * 10

def anybody():
	"""The figure that stands for everybody: DATAanybody.npz"""
	import base
	p = base.anybody()
	V, F, h, _, off, _, turn, _ = figure( p )
	W, *_ = standing( p, V, F, turn, off )
	saved( 'anybody', dict( V=W, F=F, rest=V[ :, 3:6 ], head=h ) )

def make( name ):
	p = looks.of( name )
	V, F, h, eyes, off, raw, turn, at = figure( p )
	W, nod, off = standing( p, V, F, turn, off )
	crooked = straight( W, V, h, nod, off )
	assert crooked < .6, f'a crooked face: its middle line leaves the middle by {crooked:.1f} mm'
	P, g = V[ :, 3:6 ], V[ :, 8 ]
	lid, inside = np.clip( V[ :, 6 ], 0, 1 ) * h, np.clip( V[ :, 7 ], 0, 1 ) * h
	posed = lambda v: nod( place( v, off ), 1. )
	out = dict( V=W, F=F, rest=P, head=h, reach=g, off=off, nodR=nod.R(), nodK=nod.k )

	marks = skin.marks( p, P, place( P, at ), vnormals( V[ :, :3 ], F ), h, g, EDGE[ p[ 'line' ] ] )
	out.update( marks )
	upper = ss( 3.3, 3.75, P[ :, 1 ] )
	rim = p[ 'traits' ].get( 'margin', ( 0, 0, 0, 0, 1. ) )[ 4 ]
	# where no beard grows: the lids' rims, the inside of the mouth
	out[ 'wet' ] = np.maximum(
		ss( .10, .55, lid ) * ( upper * rim + ( 1 - upper ) * .25 ),
		ss( .3, .9, inside )
	)
	# the crotch ( the lowest middle point of the unmoved trunk ) and the ground
	v = V[ :, :3 ]
	c = np.nonzero( ( abs( v[ :, 0 ] ) < .003 ) & ( v[ :, 2 ] > .5 ) & ( v[ :, 2 ] < 1. ) )[ 0 ]
	out[ 'marks' ] = np.array( [ W[ c[ v[ c, 2 ].argmin() ], 2 ], W[ :, 2 ].min() ] )

	middles = np.array( [ c for c, _ in eyes ] )
	out.update( eyeC=posed( middles ), eyeR=np.array( [ r * .01 for _, r in eyes ] ) )
	out[ 'limb' ] = p[ 'irisr' ] / eyes[ 0 ][ 1 ]
	corners = [
		traits.corner( c, r, sg, p[ 'traits' ][ 'lid' ], p[ 'traits' ].get( 'corner', traits.CORNER ) )
		for ( c, r ), sg in zip( eyes, ( 1, -1 ) )
	]
	( v0, f0 ), ( v1, f1 ) = corners
	out.update(
		fleshV=posed( np.concatenate( [ v0, v1 ] ) ), fleshF=np.concatenate( [ f0, f1[ :, ::-1 ] + len( v0 ) ] )
	)
	L, r, n, which = lashes( raw, eyes, p[ 'lash' ], **p[ 'lashes' ] )
	L, stay, _ = pressed( posed( L ), which, W, F, out[ 'eyeC' ], nod.R() @ np.array( [ 0, 0, 1. ] ) )
	out.update( lashP=L[ stay ].reshape( -1, 3 ), lashR=r.reshape( -1, 9 )[ stay ].ravel() * .01, lashN=n[ stay ] )

	ok = ( h > .5 ) & ( inside < .05 ) & ( lid < .05 )
	open_skin = F[ ok[ np.where( F >= 0, F, F[ :, :1 ] ) ].all( 1 ) ]
	hairs = lambda H, r, key: out.update( { key + 'P': H.reshape( -1, 3 ), key + 'R': r.ravel() } )
	hairs( *brows.strands( W, open_skin, P, p[ 'brow' ], np.random.default_rng( 11 ), .01 ), 'brow' )
	if p[ 'stubble' ]:
		hairs( *brows.stubble( W, open_skin, P, np.random.default_rng( 12 ), 4200, ( .05, .14 ), .01 ), 'stub' )
	if p[ 'ink' ] or p[ 'fur' ]:
		w = np.load( DATA + 'whole.npz' )
		chart = np.concatenate(
			[ np.zeros( ( int( w[ 'nh' ] ), 4 ), np.float32 ), np.load( DATA + 'ink-chart.npz' )[ 'at' ][ w[ 'body' ] ] ]
		)
	if p[ 'fur' ]:
		hairs(
			*fur.grow(
				W, F, vnormals( W, F ), chart, g, h, float( p[ 'fur' ] ), np.random.default_rng( 31 + p[ 'seed' ] )
			), 'fur'
		)
	if p[ 'ink' ]:
		ink.draw( p[ 'ink' ], f'{DATA}{name}-ink.png' )
	if p[ 'age' ] > 30:
		ages.save( f'{DATA}{name}-folds.png', ages.folds( p[ 'age' ], p[ 'seed' ] ) )
	saved( name, out )
