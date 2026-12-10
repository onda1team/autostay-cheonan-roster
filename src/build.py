from pathlib import Path
raw=Path('page.html').read_text()
for token,name in [('SOLVER','solver.js'),('XLSX','xlsx.js'),('APP','app.js'),('ANNUAL','annual.js')]:
    raw=raw.replace('/* '+token+' */',Path(name).read_text())
Path('dist').mkdir(exist_ok=True)
Path('dist/index.html').write_text(raw)
