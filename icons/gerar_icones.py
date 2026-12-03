#!/usr/bin/env python3
"""Gera os ícones PNG (RGBA) da extensão, sem dependências externas.

Desenho "página limpa": quadrado de cantos arredondados com degradê vertical e,
por cima, linhas brancas de texto (a primeira mais grossa, como um título).
Dois estados: cinza (nada bloqueado) e verde (bloqueou algo na aba).
"""
import os
import struct
import zlib

TAMANHOS = [16, 32, 48, 128]
# (cor do topo, cor da base) do degradê
CORES = {
    "cinza": ((0xA3, 0xA9, 0xB0), (0x7D, 0x84, 0x8C)),
    "verde": ((0x2F, 0xAE, 0x55), (0x16, 0x75, 0x3A)),
}
SS = 8  # supersampling 8x8

# Linhas de texto: (x, y, largura, altura, opacidade) na grade de referência.
# O 16 e o 32 têm desenho próprio, alinhado à grade de pixels; 48 e 128 usam a grade de 128.
LINHAS = {
    16: (16, [(3, 3.5, 10, 2.5, 1.0), (3, 7.5, 10, 1.5, 0.9), (3, 10.5, 6, 1.5, 0.9)]),
    32: (32, [(7, 7.5, 18, 4.5, 1.0), (7, 15, 18, 2.5, 0.9), (7, 19.5, 18, 2.5, 0.9), (7, 24, 10, 2.5, 0.9)]),
    128: (128, [(30, 32, 68, 16, 1.0), (30, 60, 68, 9, 0.92), (30, 77, 68, 9, 0.92), (30, 94, 40, 9, 0.92)]),
}


def no_retangulo(x, y, x0, y0, w, h, r):
    """Ponto dentro de um retângulo de cantos arredondados (raio r)."""
    if x < x0 or y < y0 or x > x0 + w or y > y0 + h:
        return False
    dx = max(x0 + r - x, 0, x - (x0 + w - r))
    dy = max(y0 + r - y, 0, y - (y0 + h - r))
    return dx * dx + dy * dy <= r * r


def linhas_para(n):
    if n <= 16:
        ref, lst = LINHAS[16]
    elif n <= 32:
        ref, lst = LINHAS[32]
    else:
        ref, lst = LINHAS[128]
    s = n / ref
    return [(x * s, y * s, w * s, h * s, a) for (x, y, w, h, a) in lst]


def renderizar(n, cores):
    topo, base = cores
    m = 0.5 if n <= 16 else n * 0.03  # margem do quadrado
    lado = n - 2 * m
    raio = n * 0.26
    linhas = linhas_para(n)
    total = SS * SS
    saida = []
    for py in range(n):
        linha = bytearray([0])  # filtro None
        for px in range(n):
            soma = [0.0, 0.0, 0.0]
            cobertura = 0
            for sy in range(SS):
                y = py + (sy + 0.5) / SS
                t = min(1.0, max(0.0, (y - m) / lado))
                fundo = [topo[i] + (base[i] - topo[i]) * t for i in range(3)]
                for sx in range(SS):
                    x = px + (sx + 0.5) / SS
                    if not no_retangulo(x, y, m, m, lado, lado, raio):
                        continue
                    cor = list(fundo)
                    for (lx, ly, lw, lh, a) in linhas:
                        if no_retangulo(x, y, lx, ly, lw, lh, lh / 2.0):
                            cor = [c * (1 - a) + 255 * a for c in cor]
                    cobertura += 1
                    for i in range(3):
                        soma[i] += cor[i]
            if cobertura == 0:
                linha += bytes([0, 0, 0, 0])
                continue
            r, g, b = (round(v / cobertura) for v in soma)
            linha += bytes([r, g, b, round(255 * cobertura / total)])
        saida.append(bytes(linha))
    return b"".join(saida)


def chunk(tipo, dados):
    crc = zlib.crc32(tipo + dados) & 0xFFFFFFFF
    return struct.pack(">I", len(dados)) + tipo + dados + struct.pack(">I", crc)


def png(n, cores):
    cabecalho = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", n, n, 8, 6, 0, 0, 0)  # 8 bits, RGBA
    idat = zlib.compress(renderizar(n, cores), 9)
    return cabecalho + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def main():
    pasta = os.path.dirname(os.path.abspath(__file__))
    for nome, cores in CORES.items():
        for n in TAMANHOS:
            caminho = os.path.join(pasta, "%s-%d.png" % (nome, n))
            with open(caminho, "wb") as f:
                f.write(png(n, cores))
            print("gerado", caminho)


if __name__ == "__main__":
    main()
