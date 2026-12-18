"""Prepara el bucle de cena a media velocidad. Requiere FFmpeg en PATH."""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / 'MARCA/Momentos/CenaRomantica.mp4'
target = ROOT / 'assets/video/cena-romantica-ida-vuelta.mp4'
target.parent.mkdir(exist_ok=True)

# Interpola el movimiento antes de invertirlo y evita repetir los extremos del giro.
filters = (
    '[0:v]setpts=2*(PTS-STARTPTS),'
    'minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir,split=2[f][b];'
    '[f]setpts=PTS-STARTPTS[forward];'
    '[b]reverse,trim=start_frame=1,reverse,trim=start_frame=1,reverse,'
    'setpts=PTS-STARTPTS[back];'
    '[forward][back]concat=n=2:v=1:a=0,format=yuv420p[out]'
)
subprocess.run([
    'ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(source),
    '-filter_complex', filters, '-map', '[out]', '-an',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '23',
    '-movflags', '+faststart', '-y', str(target),
], check=True)
print(f'Bucle preparado: {target.relative_to(ROOT)}')
