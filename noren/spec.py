"""Layout shared by art.py, noren.py and finish.py. Lengths are layout units (CSS px)."""
WORDS = ["季菓", "極み", "最中", "焼和菓子", "棹状菓子", "和ゼリー", "慶弔菓子", "その他"]
_phone = dict(W=384, H=208, frame=(390, 226), left=3, top=5, seam=17, slit=82, hem=6.5, side=3.2,
              crest=78, crest_y=22, text=(87, 199), size={4: 29.5, 3: 33, 2: 36}, S=0.0036, px=1170,
              ppu=8, pole=5.2, stick=30, tile=228)
SPECS = {
    "noren-wide": dict(W=1160, H=380, frame=(1200, 424), left=20, top=8, seam=27, slit=156, hem=11, side=5,
                       crest=150, crest_y=38, text=(166, 363), size={4: 52, 3: 57, 2: 65}, S=0.0025, px=2400,
                       ppu=4, pole=8.2, stick=17, tile=341, words=WORDS, seed=3),
    "noren-phone-1": dict(_phone, words=WORDS[:4], seed=11),
    "noren-phone-2": dict(_phone, words=WORDS[4:], seed=23, crest=0),
}
