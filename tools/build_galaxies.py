#!/usr/bin/env python3
"""Write scale/galaxies.js: galaxies at their measured places, for the frames wider than about
100 million light-years, so that superclusters, walls and voids show as the galaxies in them.

Two redshift surveys, read with the standard library only:

  2MRS   The 2MASS Redshift Survey (Huchra et al. 2012, ApJS 199, 26), table 3 from the CDS
         (its files, or the same table through VizieR or a mirror of it when those cannot be
         had): 43,533 galaxies brighter than Ks = 11.75 over the whole sky outside the Milky
         Way's plane (|b| > 5 degrees, 8 toward the bulge). Every galaxy between the near limit
         (NEAR, where a redshift says little about distance) and TWOMRS_REACH is kept.
  SDSS   The Sloan Digital Sky Survey's main galaxy sample (Strauss et al. 2002), from Data
         Release 17's SkyServer: spectra classed as galaxies with a clean redshift between
         SDSS_Z[0] and SDSS_Z[1], one in SDSS_KEEP of them (chosen by plate and fibre number,
         which has nothing to do with the galaxy). It covers about a third of the sky.

A galaxy's place is its direction and a distance worked out from its redshift: the redshift is
moved to the frame of the cosmic microwave background (Planck 2018 dipole: 369.82 km/s toward
l = 264.021, b = 48.253), and the distance is the comoving one in a flat universe with
H0 = 73 km/s/Mpc and matter density 0.315. H0 = 73 is the rate measured from nearby galaxies
(Riess et al. 2022) and the one that puts the clusters where far.js has them from their
catalogued distances; with Planck's 67.4 every galaxy would sit 8 percent farther. Because the
distance comes from redshift, the galaxies' own speeds inside a cluster stretch it along the
line of sight.

Positions are whole numbers of `unit` light-years along the galactic axes far.js uses (x toward
the galactic centre, y toward longitude 90, z toward the north galactic pole), three 16-bit
numbers a galaxy, little-endian, in base64.

Each galaxy also has two bytes of `look`, in the same order: how much light it gives, as
log10(L / L*) from -2 to +1.2 in 80ths above -2 (from its total Ks magnitude in 2MRS, M*K = -24.2,
or its Petrosian r magnitude in the Sloan survey, M*r = -21.3, at its luminosity distance; no
k-correction), and its colour from blue (0) to red (255): from its morphological type in 2MRS
(ellipticals red, late spirals and irregulars blue) or its g - r colour in the Sloan survey (0.3
to 1.0). A galaxy without the number gets L* and the middle colour. Brandon, 2026-11-29: the
surveys' galaxies, each "a single dot", looked bad beside the new Milky Way; with this far.js
draws each at its own brightness and colour.

The preview switch ?full=positions on the page (scale/far.js) draws from scale/galaxies32.js instead:
the same galaxies in the same order, each place as three little-endian 32-bit floats in light-years
(`pack32`), so the 16-bit steps (25,900 ly in 2MRS, 67,000 ly in Sloan) do not show as a grid at the
densities the graphics card draws. That file is fetched only under the switch.

Run by .github/workflows/galaxies.yml, which commits the result; run it by hand with
`python3 tools/build_galaxies.py`.
"""
import base64, gzip, io, json, math, re, struct, sys, time, urllib.parse, urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "scale/galaxies.js"
OUT32 = OUT.with_name("galaxies32.js")
AGENT = {"User-Agent": "scale-of-the-universe galaxies script (github.com/bomberJV/scale-of-the-universe)"}
C = 299792.458            # km/s
H0, OMEGA_M = 73.0, 0.315
LY_PER_MPC = 3.26156e6
DIPOLE = (369.82, 264.021, 48.253)      # km/s, galactic longitude and latitude (Planck 2018)
NEAR = 500.0              # km/s in the CMB frame: nearer than this a redshift says little about distance
TWOMRS_REACH = 8.5e8      # light-years
SDSS_Z = (0.045, 0.17)
SDSS_KEEP = 9             # one in this many
CDS = ["https://cdsarc.cds.unistra.fr/ftp/J/ApJS/199/26/", "http://cdsarc.cds.unistra.fr/ftp/J/ApJS/199/26/", "http://cdsarc.u-strasbg.fr/ftp/J/ApJS/199/26/",
       "https://cdsarc.cfa.harvard.edu/ftp/J/ApJS/199/26/"]
