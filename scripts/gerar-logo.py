"""
Desenha a logo do Pulso e gera os ícones e a imagem da abertura.

Uso (na pasta do projeto, com Pillow instalado: python -m pip install pillow):
    python scripts/gerar-logo.py

A marca é uma linha de pulso (batimento) em traço grosso e arredondado, branca com
leve degradê azulado, sobre o azul da abertura (#3C9FFE → #0274DF).
"""

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

PASTA = Path(__file__).resolve().parent.parent / 'assets' / 'images'
AZUL_TOPO = (60, 159, 254)
AZUL_BASE = (2, 116, 223)
ESCALA = 4  # desenha maior e reduz, para bordas lisas

# Linha de pulso num quadro 100 × 100 (x, y)
PONTOS = [(6, 56), (32, 56), (41, 38), (52, 74), (62, 26), (71, 56), (94, 56)]


def degrade_vertical(tamanho, topo, base):
    w, h = tamanho
    faixa = Image.new('RGB', (1, h))
    for y in range(h):
        t = y / max(1, h - 1)
        faixa.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(topo, base)))
    return faixa.resize((w, h))


def mascara_pulso(lado, area, espessura):
    """Máscara (L) da linha de pulso ocupando `area` (fração do lado), centrada."""
    g = lado * ESCALA
    m = Image.new('L', (g, g), 0)
    d = ImageDraw.Draw(m)
    margem = g * (1 - area) / 2
    pts = [(margem + x / 100 * g * area, margem + y / 100 * g * area) for x, y in PONTOS]
    r = max(1, g * espessura) / 2
    # Cada trecho é um retângulo girado; círculos nos vértices fazem juntas e pontas redondas
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        dx, dy = x2 - x1, y2 - y1
        n = (dx * dx + dy * dy) ** 0.5
        ox, oy = -dy / n * r, dx / n * r
        d.polygon([(x1 + ox, y1 + oy), (x2 + ox, y2 + oy), (x2 - ox, y2 - oy), (x1 - ox, y1 - oy)], fill=255)
    for x, y in pts:
        d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    return m.resize((lado, lado), Image.LANCZOS)


def marca(lado, area=0.62, espessura=0.07, sombra=True):
    """Marca branca translúcida (RGBA) com sombra suave, fundo transparente."""
    m = mascara_pulso(lado, area, espessura)
    tinta = degrade_vertical((lado, lado), (255, 255, 255), (198, 226, 255)).convert('RGBA')
    tinta.putalpha(ImageChops.multiply(m, Image.new('L', (lado, lado), 245)))
    if not sombra:
        return tinta
    s = Image.new('RGBA', (lado, lado), (0, 40, 110, 0))
    alfa = m.filter(ImageFilter.GaussianBlur(lado * 0.03)).point(lambda v: v * 0.45)
    s.putalpha(alfa)
    deslocada = Image.new('RGBA', (lado, lado), (0, 0, 0, 0))
    deslocada.paste(s, (0, round(lado * 0.02)))
    return Image.alpha_composite(deslocada, tinta)


def fundo_azul(lado):
    base = degrade_vertical((lado, lado), AZUL_TOPO, AZUL_BASE).convert('RGBA')
    # brilho suave no alto, como luz sobre vidro
    brilho = Image.new('L', (lado, lado), 0)
    ImageDraw.Draw(brilho).ellipse((-lado * 0.3, -lado * 0.75, lado * 1.3, lado * 0.45), fill=34)
    brilho = brilho.filter(ImageFilter.GaussianBlur(lado * 0.12))
    branco = Image.new('RGBA', (lado, lado), (255, 255, 255, 0))
    branco.putalpha(brilho)
    return Image.alpha_composite(base, branco)


def salvar(img, nome):
    img.save(PASTA / nome)
    print('ok', nome, img.size)


def main():
    # Ícone completo (iOS, web, loja)
    icone = Image.alpha_composite(fundo_azul(1024), marca(1024))
    salvar(icone, 'icon.png')
    salvar(icone.resize((48, 48), Image.LANCZOS), 'favicon.png')

    # Android adaptativo: o sistema recorta um círculo/forma dentro dos 66% centrais
    salvar(fundo_azul(512), 'android-icon-background.png')
    salvar(marca(512, area=0.56, espessura=0.06), 'android-icon-foreground.png')
    mono = mascara_pulso(432, 0.56, 0.06)
    branco = Image.new('RGBA', (432, 432), (255, 255, 255, 0))
    branco.putalpha(mono)
    salvar(branco, 'android-icon-monochrome.png')

    # Abertura: só a marca, sobre o fundo azul definido no app.json
    salvar(marca(228, area=0.92, espessura=0.1), 'splash-icon.png')
    salvar(marca(228, area=0.92, espessura=0.1), 'pulso-marca.png')


if __name__ == '__main__':
    main()
