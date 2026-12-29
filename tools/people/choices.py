"""Packs what creator.py has made: the plain person of a sex with what each choice changes ( <sex>.bin ), and
one file for each thing that is put on. packages/render/people/Shaping.ts adds them up.

Everything lies as it does on the plain one. A difference is told at the points it moves: of a face and
of the age also what shades the skin there. Hair on the skin ( lashes, brows, beards ) is told from the point
of the skin it grows by, clothes from some points of the skin about them, and long hair from a grid of
places round the head, each of which goes along with the skin nearest to it.
"""

from pathlib import Path
from surface import *
import faces
from dyes import DYE
import ink
from pack import box16, read, turned, write
from paths import ROOT

# what one step of a difference is ( m ), of a hair's way from its root and of a place about the body
UNIT, FINE = 1e-5, 2e-6
FLESH = 6
# what everybody shares, as make.py packs it
SHARED = str( Path( DATA ).parent / 'files/shared.bin' )
# the grid the long hair hangs in: where it begins, how far apart its places are ( m ), how many there are
GRID = dict( lo=( -.27, .84, -.27 ), cell=.03, cells=( 19, 37, 17 ) )
# the most cells the cloud of any hair may have ( cloud.py ), of either sex: they are drawn at one place
ROOM = [ 32, 40, 32 ]
# how many points of the skin a place of the grid and one of a cloth go by
BY = 12

def place( box, a ):
	return np.array( box[ 'lo' ] ) + a[ ..., :3 ] / 65535. * np.array( box[ 'size' ] )

def by_skin( Q, V, k=BY ):
	"""For each place Q the points of V it goes by, and by how much each ( bytes that come to 255 )"""
	at, much = np.empty( ( len( Q ), k ), np.int64 ), np.empty( ( len( Q ), k ) )
	for a in range( 0, len( Q ), 1500 ):
		d = ( ( Q[ a:a + 1500, None ] - V[ None ] ) ** 2 ).sum( 2 )
		i = np.argpartition( d, k, 1 )[ :, :k + 1 ]
		e = np.sqrt( np.take_along_axis( d, i, 1 ) )
		o = e.argsort( 1 )
		i, e = np.take_along_axis( i, o, 1 ), np.take_along_axis( e, o, 1 )
		# ( nothing at the last, so that it comes and goes without a step )
		w = ( 1 - e[ :, :k ] / e[ :, k: ] ).clip( 0 ) ** 2 / ( e[ :, :k ] + .004 )
		at[ a:a + 1500 ], much[ a:a + 1500 ] = i[ :, :k ], w / w.sum( 1, keepdims=True ).clip( 1e-9 )
	b = np.floor( much * 255 ).astype( np.int64 )
	b[ :, 0 ] += 255 - b.sum( 1 )
	return at.astype( np.uint16 ), b.astype( np.uint8 )

def parts_of( index, n ):
	"""Which of its separate things each point belongs to, numbered as they come"""
	F, l = index.reshape( -1, 3 ).astype( np.int64 ), np.arange( n )
	while True:
		m = l[ F ].min( 1 )
		k = l.copy()
		for j in range( 3 ):
			np.minimum.at( k, F[ :, j ], m )
		k = k[ k ]
		if ( k == l ).all():
			return np.unique( l, return_inverse=True )[ 1 ]
		l = k

class Made:
	"""What has been made of one choice"""

	def __init__( s, sex, name, points ):
		from pathlib import Path
		s.who = f'{sex}-{name}'
		file = Path( DATA, 'made', s.who + '.bin' )
		z = np.load( f'{DATA}{s.who}.npz' )
		ground = float( z[ 'marks' ][ 1 ] )
		s.bare = turned( z[ 'V' ][ points ], ground )
		s.eyes, s.balls = turned( z[ 'eyeC' ], ground ), z[ 'eyeR' ].astype( float )
		s.arm = z[ 'reach' ][ points ]
		s.n, s.a = read( file ) if file.exists() else ( None, None )

	def skin( s ):
		return place( s.n[ 'box' ], s.a[ 'position' ] )

