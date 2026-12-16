#!/usr/bin/env python3
"""Génère les icônes PNG de l'Atelier des Bribes (bibliothèque standard
uniquement, pour tourner dans GitHub Actions sans installation)."""
import os
import struct
import sys
import zlib

PLUM = (74, 43, 69)
DEEP = (55, 32, 58)
GOLD = (201, 138, 45)
CREAM = (250, 245, 236)
CREAM2 = (243, 226, 194)
GREY = (122, 106, 120)


def in_polygon(x, y, poly):
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y):
            xin = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
            if x < xin:
                inside = not inside
    return inside


def dist_segment(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    if dx == dy == 0:
        return ((px - x1) ** 2 + (py - y1) ** 2) ** 0.5
    t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
    cx, cy = x1 + t * dx, y1 + t * dy
    return ((px - cx) ** 2 + (py - cy) ** 2) ** 0.5


def render(size):
    s = float(size)
    left_page = [(0.16*s, 0.30*s), (0.5*s, 0.22*s), (0.5*s, 0.74*s), (0.16*s, 0.80*s)]
    right_page = [(0.84*s, 0.30*s), (0.5*s, 0.22*s), (0.5*s, 0.74*s), (0.84*s, 0.80*s)]
    cx, cy, r = 0.72*s, 0.20*s, 0.055*s
    sparkle = [(cx, cy-r), (cx+r*0.28, cy-r*0.28), (cx+r, cy), (cx+r*0.28, cy+r*0.28),
               (cx, cy+r), (cx-r*0.28, cy+r*0.28), (cx-r, cy), (cx-r*0.28, cy-r*0.28)]
    lines = []
    for i in range(3):
        y = s * (0.40 + i * 0.11)
        lines.append((0.24*s, y, 0.43*s, y - 0.03*s))
        lines.append((0.57*s, y - 0.03*s, 0.76*s, y))
    rows = []
    for y in range(size):
        t = y / size
        bg = tuple(int(PLUM[i] + (DEEP[i] - PLUM[i]) * t) for i in range(3))
        row = bytearray()
        for x in range(size):
            color = bg
            if in_polygon(x, y, left_page):
                color = CREAM
            elif in_polygon(x, y, right_page):
                color = CREAM2
            if abs(x - s / 2) <= max(1.0, s / 180) and 0.22*s <= y <= 0.74*s:
                color = GOLD
            for (x1, y1, x2, y2) in lines:
                if dist_segment(x, y, x1, y1, x2, y2) <= max(1.0, s / 220):
                    color = GREY
                    break
            if in_polygon(x, y, sparkle):
                color = GOLD
            row += bytes(color)
        rows.append(b"\x00" + bytes(row))
    return b"".join(rows)


def write_png(path, size):
    raw = render(size)

    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(raw, 9))
           + chunk(b"IEND", b""))
    with open(path, "wb") as f:
        f.write(png)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "icons"
    os.makedirs(out, exist_ok=True)
    write_png(os.path.join(out, "icon-192.png"), 192)
    write_png(os.path.join(out, "icon-512.png"), 512)
    write_png(os.path.join(out, "apple-touch-icon.png"), 180)
    print("Icônes générées dans", out)
