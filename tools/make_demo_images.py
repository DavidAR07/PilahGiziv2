"""Buat kemasan DEMO sintetis untuk 8 produk fiktif PilahGizi, plus "foto" simulasi.

Ini BUKAN data penelitian. Gunanya:
  1) menguji pipeline scan dari ujung ke ujung tanpa produk asli;
  2) memberi gambar yang bisa ditampilkan di layar laptop lalu di-scan pakai ponsel.

Keluaran (folder OUT):
  fronts/<id>.png                         tampak depan bersih (untuk ditampilkan/dicetak)
  refs/<id>/kemasan-0_digital_*.png         gambar digital resmi (bersih + latar putih)
  refs/<id>/<unit>_<sesi>_<n>.jpg          foto referensi simulasi (3 "kemasan fisik" × 2 sesi)
  test/<id>/<n>.jpg                         foto uji simulasi (tidak dipakai mendaftar)
  unknown/<n>.jpg                           produk fiktif di luar katalog (uji penolakan)

Pakai: python make_demo_images.py OUT
"""
import math, os, random, sys, zlib
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageFont

BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
W, H = 400, 600

PRODUCTS = {
    "demo-teh-lemon":        dict(title="TEH LEMON", sub="Original", brand="Contoh Minuman", size="350 ml", bg=(247, 214, 64), fg=(40, 70, 30), motif="lemon", layout="band"),
    "demo-teh-hijau":        dict(title="TEH HIJAU", sub="Tanpa gula", brand="Contoh Teh", size="350 ml", bg=(46, 125, 70), fg=(240, 250, 230), motif="leaf", layout="band"),
    "demo-biskuit-gandum":   dict(title="BISKUIT", sub="Gandum", brand="Contoh Biskuit", size="120 g", bg=(150, 90, 40), fg=(255, 236, 200), motif="wheat", layout="top"),
    "demo-biskuit-oat":      dict(title="BISKUIT", sub="Oat", brand="Contoh Biskuit", size="120 g", bg=(214, 190, 150), fg=(90, 55, 25), motif="circles", layout="top"),
    "demo-keripik-kentang":  dict(title="KERIPIK", sub="Kentang", brand="Contoh Camilan", size="80 g", bg=(200, 30, 40), fg=(255, 230, 80), motif="chips", layout="diag"),
    "demo-keripik-panggang": dict(title="KERIPIK", sub="Panggang", brand="Contoh Camilan", size="80 g", bg=(30, 60, 140), fg=(255, 255, 255), motif="chips", layout="diag"),
    "demo-mi-instan":        dict(title="MI INSTAN", sub="Rasa Kari", brand="Contoh Makanan", size="85 g", bg=(240, 120, 20), fg=(255, 255, 255), motif="bowl", layout="center"),
    "demo-air-mineral":      dict(title="AIR", sub="Mineral", brand="Contoh Air", size="600 ml", bg=(225, 240, 252), fg=(20, 80, 150), motif="drops", layout="center"),
}
UNKNOWN_TITLES = ["SUSU COKLAT", "KOPI SUSU", "WAFER", "SEREAL", "JUS JERUK", "KACANG", "PERMEN", "ROTI", "YOGURT", "SOSIS"]


def font(path, size):
    return ImageFont.truetype(path, size)