def by_parts( P ):
	"""How much each part of a face counts at places on the mean face ( faces.mixed ), in bytes that come to
	255. Round an eye only the eyes' part does, or the lids of one face would lie on the balls of another
	"""
	q = np.stack( [ abs( P[ :, 0 ] ), P[ :, 1 ], P[ :, 2 ] ], 1 )
	w = np.stack( [
		np.full( len( P ), .10 ) if at is None
		else np.exp( -( ( ( q - at[ 0 ] ) / at[ 1 ] ) ** 2 ).sum( 1 ) ) for at in faces.PARTS.values()
	], 1 )
	w /= w.sum( 1, keepdims=True )
	near = 1 - ss( 1.7, 2.7, np.linalg.norm( q - faces.PARTS[ 'eyes' ][ 0 ], axis=1 ) )
	w = w * ( 1 - near[ :, None ] ) + near[ :, None ] * np.eye( len( faces.PARTS ) )[ list( faces.PARTS ).index( 'eyes' ) ]
	b = np.floor( w * 255 ).astype( np.int64 )
	b[ np.arange( len( b ) ), w.argmax( 1 ) ] += 255 - b.sum( 1 )
	return b.astype( np.uint8 )

def steps( d, unit=UNIT ):
	q = np.round( d / unit )
	assert abs( q ).max() < 32767, f'a difference of { abs( d ).max():.3f} m'
	return q.astype( np.int16 )

def short( m, base, kinds, unit ):
	"""The hairs of these kinds, each told from the skin it grows by"""
	k = np.nonzero( np.isin( m.a[ 'piece' ][ :, 0 ], kinds ) )[ 0 ]
	P = place( m.n[ 'hair' ][ 'box' ], m.a[ 'strand' ] ).reshape( -1, 8, 3 )[ k ]
	at = np.empty( len( k ), np.int64 )
	about = np.nonzero( ( ( m.bare > P[ :, 0 ].min( 0 ) - .02 ) & ( m.bare < P[ :, 0 ].max( 0 ) + .02 ) ).all( 1 ) )[ 0 ]
	for a in range( 0, len( k ), 1000 ):
		at[ a:a + 1000 ] = about[ ( ( P[ a:a + 1000, :1 ] - m.bare[ about ][ None ] ) ** 2 ).sum( 2 ).argmin( 1 ) ]
	other = np.cumsum( m.a[ 'piece' ][ :, 0 ] != 0 ) - 1
	piece = m.a[ 'piece' ][ k ].copy()
	# ( a radius is told by the broadest of its own file )
	piece[ :, 1 ] = np.round( piece[ :, 1 ] * m.n[ 'hair' ][ 'radius' ] / base.n[ 'hair' ][ 'radius' ] ).clip( 1, 255 )
	return dict(
		root=at.astype( np.uint16 ), way=steps( P - m.bare[ at ][ :, None ], unit ).reshape( -1, 24 ),
		piece=piece, depth=m.a[ 'depth' ][ k ], stand=m.a[ 'stand' ][ other[ k ] ]
	)

