"""Gera src/map_data.js a partir dos limites harmonizados geoBoundaries CGAZ (ADM1).

Fonte: geoBoundaries CGAZ ADM1 (CC BY 4.0) — https://www.geoboundaries.org
  https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/CGAZ/geoBoundariesCGAZ_ADM1.geojson

Uso: python3 tools/build_map.py caminho/para/geoBoundariesCGAZ_ADM1.geojson
(o arquivo bruto tem ~360 MB e não fica no repositório).

Conferência feita antes de usar (ver README): o polígono de Balkh do CGAZ
coincide com o do gbOpen AFG ADM1 (IoU 0,93) e com o Natural Earth 10m (IoU 0,85),
e contém Mazar-i-Sharif (36,71 N; 67,11 L).

Projeção: equiretangular com fator cos(35°), 100 unidades por grau de latitude.
X = (lon - 66) * cos(35°) * 100 ;  Y = (35 - lat) * 100
"""
import json
import math
import sys

from shapely.geometry import box, shape, mapping
from shapely.ops import unary_union

SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else "src/map_data.js"

LON0, LAT0 = 66.0, 35.0
KX = math.cos(math.radians(35.0)) * 100.0
K = 100.0
BBOX = box(44.0, 18.0, 92.0, 52.0)

NEIGHBORS = {
    "IRN": "Irã",
    "TKM": "Turcomenistão",
    "UZB": "Uzbequistão",
    "TJK": "Tajiquistão",
    "CHN": "China",
    "PAK": "Paquistão",
}


def proj(lon, lat):
    return ((lon - LON0) * KX, (LAT0 - lat) * K)


def ring_to_d(coords):
    pts = [proj(x, y) for x, y in coords]
    out = []
    last = None
    for i, (x, y) in enumerate(pts):
        p = (round(x, 1), round(y, 1))
        if p == last:
            continue
        out.append(("M" if i == 0 else "L") + f"{p[0]:g} {p[1]:g}")
        last = p
    return "".join(out) + "Z"


def geom_to_d(g):
    if g.is_empty:
        return ""
    polys = [g] if g.geom_type == "Polygon" else list(getattr(g, "geoms", []))
    parts = []
    for p in polys:
        if p.geom_type != "Polygon" or p.area < 1e-5:
            continue
        parts.append(ring_to_d(p.exterior.coords))
        for r in p.interiors:
            parts.append(ring_to_d(r.coords))
    return "".join(parts)


def main():
    data = json.load(open(SRC))
    by_group = {}
    afg = {}
    for f in data["features"]:
        props = f["properties"]
        grp = props.get("shapeGroup")
        g = shape(f["geometry"])
        if not g.is_valid:
            g = g.buffer(0)
        if not g.intersects(BBOX):
            continue
        g = g.intersection(BBOX)
        if grp == "AFG":
            afg[props["shapeName"]] = g
        else:
            by_group.setdefault(grp, []).append(g)

    countries = {}
    for grp, gs in by_group.items():
        countries[grp] = unary_union(gs)

    land_all = unary_union(list(countries.values()) + list(afg.values()))
    afg_union = unary_union(list(afg.values()))

    out = {
        "projection": {"lon0": LON0, "lat0": LAT0, "kx": KX, "k": K},
        "land": geom_to_d(land_all.simplify(0.03, preserve_topology=True)),
        "countries": {},
        "afg": geom_to_d(afg_union.simplify(0.004, preserve_topology=True)),
        "provinces": {},
        "centroids": {},
    }
    for grp, g in countries.items():
        tol = 0.004 if grp in NEIGHBORS else 0.03
        out["countries"][grp] = geom_to_d(g.simplify(tol, preserve_topology=True))
    for name, g in afg.items():
        out["provinces"][name] = geom_to_d(g.simplify(0.004, preserve_topology=True))
        c = g.representative_point() if name != "Balkh" else g.centroid
        out["centroids"][name] = [round(v, 1) for v in proj(c.x, c.y)]

    b = afg["Balkh"]
    minx, miny, maxx, maxy = b.bounds
    x0, y0 = proj(minx, maxy)
    x1, y1 = proj(maxx, miny)
    out["balkhBBox"] = [round(x0, 1), round(y0, 1), round(x1, 1), round(y1, 1)]
    ax0, ay0 = proj(afg_union.bounds[0], afg_union.bounds[3])
    ax1, ay1 = proj(afg_union.bounds[2], afg_union.bounds[1])
    out["afgBBox"] = [round(ax0, 1), round(ay0, 1), round(ax1, 1), round(ay1, 1)]
    out["cities"] = {
        "Mazar-i-Sharif": [round(v, 1) for v in proj(67.110, 36.709)],
        "Cabul": [round(v, 1) for v in proj(69.207, 34.555)],
    }
    out["neighborLabels"] = {
        k: {"name": v, "xy": [round(t, 1) for t in proj(*{
            "IRN": (58.6, 32.2),
            "TKM": (60.0, 38.9),
            "UZB": (64.2, 40.9),
            "TJK": (70.6, 38.75),
            "CHN": (78.0, 38.3),
            "PAK": (68.6, 28.0),
        }[k])]}
        for k, v in NEIGHBORS.items()
    }
    with open(OUT, "w") as fh:
        fh.write("// Gerado por tools/build_map.py — limites: geoBoundaries CGAZ ADM1 (CC BY 4.0)\n")
        fh.write("window.MAP_DATA = ")
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    print("ok", OUT, "balkh", out["balkhBBox"], "afg", out["afgBBox"], "centroid", out["centroids"]["Balkh"])


if __name__ == "__main__":
    main()