def draw_motif(d, kind, fg, bg, box):
    x0, y0, x1, y1 = box
    cx, cy, r = (x0 + x1) / 2, (y0 + y1) / 2, min(x1 - x0, y1 - y0) / 2.6
    accent = tuple(min(255, int(c * 0.6 + 100)) for c in fg)
    if kind == "lemon":
        d.ellipse([cx - r * 1.2, cy - r, cx + r * 1.2, cy + r], fill=(255, 240, 90), outline=fg, width=6)
        for a in range(0, 360, 45):
            d.line([cx, cy, cx + r * math.cos(math.radians(a)), cy + r * 0.8 * math.sin(math.radians(a))], fill=fg, width=3)
    elif kind == "leaf":
        d.polygon([(cx, cy - r * 1.3), (cx + r, cy), (cx, cy + r * 1.3), (cx - r, cy)], fill=accent)
        d.line([cx, cy - r * 1.2, cx, cy + r * 1.2], fill=bg, width=5)
    elif kind == "wheat":
        for i in range(5):
            yy = cy - r + i * r / 2.2
            d.ellipse([cx - 16, yy, cx + 16, yy + 36], fill=accent)
            d.ellipse([cx - 40, yy + 14, cx - 8, yy + 50], fill=accent)
            d.ellipse([cx + 8, yy + 14, cx + 40, yy + 50], fill=accent)
        d.line([cx, cy - r, cx, cy + r * 1.4], fill=accent, width=6)
    elif kind == "circles":
        for i in range(3):
            for j in range(2):
                ex, ey = cx - r + i * r, cy - r / 2 + j * r
                d.ellipse([ex - r / 2.2, ey - r / 2.2, ex + r / 2.2, ey + r / 2.2], fill=(240, 220, 180), outline=fg, width=4)
                for k in range(4):
                    d.ellipse([ex - 6 + (k - 1.5) * 9, ey - 4, ex + 2 + (k - 1.5) * 9, ey + 4], fill=fg)
    elif kind == "chips":
        for i in range(4):
            a = i * 0.7
            pts = [(cx + r * math.cos(a + t) * (0.9 + 0.2 * (t % 1)), cy + r * 0.7 * math.sin(a + t)) for t in [0, 1.2, 2.4, 3.6, 4.8]]
            d.polygon([(p[0] + (i - 1.5) * 18, p[1] + (i - 1.5) * 12) for p in pts], fill=(250, 200, 70), outline=fg)
    elif kind == "bowl":
        d.chord([cx - r * 1.3, cy - r * 0.6, cx + r * 1.3, cy + r * 1.3], 0, 180, fill=fg)
        for i in range(6):
            d.arc([cx - r + i * 10, cy - r * 0.8, cx + r - i * 10, cy + r * 0.3], 200, 340, fill=(255, 230, 120), width=5)
    elif kind == "drops":
        for i, (dx, dy, s) in enumerate([(0, 0, 1), (-60, 50, 0.6), (60, 40, 0.7)]):
            rr = r * s
            d.polygon([(cx + dx, cy + dy - rr * 1.4), (cx + dx + rr, cy + dy + rr * 0.3), (cx + dx - rr, cy + dy + rr * 0.3)], fill=(80, 160, 230))
            d.ellipse([cx + dx - rr, cy + dy - rr * 0.4, cx + dx + rr, cy + dy + rr * 1.1], fill=(80, 160, 230))


def front(spec, seed=0, tint=0.0):
    rnd = random.Random(seed)
    bg = tuple(max(0, min(255, int(c + tint * rnd.uniform(-25, 25)))) for c in spec["bg"])
    fg = spec["fg"]
    im = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(im)
    L = spec["layout"]
    if L == "band":
        d.rectangle([0, 360, W, 470], fill=fg)
        d.text((W / 2, 415), spec["title"], font=font(BOLD, 52), fill=bg, anchor="mm")
        draw_motif(d, spec["motif"], fg, bg, (60, 90, 340, 340))
        d.text((W / 2, 505), spec["sub"], font=font(BOLD, 34), fill=fg, anchor="mm")
    elif L == "top":
        d.text((W / 2, 90), spec["title"], font=font(BOLD, 64), fill=fg, anchor="mm")
        d.text((W / 2, 150), spec["sub"].upper(), font=font(BOLD, 44), fill=fg, anchor="mm")
        d.rounded_rectangle([40, 200, 360, 500], radius=30, outline=fg, width=6)
        draw_motif(d, spec["motif"], fg, bg, (60, 220, 340, 480))
    elif L == "diag":
        d.polygon([(0, 0), (W, 0), (W, 220), (0, 340)], fill=fg)
        d.text((W / 2, 110), spec["title"], font=font(BOLD, 62), fill=bg, anchor="mm")
        d.text((W / 2, 185), spec["sub"].upper(), font=font(BOLD, 40), fill=bg, anchor="mm")
        draw_motif(d, spec["motif"], fg, bg, (60, 300, 340, 540))
    else:
        d.ellipse([40, 120, 360, 440], fill=tuple(min(255, c + 30) for c in bg), outline=fg, width=8)
        draw_motif(d, spec["motif"], fg, bg, (80, 160, 320, 400))
        d.text((W / 2, 70), spec["title"], font=font(BOLD, 60), fill=fg, anchor="mm")
        d.text((W / 2, 490), spec["sub"], font=font(BOLD, 40), fill=fg, anchor="mm")
    d.text((20, H - 40), spec["brand"], font=font(REG, 22), fill=fg)
    d.text((W - 20, H - 40), spec["size"], font=font(BOLD, 24), fill=fg, anchor="ra")
    d.text((W / 2, 22), "DEMO · PRODUK FIKTIF", font=font(REG, 14), fill=fg, anchor="mm")
    return im


