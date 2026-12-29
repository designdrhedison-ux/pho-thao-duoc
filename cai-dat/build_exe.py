"""Đóng bản cài Windows: cai-dat/PhoThaoDuoc-CaiDat.exe. Chạy: python build_exe.py
Dùng csc.exe có sẵn trong Windows. Có đủ thư viện 3D trong cai-dat/vendor/ thì game chạy không cần mạng."""
import base64, hashlib, re, subprocess, sys, tempfile, zipfile
from pathlib import Path
from PIL import Image

HERE = Path(__file__).parent
GAME = HERE.parent
CSC = r'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
OUT = HERE / 'PhoThaoDuoc-CaiDat.exe'
CDN = re.compile(r'<script src="https://cdn\.jsdelivr\.net/[^"]*/([^"/]+\.js)"[^>]*></script>')

def page(folder=GAME):
    """index.html, trỏ thư viện 3D về bản kèm theo nếu có đủ."""
    html = (folder / 'index.html').read_text(encoding='utf-8')
    libs = CDN.findall(html)
    if libs and all((HERE / 'vendor' / f).is_file() for f in libs):
        for f in libs:  # tệp kèm theo phải đúng bản mà index.html đã ghim mã kiểm
            got = 'sha384-' + base64.b64encode(hashlib.sha384((HERE / 'vendor' / f).read_bytes()).digest()).decode()
            if f'/{f}" integrity="{got}"' not in html:
                sys.exit(f'cai-dat/vendor/{f} không đúng mã kiểm trong index.html.')
        return CDN.sub(r'<script src="vendor/\1"></script>', html), libs
    print('Chưa đủ thư viện trong cai-dat/vendor/: bản cài này CẦN MẠNG khi chơi.')
    return html, []

def square():
    """Biểu tượng là nhân vật chính: hũ Kem Ceramide."""
    im = Image.open(GAME / 'hero' / 'cream.webp').convert('RGBA')
    im = im.crop(im.getbbox())
    side = max(im.size)
    out = Image.new('RGBA', (side, side))
    out.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    return out

def icon(path):
    square().resize((256, 256), Image.Resampling.LANCZOS).save(path, sizes=[(s, s) for s in (16, 32, 48, 64, 128, 256)])

def csc(out, source, *extra):
    cmd = [CSC, '/nologo', '/utf8output', '/codepage:65001', '/target:winexe', '/optimize+', f'/out:{out}',
           '/r:System.Windows.Forms.dll', *extra, str(source)]
    done = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if done.returncode:
        sys.exit(done.stdout + done.stderr)

def main():
    html, libs = page()
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        ico = tmp / 'game.ico'
        icon(ico)
        pack = tmp / 'game.zip'
        with zipfile.ZipFile(pack, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
            z.writestr('index.html', html)
            z.write(GAME / 'assets.js', 'assets.js')
            for folder in ('js', 'assets'):
                for f in sorted((GAME / folder).rglob('*')):
                    if f.is_file():
                        z.write(f, f.relative_to(GAME).as_posix())
            for f in libs:
                z.write(HERE / 'vendor' / f, 'vendor/' + f)
        launcher = tmp / 'launcher.exe'
        csc(launcher, HERE / 'launcher.cs', f'/win32icon:{ico}')
        csc(OUT, HERE / 'setup.cs', f'/win32icon:{ico}', f'/resource:{pack},game.zip', f'/resource:{launcher},launcher.exe',
            '/r:System.IO.Compression.dll', '/r:System.IO.Compression.FileSystem.dll', '/r:Microsoft.CSharp.dll')
    print(f'{OUT.name}: {OUT.stat().st_size / 1e6:.1f} MB, {"chơi không cần mạng" if libs else "cần mạng"}')

if __name__ == '__main__':
    main()
