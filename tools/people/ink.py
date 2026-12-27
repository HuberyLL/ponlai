"""Tattoos in bands round the limbs and as a cap over the shoulder: water in lines, scales, squared
spirals, rolling clouds, teeth, strings of dots. Old China's writers tell of such drawings on the people
of its southern shores, who wished the creatures of the water to take them for their own. Clean edges,
blue-grey as old soot under the skin.

chart(): once for everybody, where each point lies round a limb and along it ( DATAink-chart.npz ). draw(
pieces, path ): one person's sheet. A piece on the card: on ( arm, fore, calf, thigh, cap ), side ( 1 or
-1 ), at ( where it begins along the part, cm ), rows ( [ motif, height ] one after the other ).
"""

from PIL import Image, ImageDraw
from surface import *

# the sheet: its parts one below the other, each W by HI for either side
PART = dict( arm=0, leg=1, cap=2 )
W, HI = 2048, 2048
# what its parts reach over, cm: along the arm from the finger tips, up the leg from the ground, out from
# the shoulder's middle
SPAN = dict( arm=( 22., 62. ), leg=( 6., 86. ), cap=( 0., 14. ) )
# about how far it is round, cm: so many times a motif goes round
ROUND = dict( arm=29., leg=38., cap=44. )

def chart():
	import stance
	b = np.load( DATA + 'body-male.npz' )
	V, F = b[ 'v2' ].astype( float ), b[ 'L2' ]
	g = stance.reach( 'male' )
	# cos, sin of the way round, cm along, which part: 1 … 6, 0 none
	out = np.zeros( ( len( V ), 4 ), np.float32 )

	def axis( q, s, k, at, w ):
		c = np.array( [ q[ k & ( abs( s - a ) < w ) ].mean( 0 ) for a in at ] )
		c = np.stack(
			[
				np.convolve( np.pad( c[ :, i ], 3, 'edge' ), ( .05, .12, .2, .26, .2, .12, .05 ), 'valid' )
				for i in range( 3 )
			],
			1
		)
		return c, nz( np.gradient( c, axis=0 ) )

	for j, sg in enumerate( ( 1, -1 ) ):
		side = V[ :, 0 ] * sg > .02
		for part, s, k, at, w, first in (
			(
				'arm', g, side & ( g > .20 ) & ( g < .605 ), np.linspace( .21, .585, 40 ), .009,
				np.array( [ sg, 0, .35 ] )
			),
			(
				'leg', V[ :, 2 ],
				( V[ :, 0 ] * sg > .0 ) & ( g > .70 ) & ( V[ :, 2 ] > .05 ) & ( V[ :, 2 ] < .86 ),
				np.linspace( .06, .84, 60 ), .008, np.array( [ sg, 0, 0. ] )
			)
		):
			c, a = axis( V, s, k, at, w )
			i = np.nonzero( k )[ 0 ]
			f = lambda x: np.stack( [ np.interp( s[ i ], at, x[ :, d ] ) for d in range( 3 ) ], 1 )
			c_, a_ = f( c ), nz( f( a ) )
			e1 = nz( first - a_ * ( a_ @ first )[ :, None ] )
			e2 = np.cross( a_, e1 ) * sg
			r = V[ i ] - c_
			x, y = ( r * e1 ).sum( 1 ), ( r * e2 ).sum( 1 )
			n = np.hypot( x, y ).clip( 1e-6 )
			out[ i ] = np.stack(
				[ x / n, y / n, s[ i ] * 100, np.full( len( i ), 1 + 2 * PART[ part ] + j ) ], 1
			)
		# the cap: round the shoulder's outermost point, measured along the skin
		k = side & ( g > .47 ) & ( V[ :, 2 ] > 1.08 ) & ( V[ :, 2 ] < 1.50 )
		i = np.nonzero( k )[ 0 ]
		top = V[ i ][
			(
				( V[ i ] - np.array( [ .19 * sg, 0, 1.33 ] ) ) @ np.array( [ .80 * sg, -.10, .59 ] )
			).argmax()
		]
		N = vnormals( V, F )
		n0 = nz( N[ i ][ np.linalg.norm( V[ i ] - top, axis=1 ) < .035 ].mean( 0 ) )
		d = V[ i ] - top
		e1 = nz( np.array( [ -sg * .55, 0, -.85 ] ) - n0 * ( np.array( [ -sg * .55, 0, -.85 ] ) @ n0 ) )
		e2 = np.cross( n0, e1 ) * sg
		x, y = d @ e1, d @ e2
		r = np.linalg.norm( d, axis=1 )
		r = r * ( 1 + .55 * ( r / .20 ) ** 2 )
		n = np.hypot( x, y ).clip( 1e-6 )
		ok = ( r < .125 ) & ( g[ i ] > .545 ) & ( ( N[ i ] @ n0 ) > -.15 )
		out[ i[ ok ] ] = np.stack( [ x / n, y / n, r * 100, np.full( len( i ), 5 + j ) ], 1 )[ ok ]
		print(
			'side', sg, 'shoulder at, cm', ( top * 100 ).round( 1 ), 'points',
			[ int( ( out[ :, 3 ] == p ).sum() ) for p in ( 1 + j, 3 + j, 5 + j ) ]
		)
	np.savez( DATA + 'ink-chart.npz', at=out )