def photo(img, rnd, out_size=720):
    """Simulasi foto ponsel: latar, skala, rotasi, perspektif ringan, cahaya, blur, kilap, noise."""
    bgc = [rnd.randint(40, 230) for _ in range(3)]
    canvas = Image.new("RGB", (out_size, out_size), tuple(bgc))
    cd = ImageDraw.Draw(canvas)
    for _ in range(rnd.randint(0, 6)):  # latar berantakan
        x, y = rnd.randint(0, out_size), rnd.randint(0, out_size)
        cd.rectangle([x, y, x + rnd.randint(40, 300), y + rnd.randint(40, 300)], fill=tuple(rnd.randint(30, 240) for _ in range(3)))
    scale = rnd.uniform(0.62, 1.0) * out_size / H
    pk = img.resize((int(W * scale), int(H * scale)))
    # perspektif ringan
    w, h = pk.size
    dx, dy = rnd.uniform(-0.08, 0.08) * w, rnd.uniform(-0.06, 0.06) * h
    quad = (0 + max(0, dx), 0 + max(0, dy), 0 + max(0, -dx), h - max(0, dy), w - max(0, dx), h - max(0, -dy), w - max(0, -dx), 0 + max(0, -dy))
    pk = pk.transform((w, h), Image.QUAD, quad, resample=Image.BICUBIC, fillcolor=tuple(bgc))
    pk = pk.rotate(rnd.uniform(-18, 18), expand=True, fillcolor=tuple(bgc), resample=Image.BICUBIC)
    ox = int((out_size - pk.size[0]) / 2 + rnd.uniform(-0.08, 0.08) * out_size)
    oy = int((out_size - pk.size[1]) / 2 + rnd.uniform(-0.08, 0.08) * out_size)
    canvas.paste(pk, (ox, oy))
    canvas = ImageEnhance.Brightness(canvas).enhance(rnd.uniform(0.55, 1.35))
    canvas = ImageEnhance.Color(canvas).enhance(rnd.uniform(0.75, 1.2))
    if rnd.random() < 0.4:  # kilap
        gl = Image.new("L", canvas.size, 0)
        gd = ImageDraw.Draw(gl)
        x, y = rnd.randint(0, out_size), rnd.randint(0, out_size)
        gd.ellipse([x - 60, y - 160, x + 60, y + 160], fill=rnd.randint(90, 170))
        gl = gl.filter(ImageFilter.GaussianBlur(30))
        canvas = Image.composite(Image.new("RGB", canvas.size, (255, 255, 255)), canvas, gl)
    if rnd.random() < 0.5:
        canvas = canvas.filter(ImageFilter.GaussianBlur(rnd.uniform(0.3, 2.2)))
    px = canvas.load()
    for _ in range(out_size * 6):  # noise sensor
        x, y = rnd.randrange(out_size), rnd.randrange(out_size)
        n = rnd.randint(-25, 25)
        r, g, b = px[x, y]
        px[x, y] = (max(0, min(255, r + n)), max(0, min(255, g + n)), max(0, min(255, b + n)))
    return canvas


def main(out):
    rnd = random.Random(2026)
    os.makedirs(f"{out}/fronts", exist_ok=True)
    for pid, spec in PRODUCTS.items():
        front(spec).save(f"{out}/fronts/{pid}.png")
        os.makedirs(f"{out}/refs/{pid}", exist_ok=True)
        os.makedirs(f"{out}/test/{pid}", exist_ok=True)
        # "kemasan-0" = gambar digital resmi (padanan foto produk dari produsen):
        # versi bersih dan versi di atas latar putih persegi.
        clean = front(spec)
        clean.save(f"{out}/refs/{pid}/kemasan-0_digital_1.png")
        sq = Image.new("RGB", (H, H), (255, 255, 255)); sq.paste(clean, ((H - W) // 2, 0))
        sq.save(f"{out}/refs/{pid}/kemasan-0_digital_2.png")
        for u in range(3):  # 3 "kemasan fisik" dengan variasi cetak
            unit_img = front(spec, seed=zlib.crc32(f'{pid}-{u}'.encode()), tint=1.0)
            for s in range(2):
                for n in range(2):
                    photo(unit_img, rnd).save(f"{out}/refs/{pid}/kemasan-{u + 1}_sesi-{s + 1}_{n + 1}.jpg", quality=88)
        test_unit = front(spec, seed=999, tint=1.0)  # kemasan ke-4, tidak pernah didaftarkan
        for n in range(6):
            photo(test_unit, rnd).save(f"{out}/test/{pid}/{n + 1}.jpg", quality=88)
    os.makedirs(f"{out}/unknown", exist_ok=True)
    layouts, motifs = ["band", "top", "diag", "center"], ["lemon", "leaf", "wheat", "circles", "chips", "bowl", "drops"]
    for n, title in enumerate(UNKNOWN_TITLES * 6):
        spec = dict(title=title, sub=rnd.choice(["Original", "Rasa Baru", "Mini", "Extra"]), brand="Merek Lain", size=f"{rnd.choice([100, 200, 250])} g",
                    bg=tuple(rnd.randint(20, 240) for _ in range(3)), fg=tuple(rnd.randint(0, 255) for _ in range(3)), motif=rnd.choice(motifs), layout=rnd.choice(layouts))
        photo(front(spec, seed=n), rnd).save(f"{out}/unknown/{n + 1}.jpg", quality=88)
    print("selesai:", out)


if __name__ == "__main__":
    main(sys.argv[1])
