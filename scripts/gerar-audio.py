"""Gera o áudio de um módulo do curso, a duas vozes, a partir de audio/<módulo>.txt.

    python scripts/gerar-audio.py m1 --vozes tiny-voca-pt-pt-2.1.1.pt

Escreve public/audio/<módulo>.mp3 e o texto que se lê no site. Ver o README para instalar as vozes.
"""
import argparse
import os
from pathlib import Path
import re
import subprocess

os.environ['TINY_VOCA_FRONTEND'] = 'pt'
import numpy as np
from tiny_voca.infer import load_model, sentences, speak_text

ROOT = Path(__file__).resolve().parent.parent
VOICES = {'A': 'F07', 'B': 'M02'}
SENTENCE, TURN, SECTION = 0.22, 0.35, 1.0  # pausas, em segundos
LEVEL = 0.07  # volume médio de cada fala, para as duas vozes soarem iguais
# Como se diz, quando a escrita engana a voz. O texto do site fica com a grafia certa.
SAY = {
    'Bert': 'Bérte', 'Hellinger': 'Hélinguer', 'Gunthard': 'Gúntard', 'Weber': 'Véber', 'Virginia': 'Virgínia',
    'Potsdam': 'Pótesdame', 'site': 'saite', 'quiz': 'kuíz',
    'Rupert': 'Rúperte', 'Sheldrake': 'Xéldreique', 'SNS': 'ésse éne ésse',
    'avança, para': 'avança, pára', 'terapeuta para,': 'terapeuta pára,',
}


def spoken(text):
    for word, sound in SAY.items():
        text = re.sub(rf'\b{re.escape(word)}(?!\w)', sound, text)
    return text


def trim(wave, rate):
    """Tira o silêncio das pontas: as pausas são as nossas."""
    loud = np.flatnonzero(np.abs(wave) > 0.004)
    edge = int(0.04 * rate)
    return wave[max(0, loud[0] - edge):loud[-1] + edge]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('modulo')
    parser.add_argument('--vozes', type=Path, required=True)
    parser.add_argument('--ritmo', type=float, default=1.25)
    args = parser.parse_args()
    lines = [l for l in (ROOT / f'audio/{args.modulo}.txt').read_text('utf-8').splitlines() if l and not l.startswith('#')]
    model = load_model(args.vozes)
    rate = model.config.sample_rate
    parts, pause = [], 0.5
    for number, line in enumerate(lines):
        if line == '...':
            pause = SECTION
            continue
        voice, text = VOICES[line[0]], line[3:]
        for sentence in sentences(spoken(text)):
            wave, _ = speak_text(model, sentence, voice, args.ritmo, seed=number)
            wave = trim(wave.numpy(), rate)
            wave = wave * LEVEL / np.sqrt(np.mean(wave ** 2))
            parts += [np.zeros(int(pause * rate), np.float32), wave.astype(np.float32)]
            pause = SENTENCE
        pause = TURN
    sound = np.concatenate([*parts, np.zeros(rate, np.float32)])
    out = ROOT / 'public/audio'
    out.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-b:a', '64k', str(out / f'{args.modulo}.mp3')],
                   input=sound.tobytes(), check=True)
    (out / f'{args.modulo}.txt').write_text('\n'.join(l[3:] for l in lines if l != '...') + '\n', 'utf-8')
    print(f'{len(sound) / rate / 60:.1f} minutos')


if __name__ == '__main__':
    main()
