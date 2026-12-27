"""Generate realistic visual fixtures for JCAE-018 Fase 1 Vision benchmark.
Run with: storage/nvidia/venv/Scripts/python.exe scripts/jcae018/generate-fixtures.py
"""
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT_DIR = Path(__file__).resolve().parent / "fixtures"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def get_font(name: str, size: int):
    candidates = [
        f"C:/Windows/Fonts/{name}",
        "C:/Windows/Fonts/consola.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ]
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def make_error_stacktrace():
    im = Image.new("RGB", (1100, 560), (24, 26, 31))
    d = ImageDraw.Draw(im)
    f_title = get_font("segoeui.ttf", 18)
    f_mono = get_font("consola.ttf", 19)
    f_bold = get_font("consolab.ttf", 20)

    # Title bar
    d.rectangle((0, 0, 1100, 42), fill=(36, 39, 46))
    d.ellipse((16, 14, 28, 26), fill=(235, 87, 87))
    d.ellipse((38, 14, 50, 26), fill=(242, 201, 76))
    d.ellipse((60, 14, 72, 26), fill=(39, 174, 96))
    d.text((95, 10), "Terminal — PowerShell (productos_crud_bkd)", fill=(200, 205, 214), font=f_title)

    lines = [
        ("PS C:\\Projects\\productos_crud_bkd> npm run build", (152, 195, 121), f_mono),
        ("> productos_crud_bkd@1.4.2 build", (171, 178, 191), f_mono),
        ("> nest build", (171, 178, 191), f_mono),
        ("", (0, 0, 0), f_mono),
        ("src/jarvis/llm/inference-gateway.service.ts:214:19 - error TS2345:", (224, 108, 117), f_bold),
        ("  Argument of type 'string | undefined' is not assignable to parameter of type 'string'.", (224, 108, 117), f_mono),
        ("  Type 'undefined' is not assignable to type 'string'.", (224, 108, 117), f_mono),
        ("", (0, 0, 0), f_mono),
        ("214     const resolved = this.provider.resolveModelAlias(req.preferredModel);", (220, 223, 228), f_mono),
        ("                                                         ~~~~~~~~~~~~~~~~~~", (224, 108, 117), f_bold),
        ("", (0, 0, 0), f_mono),
        ("Found 1 error(s).", (229, 192, 123), f_bold),
        ("npm ERR! Lifecycle script 'build' failed with error:", (224, 108, 117), f_mono),
        ("npm ERR! code 2", (224, 108, 117), f_bold),
        ("PS C:\\Projects\\productos_crud_bkd> _", (152, 195, 121), f_mono),
    ]
    y = 64
    for text, color, font in lines:
        if text:
            d.text((28, y), text, fill=color, font=font)
        y += 30

    im.save(OUT_DIR / "error_stacktrace.png", format="PNG")


def make_factura_tabla():
    im = Image.new("RGB", (980, 740), (255, 255, 255))
    d = ImageDraw.Draw(im)
    f_h1 = get_font("arialbd.ttf", 28)
    f_h2 = get_font("arialbd.ttf", 20)
    f_txt = get_font("arial.ttf", 18)
    f_bold = get_font("arialbd.ttf", 18)
    f_box = get_font("arialbd.ttf", 44)

    # Outer border
    d.rectangle((24, 24, 956, 716), outline=(40, 40, 40), width=2)
    # Header
    d.line((24, 175, 956, 175), fill=(40, 40, 40), width=2)
    d.line((490, 24, 490, 175), fill=(40, 40, 40), width=2)
    # Letter B box
    d.rectangle((454, 24, 526, 92), fill=(245, 245, 245), outline=(40, 40, 40), width=2)
    d.text((474, 34), "B", fill=(20, 20, 20), font=f_box)

    d.text((44, 42), "TECNOLOGIA PARANA S.R.L.", fill=(20, 20, 20), font=f_h2)
    d.text((44, 78), "Domicilio: Av. Alameda de la Federacion 412, Parana", fill=(50, 50, 50), font=f_txt)
    d.text((44, 106), "Condicion IVA: Responsable Inscripto", fill=(50, 50, 50), font=f_txt)
    d.text((44, 134), "Ingresos Brutos: 908-441209-3", fill=(50, 50, 50), font=f_txt)

    d.text((548, 42), "FACTURA", fill=(20, 20, 20), font=f_h1)
    d.text((548, 82), "Comp. Nro: 0004-00018472", fill=(20, 20, 20), font=f_bold)
    d.text((548, 110), "Fecha de Emision: 27/12/2026", fill=(40, 40, 40), font=f_txt)
    d.text((548, 138), "CUIT: 30-71548921-4", fill=(20, 20, 20), font=f_bold)

    # Customer block
    d.text((44, 192), "Cliente: Estudio JarBees Lab — Consumidor Final", fill=(30, 30, 30), font=f_txt)
    d.text((44, 220), "Condicion de Venta: Transferencia Bancaria", fill=(30, 30, 30), font=f_txt)

    # Table
    ty = 266
    d.rectangle((44, ty, 936, ty + 40), fill=(230, 236, 245), outline=(60, 60, 60), width=1)
    headers = [("Codigo", 56), ("Descripcion", 160), ("Cant.", 560), ("P. Unit.", 650), ("Subtotal", 790)]
    for h, x in headers:
        d.text((x, ty + 10), h, fill=(20, 20, 20), font=f_bold)

    rows = [
        ("SSD-2TB", "Unidad NVMe PCIe 4.0 2TB", "2", "$ 115.000,00", "$ 230.000,00"),
        ("RAM-32G", "Modulo DDR5 32GB 5600MHz", "1", "$ 118.000,00", "$ 118.000,00"),
        ("CAB-DP2", "Cable DisplayPort 2.1 2m", "3", "$ 12.000,00", "$ 36.000,00"),
        ("PAS-TRM", "Pasta Termica Alta Conductividad", "2", "$ 9.000,00", "$ 18.000,00"),
    ]
    y = ty + 40
    for code, desc, qty, unit, sub in rows:
        d.rectangle((44, y, 936, y + 44), outline=(180, 180, 180), width=1)
        d.text((56, y + 12), code, fill=(30, 30, 30), font=f_txt)
        d.text((160, y + 12), desc, fill=(30, 30, 30), font=f_txt)
        d.text((575, y + 12), qty, fill=(30, 30, 30), font=f_txt)
        d.text((645, y + 12), unit, fill=(30, 30, 30), font=f_txt)
        d.text((785, y + 12), sub, fill=(20, 20, 20), font=f_bold)
        y += 44

    # Totals: 230000 + 118000 + 36000 + 18000 = 402000; IVA 21% = 84420; Total = 486420
    d.rectangle((560, 515, 936, 682), fill=(248, 250, 252), outline=(60, 60, 60), width=1)
    d.text((580, 532), "Subtotal Neto:", fill=(40, 40, 40), font=f_txt)
    d.text((775, 532), "$ 402.000,00", fill=(20, 20, 20), font=f_bold)
    d.text((580, 570), "IVA (21%):", fill=(40, 40, 40), font=f_txt)
    d.text((785, 570), "$ 84.420,00", fill=(20, 20, 20), font=f_bold)
    d.line((575, 610, 920, 610), fill=(40, 40, 40), width=2)
    d.text((580, 628), "TOTAL:", fill=(20, 20, 20), font=f_h2)
    d.text((765, 628), "$ 486.420,00", fill=(15, 76, 129), font=f_h2)

    d.text((44, 650), "CAE: 76524891033219   Vto. CAE: 06/01/2027", fill=(80, 80, 80), font=f_txt)
    im.save(OUT_DIR / "factura_tabla.png", format="PNG")


def draw_arrow(d, x1, y1, x2, y2, color=(60, 72, 88), width=3):
    d.line((x1, y1, x2, y2), fill=color, width=width)
    angle = math.atan2(y2 - y1, x2 - x1)
    size = 12
    p1 = (x2 - size * math.cos(angle - 0.45), y2 - size * math.sin(angle - 0.45))
    p2 = (x2 - size * math.cos(angle + 0.45), y2 - size * math.sin(angle + 0.45))
    d.polygon([(x2, y2), p1, p2], fill=color)


def make_diagrama_arquitectura():
    im = Image.new("RGB", (1120, 640), (248, 250, 252))
    d = ImageDraw.Draw(im)
    f_title = get_font("arialbd.ttf", 24)
    f_box = get_font("arialbd.ttf", 19)
    f_sub = get_font("arial.ttf", 16)
    f_lbl = get_font("arialbd.ttf", 15)

    d.text((36, 24), "Arquitectura de Inferencia Local JarBees (JCAE-017)", fill=(15, 23, 42), font=f_title)

    def box(x, y, w, h, title, sub, fill, border):
        d.rounded_rectangle((x, y, x + w, y + h), radius=12, fill=fill, outline=border, width=3)
        d.text((x + 16, y + 16), title, fill=(15, 23, 42), font=f_box)
        d.text((x + 16, y + 48), sub, fill=(51, 65, 85), font=f_sub)

    box(40, 255, 210, 95, "Cliente Web", "Puerto 4200 (HTTP)", (219, 234, 254), (37, 99, 235))
    box(330, 240, 250, 125, "NestJS Backend", "API :3000\nInferenceGateway", (220, 252, 231), (22, 163, 74))

    box(710, 85, 360, 105, "llama-server (RTX 5070)", "Puerto 8080 — qwen3:8B / bonsai25", (254, 243, 199), (217, 119, 6))
    box(710, 230, 360, 100, "Nemotron Rerank 1B", "Puerto 18512 — GPU bf16", (243, 232, 255), (147, 51, 234))
    box(710, 365, 360, 100, "Ollama Embeddings", "Puerto 11434 — bge-m3 (1024D)", (224, 242, 254), (2, 132, 199))
    box(710, 500, 360, 100, "PostgreSQL + pgvector", "Puerto 5432 — 278 libros / 86.174 chunks", (241, 245, 249), (71, 85, 105))

    draw_arrow(d, 250, 302, 328, 302)
    d.text((258, 276), "JWT", fill=(37, 99, 235), font=f_lbl)

    draw_arrow(d, 580, 265, 708, 140)
    d.text((605, 172), "LLM/Vision", fill=(180, 83, 9), font=f_lbl)

    draw_arrow(d, 580, 290, 708, 280)
    d.text((612, 258), "Rerank", fill=(126, 34, 206), font=f_lbl)

    draw_arrow(d, 580, 320, 708, 415)
    d.text((604, 378), "Embed", fill=(3, 105, 161), font=f_lbl)

    draw_arrow(d, 580, 345, 708, 545)
    d.text((598, 468), "SQL/RAG", fill=(51, 65, 85), font=f_lbl)

    im.save(OUT_DIR / "diagrama_arquitectura.png", format="PNG")


def make_ui_dashboard():
    im = Image.new("RGB", (960, 520), (15, 23, 42))
    d = ImageDraw.Draw(im)
    f_h1 = get_font("segoeui.ttf", 26)
    f_h2 = get_font("segoeuib.ttf", 20)
    f_big = get_font("segoeuib.ttf", 32)
    f_txt = get_font("segoeui.ttf", 18)

    d.rectangle((0, 0, 960, 64), fill=(30, 41, 59))
    d.text((28, 16), "JarBees Telemetry — GPU & Inference Supervisor", fill=(248, 250, 252), font=f_h1)
    d.rounded_rectangle((790, 16, 932, 48), radius=14, fill=(22, 163, 74))
    d.text((818, 21), "ONLINE", fill=(255, 255, 255), font=f_h2)

    def card(x, y, w, h, label, value, sub, accent):
        d.rounded_rectangle((x, y, x + w, y + h), radius=12, fill=(30, 41, 59), outline=(51, 65, 85), width=2)
        d.text((x + 20, y + 16), label, fill=(148, 163, 184), font=f_txt)
        d.text((x + 20, y + 48), value, fill=accent, font=f_big)
        d.text((x + 20, y + 100), sub, fill=(203, 213, 225), font=f_txt)

    card(28, 92, 436, 150, "NVIDIA GeForce RTX 5070 — VRAM", "8321 / 12227 MiB", "Libre: 3906 MiB   |   Temp GPU: 58 C", (56, 189, 248))
    card(496, 92, 436, 150, "Modelo Residente Activo", "bonsai25", "Ctx: 16384  |  Slot: 1  |  Cola: 2 pendientes", (74, 222, 128))
    card(28, 272, 436, 150, "Nemotron Rerank Sidecar", "UNLOADED", "Motivo: bonsai_preempt (puerto 18512)", (251, 191, 36))
    card(496, 272, 436, 150, "Politica de Respaldo", "Auto-Fallback: OFF", "Proveedor primario: llamacpp (127.0.0.1:8080)", (248, 113, 113))

    d.text((28, 456), "Ultima actualizacion: 27/12/2026 18:35:00 ART — Host: XIPHOS-PC1", fill=(148, 163, 184), font=f_txt)
    im.save(OUT_DIR / "ui_dashboard.png", format="PNG")


def make_ocr_deteriorado():
    # Low-contrast, noisy, slightly rotated scanned document
    base = Image.new("RGB", (900, 520), (226, 222, 210))
    d = ImageDraw.Draw(base)
    f_h = get_font("timesbd.ttf", 28)
    f_t = get_font("times.ttf", 24)
    f_b = get_font("timesbd.ttf", 24)

    ink = (74, 72, 68)
    d.rectangle((40, 35, 860, 485), outline=(120, 118, 112), width=2)
    d.text((70, 62), "MEMORANDUM ADMINISTRATIVO — COPIA ESCANEADA", fill=ink, font=f_h)
    d.line((70, 102, 830, 102), fill=(120, 118, 112), width=2)
    d.text((70, 132), "EXPEDIENTE Nro: 448-B", fill=ink, font=f_b)
    d.text((70, 178), "LOCALIDAD: PARANA, ENTRE RIOS", fill=ink, font=f_t)
    d.text((70, 224), "AUTORIZADO POR: DRA. SILVIA MENDOZA", fill=ink, font=f_t)
    d.text((70, 270), "MONTO APROBADO: $ 127.500", fill=ink, font=f_b)
    d.text((70, 316), "FECHA DE VENCIMIENTO: 15/01/2027", fill=ink, font=f_t)
    d.text((70, 378), "OBSERVACIONES: Entregar comprobante firmado en mesa de entradas.", fill=(92, 90, 86), font=f_t)

    # Rotate slightly and add scanner noise + slight blur
    rot = base.rotate(-2.4, resample=Image.BICUBIC, fillcolor=(214, 210, 198))
    rng = random.Random(42)
    px = rot.load()
    w, h = rot.size
    for _ in range(18000):
        x = rng.randrange(w)
        y = rng.randrange(h)
        delta = rng.randint(-38, 28)
        r, g, b = px[x, y]
        px[x, y] = (
            max(0, min(255, r + delta)),
            max(0, min(255, g + delta)),
            max(0, min(255, b + delta)),
        )
    # Add faint horizontal scan streak
    d2 = ImageDraw.Draw(rot)
    d2.line((0, 210, w, 214), fill=(185, 182, 172), width=2)
    rot = rot.filter(ImageFilter.GaussianBlur(radius=0.55))
    rot.save(OUT_DIR / "ocr_deteriorado.png", format="PNG")


if __name__ == "__main__":
    make_error_stacktrace()
    make_factura_tabla()
    make_diagrama_arquitectura()
    make_ui_dashboard()
    make_ocr_deteriorado()
    print("JCAE-018 vision fixtures generated:", sorted(p.name for p in OUT_DIR.glob("*.png")))
