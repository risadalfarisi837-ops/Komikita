def edit(p, pairs):
    s = open(p).read()
    for a, b in pairs:
        if b in s:
            continue
        assert a in s, 'tidak ketemu: ' + a[:50]
        s = s.replace(a, b, 1)
    open(p, 'w').write(s)

edit('components/fishing/outfit.ts', [
 ("pal: { shirt: '#10141f', shirtD: '#060910', top: '#1c2a3f', pants: '#0a0d15', boot: '#0a0d15', band: '#35e6ff', hat: '#10141f', hatD: '#060910' }",
  "pal: { hair: '#14161f', shirt: '#10141f', shirtD: '#060910', top: '#1c2a3f', pants: '#0a0d15', boot: '#0a0d15', band: '#35e6ff', hat: '#10141f', hatD: '#060910' }"),
 ("pal: { shirt: '#f6efe4', shirtD: '#cbbfae', top: '#ff7a1a', pants: '#3a2a22', boot: '#2a1c16', band: '#ff9b3a', hat: '#ff7a1a', hatD: '#c4570a' }",
  "pal: { hair: '#2a1c14', shirt: '#f4f1ea', shirtD: '#d9d4c6', top: '#2d3550', pants: '#4f7a3a', boot: '#3a2a1c', band: '#ff8a2a', hat: '#ff7a1a', hatD: '#c4570a' }"),
])
edit('components/fishing/art.ts', [
 ("sole=fx==='night'?pal.band:darken(pal.boot,0.5);", "sole=darken(pal.boot,0.5);"),
 ("const cape=top, capeD=darken(top,0.28),", "const cape=fx==='flame'?sh:top, capeD=fx==='flame'?shD:darken(top,0.28),"),
])
print('OK, baju spin sudah di-patch')
