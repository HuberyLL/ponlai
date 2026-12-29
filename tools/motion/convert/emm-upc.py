"""Somebody in a suit of sensors who makes his way round, under and between things (Ponton et al. 2025, "Environment-aware Motion Matching", CC BY 4.0, doi.org/10.5281/zenodo.17220516) as takes that
take.mjs reads as it does those of `100style`, whose joints these have.

Usage: python3 tools/motion/convert/emm-upc.py <DataEMM> <out>

The files are in metres, and everything else here in centimetres: the places are written a hundred times as large, nothing more.
"""
import glob, os, re, sys


def main( folder, out ):

    os.makedirs( out, exist_ok = True )
    for f in sorted( glob.glob( os.path.join( folder, '**', '*.bvh' ), recursive = True ) ):
        if f.endswith( '_tpose.bvh' ): continue
        head, rows = open( f ).read().split( 'MOTION', 1 ); lines = rows.strip().split( '\n' )
        head = re.sub( r'OFFSET (\S+) (\S+) (\S+)', lambda m: 'OFFSET ' + ' '.join( f'{float( v ) * 100:.4f}' for v in m.groups() ), head )
        def larger( row ): v = row.split(); return ' '.join( [ f'{float( a ) * 100:.4f}' for a in v[ :3 ] ] + v[ 3: ] )
        with open( os.path.join( out, os.path.basename( f ) ), 'w' ) as g: g.write( head + 'MOTION\n' + '\n'.join( lines[ :2 ] + [ larger( r ) for r in lines[ 2: ] if r.strip() ] ) + '\n' )


main( *sys.argv[ 1: ] )