# The same table through VizieR and its mirrors, as tab-separated text, if the files cannot be had.
VIZIER = [h + "/viz-bin/asu-tsv?-source=J/ApJS/199/26/table3&-out.all&-out.max=unlimited" for h in
          ("https://vizier.cds.unistra.fr", "https://vizier.cfa.harvard.edu", "http://vizier.cds.unistra.fr", "https://vizier.iucaa.in", "https://vizier.nao.ac.jp")]
SKYSERVER = ["https://skyserver.sdss.org/dr17/SkyServerWS/SearchTools/SqlSearch", "https://skyserver.sdss.org/dr18/SkyServerWS/SearchTools/SqlSearch",
             "https://skyserver.sdss.org/dr16/SkyServerWS/SearchTools/SqlSearch"]
# J2000 right ascension and declination to a galactic direction (the matrix far.js uses).
T = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.4448296300, .7469822445], [-.8676661490, -.1980763734, .4559837762]]
RAD = math.pi / 180


def say(*a):
    print(*a, flush=True)


def fetch(urls, tries=3, timeout=300):
    last = None
    for url in urls:
        for n in range(tries):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=timeout) as r:
                    data = r.read()
                say(f"  fetched {len(data):,} bytes from {url[:110]}")
                return data
            except Exception as e:      # noqa: BLE001 - any failure moves on to the next try or mirror
                last = e
                say(f"  failed ({e!r}) {url[:110]}")
                time.sleep(5 * (n + 1))
    raise IOError(f"could not fetch {urls[0][:120]}: {last!r}")


def comoving_ly(z, steps=24):
    """Comoving distance in light-years (Simpson's rule)."""
    if z <= 0:
        return 0.0
    f = lambda x: 1 / math.sqrt(OMEGA_M * (1 + x) ** 3 + 1 - OMEGA_M)
    h = z / steps
    s = f(0) + f(z) + sum((4 if i % 2 else 2) * f(i * h) for i in range(1, steps))
    return C / H0 * s * h / 3 * LY_PER_MPC


def galactic(ra, dec):
    v = (math.cos(dec * RAD) * math.cos(ra * RAD), math.cos(dec * RAD) * math.sin(ra * RAD), math.sin(dec * RAD))
    return tuple(sum(row[i] * v[i] for i in range(3)) for row in T)


D0 = (math.cos(DIPOLE[2] * RAD) * math.cos(DIPOLE[1] * RAD), math.cos(DIPOLE[2] * RAD) * math.sin(DIPOLE[1] * RAD), math.sin(DIPOLE[2] * RAD))


M_STAR = {"K": -24.2, "r": -21.3}


def brightness(mag, band, cz_cmb):
    """A byte for log10(L / L*), from an apparent magnitude at the galaxy's luminosity distance."""
    if mag is None or not 0 < mag < 30:
        return 160
    z = cz_cmb / C
    dl_pc = (1 + z) * comoving_ly(z) / 3.26156
    x = 0.4 * (M_STAR[band] - (mag - 5 * math.log10(dl_pc) + 5))
    return max(0, min(255, round((x + 2) * 80)))


