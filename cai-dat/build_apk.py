"""Đóng bản cài Android: cai-dat/PhoThaoDuoc.apk (từ ban-dien-thoai/). Chạy: python phone.py ; python cai-dat/build_apk.py
Cần JDK 17, Android build-tools và platform trong D:\\cong-cu-android (đổi bằng biến ANDROID_TOOLS).
Giữ lại khoa-ky.jks và khoa-ky.txt: mất khoá thì không cài đè bản mới được."""
import os, secrets, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
from PIL import Image
from build_exe import GAME, HERE, page, square

TOOLS = Path(os.environ.get('ANDROID_TOOLS', r'D:\cong-cu-android'))
OUT = HERE / 'PhoThaoDuoc.apk'
KEY, PASS = HERE / 'khoa-ky.jks', HERE / 'khoa-ky.txt'
VERSION = 1  # tăng mỗi lần phát hành bản mới

def find(pattern):
    hit = next(TOOLS.glob(pattern), None)
    if not hit:
        sys.exit(f'Không thấy {pattern} trong {TOOLS}')
    return hit

def run(*cmd):
    done = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if done.returncode:
        sys.exit(done.stdout + done.stderr)
    return done.stdout

def main():
    jdk = find('jdk/*/bin')
    bt = find('build-tools/*')
    sdk = find('platform/*/android.jar')
    java, aapt2 = jdk / 'java.exe', bt / 'aapt2.exe'
    web = GAME / 'ban-dien-thoai'
    html, libs = page(web)
    if not libs:
        sys.exit('Thiếu thư viện 3D trong cai-dat/vendor/: app không xin quyền mạng nên bắt buộc phải có.')
    # dựng trong thư mục tạm không dấu: công cụ Android trên Windows lỗi với đường dẫn tiếng Việt
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        key, password = tmp / 'khoa-ky.jks', tmp / 'khoa-ky.txt'  # Java cũng không đọc được đường dẫn tiếng Việt
        if KEY.is_file():
            shutil.copy(KEY, key)
            shutil.copy(PASS, password)
        else:
            password.write_text(secrets.token_urlsafe(24), encoding='ascii')
            run(jdk / 'keytool.exe', '-genkeypair', '-keystore', key, '-storepass:file', password, '-alias', 'game',
                '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=Pho Thao Duoc')
            shutil.copy(password, PASS)
            shutil.copy(key, KEY)
        assets = tmp / 'assets'
        shutil.copytree(web, assets)
        (assets / 'index.html').write_text(html, encoding='utf-8')
        (assets / 'vendor').mkdir()
        for f in libs:
            shutil.copy(HERE / 'vendor' / f, assets / 'vendor' / f)
        (tmp / 'res' / 'mipmap-xxxhdpi').mkdir(parents=True)
        square().resize((192, 192), Image.Resampling.LANCZOS).save(tmp / 'res' / 'mipmap-xxxhdpi' / 'ic_launcher.png')
        shutil.copy(HERE / 'android' / 'AndroidManifest.xml', tmp)
        shutil.copy(HERE / 'android' / 'MainActivity.java', tmp)
        base = tmp / 'base.apk'
        run(aapt2, 'compile', '--dir', tmp / 'res', '-o', tmp / 'res.zip')
        run(aapt2, 'link', '-o', base, '--manifest', tmp / 'AndroidManifest.xml', '-I', sdk, '-A', assets,
            '--min-sdk-version', '24', '--target-sdk-version', '34', '--version-code', VERSION,
            '--version-name', f'1.{VERSION - 1}', tmp / 'res.zip')
        run(jdk / 'javac.exe', '-encoding', 'utf-8', '--release', '8', '-classpath', sdk, '-d', tmp / 'classes', tmp / 'MainActivity.java')
        (tmp / 'dex').mkdir()
        run(java, '-cp', bt / 'lib' / 'd8.jar', 'com.android.tools.r8.D8', '--release', '--min-api', '24', '--lib', sdk,
            '--output', tmp / 'dex', *(tmp / 'classes').rglob('*.class'))
        with zipfile.ZipFile(base, 'a', zipfile.ZIP_DEFLATED) as z:
            z.write(tmp / 'dex' / 'classes.dex', 'classes.dex')
        run(bt / 'zipalign.exe', '-f', '-p', '4', base, tmp / 'aligned.apk')
        signer = bt / 'lib' / 'apksigner.jar'
        run(java, '-jar', signer, 'sign', '--ks', key, '--ks-pass', f'file:{password}', '--out', tmp / 'signed.apk', tmp / 'aligned.apk')
        run(java, '-jar', signer, 'verify', tmp / 'signed.apk')
        shutil.copy(tmp / 'signed.apk', OUT)
    print(f'{OUT.name}: {OUT.stat().st_size / 1e6:.1f} MB, chữ ký hợp lệ')

if __name__ == '__main__':
    main()
