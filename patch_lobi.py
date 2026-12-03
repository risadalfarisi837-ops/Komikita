p='components/fishing/FishingLobby.tsx'
s=open(p).read()
if 'ikan melompat' in s:
    print('sudah ter-patch'); raise SystemExit
def rep(a,b):
    global s
    assert a in s, 'tidak ketemu: '+a[:50]
    s=s.replace(a,b,1)
rep("left: 20, top: 18, width: 207, height: 38,","left: 20, top: 18, width: 'fit-content', minWidth: 207, height: 38,")
rep("alignItems: 'center', padding: '0 8px', gap: 8 }}>\n              <div style={{ position: 'relative', width: 44","alignItems: 'center', padding: '0 12px 0 8px', gap: 8 }}>\n              <div style={{ position: 'relative', width: 44")
rep("left: 48, top: 56, overflow: 'visible'","left: 48, top: 45, overflow: 'visible'")
rep("left: 102, top: 107, width: 231, height: 27,","left: 90, top: 107, width: 256, height: 27,")
rep("fontWeight: 800, fontSize: 15, color: '#3b2a1c', whiteSpace: 'nowrap'","fontWeight: 800, fontSize: 14.5, color: '#3b2a1c', whiteSpace: 'nowrap'")
rep("fontFamily: TITLE, fontWeight: 700, fontSize: 25, color: '#4a2c1a' }}>Pilih pulau","fontFamily: TITLE, fontWeight: 600, fontSize: 24, color: '#4a2c1a' }}>Pilih pulau")
rep(".kf-input::placeholder { color: ${MUTED}; font-weight: 600; opacity: 1; }",".kf-input::placeholder { color: ${MUTED}; font-weight: 600; font-size: 15px; letter-spacing: 0; opacity: 1; }")
rep("height: 40, padding: '0 8px 0 8px'","height: 44, padding: '0 8px 0 8px'")
rep("style={{ width: 62, height: 30, borderRadius: 10, fontSize: 15 }}","style={{ width: 66, height: 31, borderRadius: 11, fontSize: 16 }}")
a=s.index("  const parts = [")
b=s.index("  ];",a)+4
s=s[:a]+'''  const parts = [
    blob(2, 14, 26, '#ffffff', 0.92), blob(40, 14, 34, '#ffffff', 0.92), blob(88, 14, 24, '#ffffff', 0.92), blob(126, 14, 30, '#ffffff', 0.92),
    blob(168, 14, 22, '#ffffff', 0.92), blob(200, 14, 34, '#ffffff', 0.92),
    blob(18, 46, 38, '#a8d2f7', 0.85), blob(72, 46, 28, '#a8d2f7', 0.85), blob(116, 46, 40, '#a8d2f7', 0.85), blob(172, 46, 30, '#a8d2f7', 0.85), blob(212, 46, 22, '#a8d2f7', 0.85),
    blob(6, 76, 28, '#7ab8f0', 0.7), blob(70, 76, 36, '#7ab8f0', 0.7), blob(136, 76, 26, '#7ab8f0', 0.7), blob(190, 76, 36, '#7ab8f0', 0.7),
  ];'''+s[b:]
rep("            {/* pulau & perahu */}","""            {/* ikan melompat + riak */}
            <div className="kf-anim" style={{ position: 'absolute', left: 262, top: 284, animation: 'kfBob 2.6s ease-in-out infinite' }}>
              <Sprite rows={GREEN_FISH} pal={GREEN_FISH_PAL} block={3} />
            </div>
            <div style={{ position: 'absolute', left: 246, top: 322, width: 44, height: 6, borderRadius: '50%', border: '1.5px solid rgba(255,255,255,0.4)', boxSizing: 'border-box' }} />

            {/* pulau & perahu */}""")
open(p,'w').write(s)
print('OK, patch diterapkan')