def colour_of_type(t):
    """A byte from blue (0) to red (255) for a morphological type, numeric (T) or written (SBbc)."""
    if t is None:
        return 128
    t = t.strip()
    lead = re.match(r"^[-+]?\d+(\.\d+)?", t)   # 2MRS writes a T-type with letters after it, such as 5B or -2X
    try:
        n = float(lead.group(0) if lead else t)
        # 2MRS (ZCAT codes): 10 irregular, 11-19 compact, peculiar or unsure, 20 a spiral of no stated
        # stage, 98 no type (17,611 of the 42,054 here, the fainter galaxies and those near the plane).
        if n > 10:
            return 110 if n == 20 else 128
        return 250 if n <= -3 else 215 if n <= 0 else 170 if n <= 2 else 120 if n <= 4 else 75 if n <= 6 else 40
    except ValueError:
        pass
    u = re.sub(r"^S(A|AB|B)(?=[0a-dm])", "S", t.replace(" ", ""))
    for prefix, c in (("cD", 250), ("E", 250), ("S0", 215), ("L", 215), ("Sab", 150), ("Sa", 170), ("Sbc", 100), ("Sb", 120), ("Scd", 60), ("Sc", 75), ("Sd", 40), ("Sm", 40), ("I", 40)):
        if u.startswith(prefix):
            return c
    return 128


def colour_of_gr(gr, z):
    """A byte from blue to red for an SDSS g - r colour as observed at redshift z. Redshift makes
    every galaxy look redder (the 4000 A break moves into g), so the colour is placed between the
    blue cloud and the red sequence as they appear at that redshift, roughly 0.45 + z and
    0.78 + 1.7 z for the main galaxy sample: the blue cloud comes out like an Sc (75), the red
    sequence like an elliptical (250)."""
    if gr is None or not -1 < gr < 3:
        return 128
    blue, red = 0.45 + z, 0.78 + 1.7 * z
    return max(0, min(255, round(75 + (gr - blue) / (red - blue) * 175)))


def cmb(direction, cz):
    return cz + DIPOLE[0] * sum(a * b for a, b in zip(direction, D0))


def place(direction, cz):
    """A unit galactic direction and a heliocentric cz [km/s] to a position [ly], or None if too near."""
    v = cz + DIPOLE[0] * sum(a * b for a, b in zip(direction, D0))
    if v < NEAR:
        return None
    d = comoving_ly(v / C)
    return tuple(c * d for c in direction)


def columns(readme, table):
    """Byte ranges by label from a CDS ReadMe's byte-by-byte description of `table`."""
    lines = readme.splitlines()
    start = next((i for i, l in enumerate(lines) if l.startswith("Byte-by-byte Description of file") and table in l), None)
    if start is None:
        raise IOError(f"no byte-by-byte description of {table} in the ReadMe")
    out, rules = {}, 0
    for l in lines[start + 1:]:
        if l.startswith("-----"):
            rules += 1
            if rules == 3:
                break
            continue
        if rules < 2:
            continue
        m = re.match(r"\s*(\d+)\s*-\s*(\d+)\s+(\S+)\s+(\S+)\s+(\S+)", l) or re.match(r"\s*()(\d+)\s+(\S+)\s+(\S+)\s+(\S+)", l)
        if m:
            a, b = int(m.group(1) or m.group(2)), int(m.group(2))
            out[m.group(5)] = (a - 1, b)
    return out


K_NAMES = ("Ktmag", "Kcmag", "Kmag", "Ksmag", "K_tc", "k_tc", "Kt", "Kc")
TYPE_NAMES = ("TYPE", "Type", "type", "MType", "Mtype", "TType", "Morph", "Tcode")


def number(text):
    try:
        return float(text)
    except (TypeError, ValueError):
        return None