def shades( m, base ):
	"""What a beard is to the light, beside the plain one's hair: its own cloud ( cloud.py; how much of a ray's
	way it takes, and how far the skin is ), from where the light comes to it and how much that changes about
	it; and the skin it grows on, how dark of its roots and how open. Grids run as in the finished files
	"""
	h, b = m.n[ 'hair' ], base.n[ 'hair' ]
	size = np.array( h[ 'cells' ] )
	at = np.stack( np.meshgrid( *[ np.arange( k ) for k in size[ ::-1 ] ], indexing='ij' ), -1 )[ ..., ::-1 ] + .5
	c = ( np.array( h[ 'lo' ] ) + at * h[ 'cell' ] - b[ 'lo' ] ) / b[ 'cell' ] - .5
	most = np.array( b[ 'cells' ] ) - 1
	def of_plain( G, beyond=None ):
		q = c.clip( 0, most - 1e-3 )
		j, out = np.floor( q ).astype( int ), 0.
		for o in np.ndindex( 2, 2, 2 ):
			w = np.where( o, q - j, 1 - q + j ).prod( -1 )
			out = out + w[ ..., None ] * G[ tuple( np.moveaxis( j + o, -1, 0 )[ ::-1 ] ) ]
		return out if beyond is None else np.where( ( ( c > -1 ) & ( c < most + 1 ) ).all( -1 )[ ..., None ], out, beyond )
	dense = lambda q, n: ( q.a[ 'cloud' ][ ..., :1 ] / 255. ) ** 2 * n[ 'thick' ]
	# only about its own hairs: elsewhere the two differ by how their cells lie
	k = np.isin( m.a[ 'piece' ][ :, 0 ], ( 3, 4 ) )
	P = place( h[ 'box' ], m.a[ 'strand' ] ).reshape( -1, 8, 3 )[ k ].reshape( -1, 3 )
	near = np.zeros( size[ ::-1 ], bool )
	near[ tuple( np.floor( ( P - h[ 'lo' ] ) / h[ 'cell' ] ).astype( int ).clip( 0, size - 1 ).T[ ::-1 ] ) ] = True
	def wider( g ):
		for a in range( 3 ):
			g = g | np.roll( g, 1, a ) | np.roll( g, -1, a )
		return g
	near = wider( near )
	D = ( dense( m, h ) - of_plain( dense( base, b ), 0. ) ).clip( 0 )[ ..., 0 ] * near
	thick = max( float( np.percentile( D[ D > 0 ], 99.5 ) ), 1. )
	more = np.round( m.a[ 'around' ] - of_plain( base.a[ 'around' ].astype( float ) ) ) * wider( wider( near ) )[ ..., None ]
	mark, open_ = ( m.a[ q ][ :, i ].astype( int ) - base.a[ q ][ :, i ] for q, i in ( ( 'mark', 2 ), ( 'open', 1 ) ) )
	on = np.nonzero( ( abs( mark ) > 1 ) | ( abs( open_ ) > 1 ) )[ 0 ]
	return dict( lo=h[ 'lo' ], cell=h[ 'cell' ], cells=h[ 'cells' ], thick=round( thick, 2 ) ), dict(
		cloud=np.stack( [ np.round( np.sqrt( ( D / thick ).clip( 0, 1 ) ) * 255 ), m.a[ 'cloud' ][ ..., 1 ] ], -1 ).astype( np.uint8 ),
		around=m.a[ 'around' ], aroundMore=more.astype( np.int16 ),
		under=on.astype( np.uint16 ), underMark=mark[ on ].astype( np.int16 ), underOpen=open_[ on ].astype( np.int16 )
	)

def on_arms( those, arm ):
	"""Which of the things ( their points ) an arm wears: the rings about it and what is tied to those. What only
	hangs beside a hand, a skirt or the end of a sash, goes with the body
	"""
	def about( Q ):
		d = arm - ( Q.min( 0 ) + Q.max( 0 ) ) / 2
		r = np.linalg.norm( d, axis=1 )
		k = r < .07
		# ( a thread between the fingers has an arm about it too, but goes round nothing )
		return k.sum() > 20 and np.ptp( Q, axis=0 ).max() > .055 and np.linalg.norm( ( d[ k ] / r[ k, None ] ).mean( 0 ) ) < .45
	on = [ bool( about( Q ) ) for Q in those ]
	rings = [ Q[ ::2 ] for Q, o in zip( those, on ) if o ]
	touches = lambda Q: any( ( ( ( Q[ :, None ] - R[ None ] ) ** 2 ).sum( 2 ) < .003 ** 2 ).any() for R in rings )
	return [ o or len( Q ) < 3000 and np.ptp( Q, axis=0 ).max() < .06 and touches( Q ) for Q, o in zip( those, on ) ]

