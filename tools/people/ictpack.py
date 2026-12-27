# /// script
# requires-python = ">=3.12"
# dependencies = [ "numpy==2.2.4" ]
# ///
"""Packs the scanned mean head and its ways to differ ( ICT-FaceKit ) into the one file people are made from.

When to use: once, before the first `tools/people/make.py library`. Download ICT-FaceKit
( https://github.com/USC-ICT/ICT-FaceKit, MIT ) and name its folder FaceXModel.

Usage:
    uv run tools/people/ictpack.py <FaceXModel folder> [--data <dir>]

Options:
    --data <dir>   where ict.npz goes ( default artifacts/people/library )

What it writes: ict.npz: V the mean head's points ( cm ), F its faces, T and uv its texture places, M and
names the material of each face, I the hundred ways to differ, E and ex the expressions. No GPU.

Exit codes: 0 packed; 2 not such a folder.
"""

import sys
from pathlib import Path

sys.path.insert( 0, str( Path( __file__ ).resolve().parent.parent / 'kit' ) )
from help import answer_help
answer_help( __file__ )

import numpy as np

def points( file ):
	b = file.read_bytes()
	i = b.find( b'\nv ' ) + 1
	j = min( x for x in ( b.find( k, i ) for k in ( b'\nvt ', b'\nvn ', b'\nf ' ) ) if x > 0 )
	return np.array( b[ i:j ].replace( b'v ', b' ' ).split(), np.float32 ).reshape( -1, 3 )

def faces( file ):
	"""Corners, their texture places, each face's material, the texture places themselves"""
	F, T, M, uv, material = [], [], [], [], ''
	for line in file.read_text().splitlines():
		w = line.split()
		if line.startswith( 'vt ' ):
			uv.append( [ float( x ) for x in w[ 1:3 ] ] )
		elif line.startswith( 'usemtl' ):
			material = w[ 1 ]
		elif line.startswith( 'f ' ):
			p = [ x.split( '/' ) for x in w[ 1: ] ]
			F.append( [ int( x[ 0 ] ) - 1 for x in p ] )
			T.append( [ int( x[ 1 ] ) - 1 for x in p ] )
			M.append( material )
	return F, T, M, uv

def main( args ):
	data = None
	if '--data' in args:
		i = args.index( '--data' )
		data = args[ i + 1 ] if i + 1 < len( args ) else None
		del args[ i:i + 2 ]
	import paths
	mean = Path( args[ 0 ], 'generic_neutral_mesh.obj' ) if args else None
	if not mean or not mean.exists():
		print( 'no generic_neutral_mesh.obj there: name the folder FaceXModel ( see --help )', file=sys.stderr )
		sys.exit( 2 )
	V = points( mean )
	F, T, M, uv = faces( mean )
	names = sorted( set( M ), key=M.index )
	files = sorted( mean.parent.glob( '*.obj' ) )
	ways = [ f for f in files if f.name.startswith( 'identity' ) ]
	moods = [ f for f in files if 'identity' not in f.name and 'generic' not in f.name ]
	four = lambda rows: np.array( [ r + [ -1 ] * ( 4 - len( r ) ) for r in rows ], np.int32 )
	out = Path( data or paths.DATA )
	out.mkdir( parents=True, exist_ok=True )
	np.savez(
		out / 'ict.npz', V=V, F=four( F ), T=four( T ), uv=np.array( uv, np.float32 ),
		M=np.array( [ names.index( m ) for m in M ], np.int16 ), names=names,
		I=np.stack( [ points( f ) for f in ways ] ) - V, E=np.stack( [ points( f ) for f in moods ] ) - V,
		ex=[ f.stem for f in moods ]
	)
	print( f'{len( V )} points, {len( ways )} ways to differ, {len( moods )} expressions: {out / "ict.npz"}' )

if __name__ == '__main__':
	main( sys.argv[ 1: ] )