def twomrs_rows():
    """Each galaxy as (unit galactic direction, heliocentric cz), from the CDS files or from VizieR."""
    try:
        yield from twomrs_files()
        return
    except IOError as e:
        say(f"  the CDS files could not be read ({e}); trying VizieR")
    text = fetch(VIZIER, tries=2, timeout=600).decode("utf-8", "replace")
    lines = [l for l in text.splitlines() if l and not l.startswith("#")]
    head = [c.strip() for c in lines[0].split("\t")]
    say("  columns:", " ".join(head))
    col = lambda *names: next((head.index(n) for n in names if n in head), None)
    lon, lat, ra, dec, vel = col("GLON"), col("GLAT"), col("RAJ2000", "_RAJ2000", "RAdeg"), col("DEJ2000", "_DEJ2000", "DEdeg"), col("cz", "HRV", "Vhel")
    kmag, kind = col(*K_NAMES), col(*TYPE_NAMES)
    say(f"  brightness from {head[kmag] if kmag is not None else 'nothing'}, type from {head[kind] if kind is not None else 'nothing'}")
    if vel is None or ((lon is None or lat is None) and (ra is None or dec is None)):
        raise SystemExit("::error::2MRS: could not find the position and velocity columns in VizieR's answer")
    for line in lines[3:]:
        f = line.split("\t")
        try:
            cz = float(f[vel])
            k = number(f[kmag]) if kmag is not None else None
            t = f[kind] if kind is not None else None
            if lon is not None and lat is not None:
                l, b = float(f[lon]) * RAD, float(f[lat]) * RAD
                yield (math.cos(b) * math.cos(l), math.cos(b) * math.sin(l), math.sin(b)), cz, k, t
            else:
                yield galactic(float(f[ra]), float(f[dec])), cz, k, t
        except (ValueError, IndexError):
            continue


def twomrs_files():
    readme = fetch([u + "ReadMe" for u in CDS], tries=2).decode("latin-1")
    cols = columns(readme, "table3.dat")
    say("  columns:", " ".join(f"{k}[{a + 1}-{b}]" for k, (a, b) in cols.items()))
    pick = lambda *names: next((cols[n] for n in names if n in cols), None)
    lon, lat, ra, dec = pick("GLON", "GLONdeg"), pick("GLAT", "GLATdeg"), pick("RAdeg", "RAJ2000"), pick("DEdeg", "DEJ2000")
    vel = pick("cz", "HRV", "Vhel", "RV") or next((v for k, v in cols.items() if "cz" in k.lower() and not k.lower().startswith(("e_", "r_", "n_"))), None)
    if not vel or not ((lon and lat) or (ra and dec)):
        raise IOError("could not find the position and velocity columns in the ReadMe")
    kmag = pick(*K_NAMES) or next((v for k, v in cols.items() if re.match(r"^K\w*mag$", k)), None)
    kind = pick(*TYPE_NAMES)
    say(f"  brightness from {next((k for k, v in cols.items() if v == kmag), 'nothing')}, type from {next((k for k, v in cols.items() if v == kind), 'nothing')}")
    raw = fetch([u + "table3.dat.gz" for u in CDS], tries=2)
    text = gzip.decompress(raw).decode("latin-1") if raw[:2] == b"\x1f\x8b" else raw.decode("latin-1")
    for line in text.splitlines():
        try:
            cz = float(line[vel[0]:vel[1]])
            k = number(line[kmag[0]:kmag[1]]) if kmag else None
            t = line[kind[0]:kind[1]] if kind else None
            if lon and lat:
                l, b = float(line[lon[0]:lon[1]]) * RAD, float(line[lat[0]:lat[1]]) * RAD
                yield (math.cos(b) * math.cos(l), math.cos(b) * math.sin(l), math.sin(b)), cz, k, t
            else:
                yield galactic(float(line[ra[0]:ra[1]]), float(line[dec[0]:dec[1]])), cz, k, t
        except ValueError:
            continue