def motif( name, w, h, seed=0 ):
	"""One repeat of a pattern, drawn w × h pixels large, dark on nothing: it meets itself on both sides"""
	im = Image.new( 'L', ( round( 420 * WIDE[ name ] ), 420 ), 0 )
	d = ImageDraw.Draw( im )
	X, Y = im.size
	t = np.linspace( 0, 1, 91 )

	def line( p, wd, closed=False ):
		p = [ tuple( v ) for v in p ]
		[
			d.line(
				[ ( x + o, y ) for x, y in p ] + ( [ ( p[ 0 ][ 0 ] + o, p[ 0 ][ 1 ] ) ] if closed else [] ),
				fill=255, width=max( 1, int( wd ) ), joint='curve'
			)
			for o in ( -X, 0, X )
		]

	if name == 'line':
		d.rectangle( ( 0, 0, X, Y ), fill=255 )
	elif name == 'dots':
		r = .30 * min( X, Y )
		d.ellipse( ( X / 2 - r, Y / 2 - r, X / 2 + r, Y / 2 + r ), fill=255 )
	elif name == 'teeth':
		d.polygon( [ ( .04 * X, Y ), ( .5 * X, .04 * Y ), ( .96 * X, Y ) ], fill=255 )
	elif name == 'teeth2':
		d.polygon( [ ( .04 * X, 0 ), ( .5 * X, .96 * Y ), ( .96 * X, 0 ) ], fill=255 )
	elif name == 'water':
		# five lines that swell and thin
		for k in range( 4 ):
			y = Y * ( .16 + .225 * k ) + .10 * Y * np.sin( 2 * np.pi * t + .5 * k )
			[
				line(
					np.stack( [ t[ i:i + 4 ] * X, y[ i:i + 4 ] ], 1 ),
					Y * ( .040 + .055 * ( .5 + .5 * np.sin( 2 * np.pi * t[ i ] + .5 * k + 1.2 ) ) )
				)
				for i in range( 0, 90, 3 )
			]
	elif name == 'spiral':
		# the thunder pattern: a squared spiral and its twin
		u = Y * .125
		p = [ ( .5, 6.6 ), ( .5, .9 ), ( 6.9, .9 ), ( 6.9, 5.4 ), ( 2.5, 5.4 ), ( 2.5, 2.9 ), ( 4.9, 2.9 ) ]
		s = X / ( 7.9 * u )
		line( [ ( ( x + .2 ) * u * s, ( y + .25 ) * u ) for x, y in p ], u * .80 )
	elif name == 'cloud':
		# a running curl
		a = np.linspace( 0, 2 * np.pi * 1.35, 160 )
		r = .40 * Y * ( 1 - a / a[ -1 ] ) ** .85 + .035 * Y
		c = np.stack( [ .60 * X - r * np.sin( a - .35 ), .50 * Y + r * np.cos( a - .35 ) ], 1 )[ ::1 ]
		c[ :, 0 ] = 1.20 * X - c[ :, 0 ]
		go = nz( c[ 0 ] - c[ 2 ] )
		s = np.linspace( 0, 1, 80 )[ :, None ]
		p1, p0 = c[ 0 ], np.array( [ c[ 0 ][ 0 ] - .98 * X, .60 * Y ] )
		m1, m0 = p1 + go * .42 * X, p0 + np.array( [ .16 * X, .34 * Y ] )
		lead = ( 1 - s ) ** 3 * p0 + 3 * s * ( 1 - s ) ** 2 * m0 + 3 * s ** 2 * ( 1 - s ) * m1 + s ** 3 * p1
		path = np.concatenate( [ lead[ :-1 ], c ] )
		n = len( path )
		[
			line( path[ i:i + 5 ], Y * ( .035 + .105 * np.sin( np.pi * ( i / n ) ** .85 ) ** .8 ) )
			for i in range( 0, n - 4, 3 )
		]
	elif name in ( 'scale', 'scaleb' ):
		# hanging scales of old bronzes, two to a repeat, one row behind the other: an outline, and a line
		# inside it
		o = .5 if name == 'scaleb' else 0.
		for x0 in ( -1, 0, 1 ):
			for k, wd in ( ( 1., .10 ), ( .62, .07 ) ):
				a = np.linspace( 0, np.pi, 60 )
				hw = .5 * X * .94 * k
				c = np.stack(
					[
						( x0 + .5 + o ) * X + hw * np.cos( a ),
						Y * ( .12 + ( .80 * k + .02 ) * np.sin( a ) ** .8 )
					],
					1
				)
				c = np.concatenate(
					[
						[ [ c[ 0, 0 ], 0 ] ] if k == 1. else [ [ c[ 0, 0 ], .06 * Y ] ], c,
						[ [ c[ -1, 0 ], 0 ] ] if k == 1. else [ [ c[ -1, 0 ], .06 * Y ] ]
					]
				)
				line( c, Y * wd )
	elif name == 'lozenge':
		[
			line(
				[
					( .5 * X - .5 * X * k, .5 * Y ), ( .5 * X, .5 * Y - .5 * Y * k * .92 ),
					( .5 * X + .5 * X * k, .5 * Y ), ( .5 * X, .5 * Y + .5 * Y * k * .92 )
				],
				Y * .085, True
			)
			for k in ( .96, .46 )
		]
	return np.asarray( im.resize( ( w, h ), Image.LANCZOS ).point( lambda v: v ) )

