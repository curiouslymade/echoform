# Echoform

Say a phrase, and turn your voice into a waveform for 3D printing.

**Open it:** [echoform.curiouslymade.dev](https://echoform.curiouslymade.dev/)

1. Press **Record** and speak for up to 10 seconds.
2. Choose a style: **Spikes**, **Flare**, **Ribbon**, **Bars** or **Strands**.
3. Press **Order** to get your order code.

The order code is your waveform, written as text. It holds how loud each part of the phrase is, not your voice.

Your recording stays on your device. There is no sign-up, cookie or tracker.

Echoform is one of the small web apps on [curiouslymade.dev](https://curiouslymade.dev/).

## The print

The code that makes the print file is not in this repo. The print is one flat piece, 200 mm wide, up to 60 mm high and 5 mm thick. It needs no supports. The finest detail is 0.8 mm wide, for a 0.4 mm nozzle. Strands are thin lines, so they need a back panel.

## Run it on your computer

You need Node.js 24, Git and [gitleaks](https://github.com/gitleaks/gitleaks).

1. Clone the repo.
2. Run `npm ci`. This also turns on the gitleaks pre-commit hook.
3. Run `npm run dev`, then open the address that it shows.
4. Run `npm test` to run the tests.
5. Run `npm run build` to build the site into `dist/` and check it.

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE). You can read, change and share the code for any purpose that is not commercial. You cannot use it to sell prints. The fonts have the SIL Open Font License.