def twomrs():
    say("2MRS (CDS J/ApJS/199/26, table 3)")
    out, read, near, far, bright, typed, kinds = [], 0, 0, 0, 0, 0, {}
    for d, cz, k, t in twomrs_rows():
        if t is not None:
            kinds[t.strip()] = kinds.get(t.strip(), 0) + 1
        read += 1
        p = place(d, cz)
        if p is None:
            near += 1
        elif math.hypot(*p) > TWOMRS_REACH:
            far += 1
        else:
            bright += k is not None
            typed += colour_of_type(t) != 128
            out.append(p + (brightness(k, "K", cmb(d, cz)), colour_of_type(t)))
    say(f"  {bright:,} with a Ks magnitude, {typed:,} with a morphological type read")
    say("  commonest types:", ", ".join(f"{k or '(blank)'} {n:,} -> {colour_of_type(k)}" for k, n in sorted(kinds.items(), key=lambda kv: -kv[1])[:20]))
    say(f"  {read:,} galaxies with a redshift; {near:,} nearer than {NEAR:.0f} km/s left to the nearby list; {far:,} past {TWOMRS_REACH / 1e6:.0f} million ly dropped; {len(out):,} kept")
    if len(out) < 35000:
        raise SystemExit(f"::error::2MRS: only {len(out)} galaxies read; expected about 43,000")
    return out


def sdss():
    say("SDSS main galaxy sample (SkyServer)")
    where = f"class='GALAXY' AND zWarning=0 AND z BETWEEN {SDSS_Z[0]} AND {SDSS_Z[1]} AND ((plate + fiberID) % {SDSS_KEEP}) = 0"
    where = where.replace("class=", "s.class=").replace("zWarning", "s.zWarning").replace(" z BETWEEN", " s.z BETWEEN").replace("(plate + fiberID)", "(s.plate + s.fiberID)")
    look = "SELECT s.ra, s.dec, s.z, p.petroMag_r, p.modelMag_g - p.modelMag_r AS gr FROM SpecObj s LEFT JOIN PhotoObj p ON p.objID = s.bestObjID"
    queries = [f"{look} WHERE {where} AND s.survey='sdss' AND (s.legacy_target1 & 64) > 0",
               f"{look} WHERE {where} AND s.survey='sdss'"]
    rows = None
    for q in queries:
        say("  query:", q)
        for base in SKYSERVER:
            try:
                with urllib.request.urlopen(urllib.request.Request(base + "?" + urllib.parse.urlencode({"cmd": q, "format": "csv"}), headers=AGENT), timeout=600) as r:
                    text = r.read().decode("utf-8", "replace")
            except Exception as e:      # noqa: BLE001
                say(f"  failed ({e!r}) {base}")
                continue
            lines = [l for l in text.splitlines() if l and not l.startswith("#")]
            say(f"  {base}: {len(lines):,} lines; first: {lines[:2]}")
            if len(lines) > 1000 and lines[0].replace(" ", "").lower().startswith("ra,dec,z"):
                rows = lines[1:]
                break
        if rows:
            break
    if not rows:
        raise SystemExit("::error::SDSS: no usable answer from SkyServer")
    out, measured = [], 0
    for l in rows:
        f = l.split(",")
        try:
            ra, dec, z = (float(x) for x in f[:3])
        except ValueError:
            continue
        r, gr = number(f[3]) if len(f) > 3 else None, number(f[4]) if len(f) > 4 else None
        d = galactic(ra, dec)
        p = place(d, z * C)
        if p:
            measured += r is not None and gr is not None
            out.append(p + (brightness(r, "r", cmb(d, z * C)), colour_of_gr(gr, z)))
    say(f"  {measured:,} with an r magnitude and a g - r colour")
    say(f"  {len(out):,} galaxies kept (one in {SDSS_KEEP})")
    if not 20000 < len(out) < 140000:
        raise SystemExit(f"::error::SDSS: {len(out)} galaxies; expected some tens of thousands")
    return out


def pack(points):
    points = sorted(points)     # the same file whatever order the rows came in
    reach = max(max(abs(c) for c in p[:3]) for p in points)
    unit = math.ceil(reach / 32767 / 100) * 100
    data = b"".join(struct.pack("<3h", *(round(c / unit) for c in p[:3])) for p in points)
    look = bytes(v for p in points for v in p[3:5])
    return unit, base64.b64encode(data).decode("ascii"), base64.b64encode(look).decode("ascii")


def pack32(points):
    """The same galaxies in the same order as pack(), each place as three little-endian 32-bit floats
    [light-years], in base64. A float keeps 24 bits of the number: 256 ly at 2.2 billion."""
    points = sorted(points)
    return base64.b64encode(b"".join(struct.pack("<3f", *p[:3]) for p in points)).decode("ascii")