# a repeat's breadth over its height
WIDE = dict(
	dots=1., teeth=.85, teeth2=.85, water=2.6, spiral=1.12, cloud=1.55, scale=.92, scaleb=.92, lozenge=1.25,
	line=1.
)

def draw( pieces, path ):
	"""The sheet: columns for the two sides, rows for arm, leg, cap; across: once round; down: along"""
	A = np.zeros( ( 3 * HI, 2 * W ), np.uint8 )
	for p in pieces:
		part = dict( arm='arm', fore='arm', calf='leg', thigh='leg', cap='cap' )[ p[ 'on' ] ]
		lo, hi = SPAN[ part ]
		px = HI / ( hi - lo )
		y = p[ 'at' ]
		col = 0 if p[ 'side' ] > 0 else 1
		round_ = p.get( 'round', ROUND[ part ] )
		for name, h in p[ 'rows' ]:
			if name != 'gap':
				n = max(
					3,
					round(
						( round_ if part != 'cap' else 2 * np.pi * ( y + .5 * h ) ) / ( WIDE[ name ] * h )
					)
				) if name != 'line' else 1
				m = motif( name, round( W / n ), max( 2, round( h * px ) ) )
				full = np.asarray(
					Image.fromarray( np.tile( m, ( 1, n ) ) ).resize( ( W, m.shape[ 0 ] ), Image.LANCZOS )
				)
				r0 = PART[ part ] * HI + round( ( y - lo ) * px )
				r1 = min( r0 + len( full ), ( PART[ part ] + 1 ) * HI )
				A[ r0:r1, col * W:( col + 1 ) * W ] = np.maximum(
					A[ r0:r1, col * W:( col + 1 ) * W ], full[ :r1 - r0 ]
				)
			y += h
	Image.fromarray( A ).save( path )
