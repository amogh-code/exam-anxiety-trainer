# Exam Anxiety Trainer

**Have your worst exam here.** Ring the bell, sit in a 3D exam hall, and find out which pressure really costs you marks: the clock, being watched, rivals, high stakes or noise.

**Live: https://amogh-code.github.io/exam-anxiety-trainer/** · [the hall](https://amogh-code.github.io/exam-anxiety-trainer/play.html) · [product](https://amogh-code.github.io/exam-anxiety-trainer/product.html) · [about](https://amogh-code.github.io/exam-anxiety-trainer/about.html) · [how it’s made](https://amogh-code.github.io/exam-anxiety-trainer/made.html)

![The hall](shots/hall.jpg)

You answer six quick questions in peace. You guess how you'll do in the worst exam ever. Then you sit it: the lights flicker, the invigilator walks up, the ranks drop, the power goes, the pen dies. Afterwards you see what you feared next to what happened, and a map of how tense each pressure made you against the marks it cost.

It is one visit, not a daily app. Your answers stay in your own browser so the map is still there if you come back, and one button clears them. Nothing is sent anywhere. Sound starts off.

On a laptop: Enter rings the bell, A to D or the arrows answer, M is sound, Esc pauses. On a phone everything is under your thumb, upright or on its side.

## The pages

- **`index.html`** is Home: a hall ticket whose stub tears off.
- **`product.html`** is an identity parade of five pressures, then real pictures of the visit.
- **`about.html`** is why it exists, its own marksheet, and what it can't do.
- **`made.html`** is the live hall on a switchboard, the real sum on two rows of bubbles, the bell taken apart, the checks, the trade-offs and the sources.
- **`play.html`** is the exam hall and your map. `play.html#clock` (or `#eyes`, `#rivals`, `#stakes`, `#racket`) opens one pressure.

`how.html` only sends old links on. The four pages share one menu, an answer slip with four bubbles, and are put together from `pages/` by `tools/pages.py`.

## How it works

- **`src/engine.js`** compares your answers in peace with your answers under each pressure. It is a small Bayesian model with a floor for lucky guesses and an allowance for practice, sampled with elliptical slice sampling. No libraries.
- **`src/questions.js`** makes the questions fresh each time. The wrong options are slips people really make, such as a lost carry.
- **The clock** follows the Montreal Imaging Stress Task: 10% less than your own calm pace, tighter after three right in a row, looser after three wrong.
- **`src/hall.js`** draws the hall with three.js. The light was worked out beforehand in Blender Cycles, once for the sun and once for tube lights, and the page mixes the two. That is how the power can go out. The Blender scripts are in `light/`.
- **`src/people.js`** turns 55 students and one invigilator on a lathe.
- **`src/sound.js`** plays a few CC0 recordings and works out the rest. The bell uses the notes a round metal plate really rings at.
- If 3D can't start, the same visit runs on a flat painted wall.

No AI service is used.

## Does it measure anything?

**On real people.** 17 people judged words, sometimes calmly and sometimes in a hurry, about 950 times each way (Wagenmakers, Ratcliff, Gomez and McKoon, 2008). With that many answers the true cost of hurrying is known for each person, so the engine can be given a few and marked on the rest. Half the people were used to set it up. These are the other 8, whose true cost averaged 11.1 marks in 100.

| Answers given to it | True cost inside its 80% range | Off by | Off by, if you just subtract |
|---|---|---|---|
| 14 calm, 8 hurried | 74% | 6.4 marks | 11.4 marks |
| 40 calm, 24 hurried | 74% | 4.8 marks | 6.5 marks |
| 200 calm, 200 hurried | 79% | 2.2 marks | 2.5 marks |

**On made-up students** who sat the full visit, 150 of each kind:

| What one pressure really did | True cost inside its 80% range | Named the right pressure of five |
|---|---|---|
| Nothing | 95% | |
| A small cost | 95% | 33% |
| A middling cost, about 19 marks | 74% | 53% |
| A big cost | 38% | 71% |

Guessing would name the right one 20% of the time.

## Where it falls short

- One sitting is a hint, not a verdict. Big costs usually show up smaller than they are.
- The real data is a word task, not an exam, and only tests hurrying. The other four pressures have been checked on made-up students only.
- Nobody has tested whether this helps in a real exam. It isn't treatment.
- It has been played in Chrome at laptop and phone sizes. It has not been tried in Safari.
- Calming down after the breathing may just be time passing.

## Run it

```
python3 -m http.server     # then open http://localhost:8000
npm run build              # after a change: puts the pages together and stamps a version on every script and style
npm install && npm test    # the engine and question tests
node check/pretend.mjs     # the made-up students
```

The pictures on the pages come from `tools/pictures.mjs`, which plays a real visit and photographs it. `check/real.py` fetches the published answers and `check/real.mjs` scores the engine on them.

## Credits

Sounds, all CC0 from Freesound: exam room [708407](https://freesound.org/s/708407/), ceiling fan in Mumbai [327449](https://freesound.org/s/327449/), slow walk [661639](https://freesound.org/s/661639/), chalk [264944](https://freesound.org/s/264944/), page [382230](https://freesound.org/s/382230/), pencil [320151](https://freesound.org/s/320151/), chair [173940](https://freesound.org/s/173940/), cough [432380](https://freesound.org/s/432380/), throat [197728](https://freesound.org/s/197728/).

Fonts: Khand by the Indian Type Foundry and STIX Two Text, both under the SIL Open Font License. 3D library: three.js, MIT.

If exams ever feel like too much, Tele-MANAS in India is free, day and night: 14416.

MIT licence. Built by [Amogh Sai Krishnan](https://amogh-code.github.io/).