def check(name, points, ra, dec, d_ly, radius_ly, least):
    """Count the galaxies within radius_ly of a known cluster, as a check on directions and distances."""
    centre = tuple(c * d_ly for c in galactic(ra, dec))
    n = sum(1 for p in points if math.dist(p[:3], centre) < radius_ly)
    say(f"  check: {n} galaxies within {radius_ly / 1e6:.0f} million ly of {name} ({d_ly / 1e6:.0f} million ly)")
    if n < least:
        raise SystemExit(f"::error::{name}: only {n} galaxies where at least {least} were expected; positions or distances are off")


def main():
    a = twomrs()
    # The clusters far.js places from catalogued positions and distances must have their galaxies.
    check("the Coma Cluster", a, 194.953, 27.981, 320e6, 40e6, 150)
    check("the Perseus Cluster", a, 49.652, 41.515, 240e6, 40e6, 100)
    check("the Hydra Cluster", a, 159.214, -27.526, 190e6, 35e6, 60)
    check("the Norma Cluster", a, 243.887, -60.908, 220e6, 40e6, 25)
    b = sdss()
    # The Sloan Great Wall: along the celestial equator about a billion light-years away.
    check("the middle of the Sloan Great Wall", b, 195, 0, 1.03e9, 120e6, 80)
    surveys, fine = [], []
    for key, name, source, points in [
        ("2mrs", "2MASS Redshift Survey", "Huchra et al. 2012, ApJS 199, 26 (CDS J/ApJS/199/26, table 3)", a),
        ("sdss", "Sloan Digital Sky Survey, main galaxy sample", f"SDSS Data Release 17, SkyServer; one in {SDSS_KEEP} of the galaxies with redshift {SDSS_Z[0]} to {SDSS_Z[1]}", b),
    ]:
        unit, data, look = pack(points)
        reach = max(math.hypot(*p[:3]) for p in points)
        say(f"  {key}: {len(points):,} galaxies, unit {unit:,} ly, farthest {reach / 1e6:.0f} million ly, {len(data):,} characters")
        surveys.append({"key": key, "name": name, "source": source, "count": len(points), "unit": unit, "reach": round(reach), "data": data, "look": look})
        fine.append({"key": key, "count": len(points), "float32": True, "data": pack32(points)})
    head = ("// Generated by tools/build_galaxies.py. Do not edit by hand. Galaxies at their measured places:\n"
            "// direction on the sky, and a distance from redshift (CMB frame, H0 = 73 km/s/Mpc). Each survey's\n"
            "// `data` is base64 of three little-endian 16-bit numbers a galaxy: whole numbers of `unit`\n"
            "// light-years along the galactic x (toward the centre), y (longitude 90) and z (north pole).\n"
            "// `look` is two bytes a galaxy in the same order: log10(L/L*) as (x + 2) * 80, and colour from\n"
            "// blue (0) to red (255); see tools/build_galaxies.py.\n")
    OUT.write_text(head + "export const GALAXIES = " + json.dumps({"h0": H0, "near": NEAR, "surveys": surveys}, separators=(",", ":")) + ";\n", encoding="utf-8")
    say(f"wrote {OUT} ({OUT.stat().st_size:,} bytes)")
    OUT32.write_text("// Generated by tools/build_galaxies.py. Do not edit by hand. The places of scale/galaxies.js's galaxies, in the\n"
                     "// same order, as three little-endian 32-bit floats a galaxy in light-years (galactic x, y, z), base64.\n"
                     "// Fetched only by the page's ?full=positions preview.\n"
                     "export const GALAXIES32 = " + json.dumps({"surveys": fine}, separators=(",", ":")) + ";\n", encoding="utf-8")
    say(f"wrote {OUT32} ({OUT32.stat().st_size:,} bytes)")


if __name__ == "__main__":
    sys.exit(main())