def things( m, keep, skin, arm ):
	"""Those of the worn things that `keep` names, with what each goes by"""
	a, box = m.a, m.n[ 'worn' ][ 'box' ]
	n = len( a[ 'wornStyle' ] )
	part = parts_of( a[ 'wornIndex' ], n )
	P = place( box, a[ 'wornPosition' ] )
	stay = np.isin( part, [ i for i in range( part.max() + 1 ) if keep( a, P, part == i ) ] )
	new = np.cumsum( stay ) - 1
	F = a[ 'wornIndex' ].reshape( -1, 3 )
	F = new[ F[ stay[ F ].all( 1 ) ] ]
	at, much = np.zeros( ( n, BY ), np.uint16 ), np.zeros( ( n, BY ), np.uint8 )
	of = { i: np.nonzero( part == i )[ 0 ] for i in np.unique( part[ stay ] ) }
	arms = on_arms( [ P[ q ] for q in of.values() ], skin[ arm ] )
	for q, on in zip( of.values(), arms ):
		among = np.nonzero( arm == on )[ 0 ]
		among = among[ np.random.default_rng( 3 ).permutation( len( among ) )[ :9000 ] ] if not on else among
		j, w = by_skin( P[ q ], skin[ among ] )
		at[ q ], much[ q ] = among[ j ], w
	return dict(
		**{ k: a[ k ][ stay ] for k in ( 'wornPosition', 'wornNormal', 'wornPlace', 'wornStyle', 'wornOpen', 'wornHorizon' ) },
		wornIndex=F.reshape( -1 ).astype( np.uint16 if stay.sum() < 65536 else np.uint32 ), wornAt=at[ stay ], wornBy=much[ stay ]
	), dict( box=box, dyes=m.n[ 'worn' ][ 'dyes' ] )

def make( sex, names, out ):
	points = np.load( DATA + 'gamemesh.npz' )[ 'points' ]
	base = Made( sex, 'plain', points )
	group = lambda g: [ n for n in names if n.startswith( g + '-' ) ]
	skin, arm = base.bare, ( base.arm < .60 )
	flesh = lambda a, P, k: a[ 'wornStyle' ][ np.argmax( k ), 0 ] == FLESH
	position, box = box16( base.bare )
	numbers, arrays = dict( base.n, box=box, unit=UNIT, fine=FINE, grid=GRID, parts=list( faces.PARTS ), dyes=DYE ), {
		'position': position, **{ k: base.a[ k ] for k in ( 'normal', 'horizon', 'open', 'mark', 'mole', 'scar', 'eyeHorizon', 'eyeFan', 'eyeOpen' ) }
	}
	G = np.stack( np.meshgrid( *[ np.arange( n ) for n in GRID[ 'cells' ] ], indexing='ij' ), -1 ).transpose( 2, 1, 0, 3 )
	G = G.reshape( -1, 3 ) * GRID[ 'cell' ] + GRID[ 'lo' ]
	some = np.nonzero( ~arm )[ 0 ]
	some = some[ np.random.default_rng( 4 ).permutation( len( some ) )[ :6000 ] ]
	j, w = by_skin( G, skin[ some ], 24 )
	arrays.update( gridAt=some[ j ].astype( np.uint16 ), gridBy=w )

	# the faces, the folds: where any of them moves the skin
	faces_ = [ Made( sex, n, points ) for n in group( 'face' ) + group( 'fold' ) ]
	most = np.max( [ np.linalg.norm( m.bare - base.bare, axis=1 ) for m in faces_ ], 0 )
	H = np.nonzero( most > 2e-5 )[ 0 ]
	say( 'a face moves', len( H ), 'of', len( most ), 'points' )
	eye = lambda m: dict(
		centre=( m.eyes - base.eyes ).round( 6 ).tolist(), radius=( m.balls - base.balls ).round( 6 ).tolist(),
		**( {
			'lidtop': m.n[ 'eye' ][ 'lidtop' ] - base.n[ 'eye' ][ 'lidtop' ],
			'corner': ( np.array( m.n[ 'eye' ][ 'corner' ] ) - base.n[ 'eye' ][ 'corner' ] ).round( 6 ).tolist(),
			**{ k: ( np.array( m.n[ k ] ) - base.n[ k ] ).round( 6 ).tolist() for k in ( 'ahead', 'up' ) }
		} if m.n else {} )
	)
	arrays[ 'headPoints' ] = H.astype( np.uint16 )
	arrays[ 'headParts' ] = by_parts( read( SHARED )[ 1 ][ 'place' ][ H ] )
	numbers[ 'faces' ] = [ dict( name=m.who.split( '-', 2 )[ 2 ], eye=eye( m ) ) for m in faces_ ]
	arrays[ 'faceMoves' ] = np.stack( [ steps( ( m.bare - base.bare )[ H ] ) for m in faces_ ] )
	for k, of in dict( faceHorizon=lambda a: a[ 'horizon' ], faceOpen=lambda a: a[ 'open' ][ :, :1 ], faceShade=lambda a: a[ 'mark' ][ :, 1:2 ] ).items():
		arrays[ k ] = np.stack( [ of( m.a )[ H ] for m in faces_ ] )
	for k in ( 'eyeHorizon', 'eyeFan' ):
		arrays[ 'face' + k[ 0 ].upper() + k[ 1: ] ] = np.stack( [ m.a[ k ].reshape( len( m.a[ 'eyeOpen' ] ), -1 ) for m in faces_ ] )
	arrays[ 'faceEyeOpen' ] = np.stack( [ m.a[ 'eyeOpen' ].reshape( -1, 1 ) for m in faces_ ] )
	# each face's own brows and lashes, the plain one's first
	for name, kind in dict( brow=1, lash=2 ).items():
		S = [ short( m, base, ( kind, ), FINE ) for m in [ base, *faces_ ] ]
		numbers[ name + 'Begins' ] = np.cumsum( [ 0 ] + [ len( s[ 'root' ] ) for s in S ] ).tolist()
		arrays.update( { name + k[ 0 ].upper() + k[ 1: ]: np.concatenate( [ s[ k ] for s in S ] ) for k in S[ 0 ] } )
	fl, _ = things( base, flesh, skin, arm )
	arrays.update( { 'flesh' + k[ 4: ]: v for k, v in fl.items() } )
	numbers[ 'worn' ] = dict( box=base.n[ 'worn' ][ 'box' ], dyes=base.n[ 'worn' ][ 'dyes' ] )

	# the years
	old = [ Made( sex, n, points ) for n in group( 'age' ) ]
	numbers[ 'ages' ] = [ dict( age=m.n[ 'age' ], eye=eye( m ) ) for m in old ]
	arrays[ 'ageMoves' ] = np.stack( [ steps( m.bare - base.bare ) for m in old ] )
	arrays[ 'ageHorizon' ] = np.stack( [ m.a[ 'horizon' ] for m in old ] )
	arrays[ 'ageOpen' ] = np.stack( [ m.a[ 'open' ][ :, :1 ] for m in old ] )
	arrays[ 'ageFolds' ] = np.stack( [ m.a[ 'folds' ] for m in old ] )

	# the sliders, by the points they move
	numbers[ 'slides' ], at, moves, n = [], [], [], 0
	for name in group( 'slide' ):
		m = Made( sex, name, points )
		d = m.bare - base.bare
		k = np.nonzero( np.linalg.norm( d, axis=1 ) > 2e-5 )[ 0 ]
		numbers[ 'slides' ].append( dict( name=name[ 6:-1 ], end=1 if name[ -1 ] == '+' else -1, begin=n, count=len( k ), eye=eye( m ) ) )
		at.append( k )
		moves.append( steps( d[ k ] ) )
		n += len( k )
	arrays.update( slideAt=np.concatenate( at ).astype( np.uint16 ), slideMoves=np.concatenate( moves ) )
	styles = [ Made( sex, n, points ) for n in group( 'hair' ) ]
	numbers[ 'room' ] = ROOM
	for m in styles:
		assert ( np.array( m.n[ 'hair' ][ 'cells' ] ) <= ROOM ).all(), f'the hair of { m.who } is larger than ROOM'
	packed, whole = write( f'{out}/{sex}.bin', numbers, arrays )
	say( sex, round( packed / 1e6, 1 ), 'MB, unpacked', round( whole / 1e6 ) )

	# what is put on
	mine = parts_of( base.a[ 'wornIndex' ], len( base.a[ 'wornStyle' ] ) )
	P0 = place( base.n[ 'worn' ][ 'box' ], base.a[ 'wornPosition' ] )
	known = [ ( ( mine == i ).sum(), P0[ mine == i ].mean( 0 ) ) for i in range( mine.max() + 1 ) ]
	total = 0
	def put( name, n, a ):
		nonlocal total
		total += write( f'{out}/{sex}-{name}.bin', n, a )[ 0 ]
	for name, m in zip( group( 'hair' ), styles ):
		k = m.a[ 'piece' ][ :, 0 ] == 0
		h = dict( m.n[ 'hair' ], first=0, pieces=int( k.sum() ) )
		# ( what the plain one wears too is not the hair's )
		of_hair = lambda a, P, q: a[ 'wornStyle' ][ np.argmax( q ), 0 ] != FLESH and not any(
			n == q.sum() and np.linalg.norm( P[ q ].mean( 0 ) - c ) < .015 for n, c in known
		)
		w, worn = things( m, of_hair, skin, arm )
		put( name, dict( hair=h, worn=worn, part=m.n[ 'part' ], parting=m.n[ 'parting' ] ), dict(
			strand=m.a[ 'strand' ].reshape( -1, 8, 4 )[ k ].reshape( -1, 4 ), piece=m.a[ 'piece' ][ k ], depth=m.a[ 'depth' ][ k ],
			cloud=m.a[ 'cloud' ], around=m.a[ 'around' ], mark=m.a[ 'mark' ], open=m.a[ 'open' ], **w
		) )
		say( name, len( w[ 'wornStyle' ] ), 'points of ties' )
	for name in group( 'beard' ):
		m = Made( sex, name, points )
		n, a = shades( m, base )
		put( name, n, short( m, base, ( 3, 4 ), UNIT ) | a )
	for name in [ 'plain' ] + group( 'wear' ):
		m = Made( sex, name, points )
		w, worn = things( m, lambda a, P, q: not flesh( a, P, q ), skin, arm )
		first = json_first( sex )
		put( name if name != 'plain' else f'wear-{first}', dict( worn=worn ), dict(
			moves=steps( m.skin() - base.bare ), horizon=m.a[ 'horizon' ], open=m.a[ 'open' ], **w
		) )
	say( sex, round( total / 1e6, 1 ), 'MB of what is put on;', round( packed / 1e6, 1 ), 'MB of what shapes them' )

def json_first( sex ):
	import json
	return next( iter( json.loads( ( ROOT / 'game/content/people/create.json' ).read_text() )[ sex ][ 'wear' ] ) )

def drawn( out ):
	"""The tattoos, a sheet each: ink.bin"""
	import json
	from PIL import Image
	I = json.loads( ( ROOT / 'game/content/people/create.json' ).read_text() )[ 'ink' ]
	S = []
	for name, pieces in I.items():
		ink.draw( pieces, f'{DATA}drawn-{name}.png' )
		S.append( np.asarray( Image.open( f'{DATA}drawn-{name}.png' ).convert( 'L' ).resize( ( 1024, 1536 ), Image.BOX ) ) )
	packed, _ = write( f'{out}/ink.bin', dict( names=list( I ) ), dict( ink=np.stack( S ) ) )
	say( 'tattoos', round( packed / 1e6, 2 ), 'MB' )
