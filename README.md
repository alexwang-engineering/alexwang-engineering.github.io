# alexwang-engineering.github.io

[![Check and deploy site](https://github.com/alexwang-engineering/alexwang-engineering.github.io/actions/workflows/pages.yml/badge.svg)](https://github.com/alexwang-engineering/alexwang-engineering.github.io/actions)

Personal website of Alex Wang: MSc Engineering with Management student at
King's College London and Mechatronics Engineering graduate (Lancaster
University) with two HS2 placements.

**Live site: https://alexwang-engineering.github.io**

Every visitor sees the site for the first time, so each part says plainly what
it is, and everything shown is real: real roles, real coursework, and real
screenshots of software I have built.

![The first screen: "Alex Wang", with "Jinglong (Alex) Wang" and a Download CV (PDF) link under the name, then "I've seen HS2 from both the site and the commercial side. Now I'm studying Engineering with Management at King's College London.", with LinkedIn, email, GitHub and Outside study buttons](docs/readme/first-screen.jpg)

*All pictures on this page are screenshots of the live site at 1440 × 900.*

## The main page

### Who I am and where I am going

Under the name, my full name and a link to download my CV as a PDF
([`cv/Alex_Wang_CV.pdf`](cv/Alex_Wang_CV.pdf)). Under the introduction, a short fact list (based in, studying, site
experience, status) and a timeline of my programme so far: the degree at
Lancaster, the two HS2 placements, the MSc at King's and the graduate role I am
working towards.

![The introduction with the fact list, and "My programme so far": a timeline from the Lancaster BEng through two HS2 placements to the King's MSc and a 2027 graduate role](docs/readme/hero-and-programme.jpg)

### How I work on a project

Six things a project needs, each matched with something I have actually done
and where: planning the work, tracking progress, measuring and controlling cost,
managing risk and safety, leading a team, and setting requirements.

![How I work on a project: plan the work, track progress, measure and control cost, manage risk and safety, lead and coordinate a team, set requirements and measures, each with the evidence and where it came from](docs/readme/how-i-work.jpg)

### Site experience and King's

The two HS2 roles with what I did on each, then the MSc: the group project I
managed, my systems-engineering coursework, and my individual project on King's
estates maintenance.

![Site experience: Junior Engineer at Bromford Intermediate Shaft and Junior Quantity Surveyor, with what each involved](docs/readme/site-experience.jpg)

![At King's: why I chose Engineering with Management, the ReLoop UK group proposal, the storage and order subsystem coursework and the individual project](docs/readme/at-kings.jpg)

### Things I've built

Each project has a short explanation, a real screenshot and links to try it
and to read the code. The Project Controls Dashboard comes first because it
grew out of my HS2 placements.

![Project Controls Dashboard: the weekly position page with an Amber delivery-confidence rating and the evidence panel](docs/readme/project-controls-dashboard.jpg)

![Lecture Notes: a Mac app that records a lecture and turns it into notes sorted slide by slide](docs/readme/project-lecture-notes.jpg)

![NotchScript: a teleprompter that opens out of the MacBook notch, shown in four stages from the bare notch to three lines of the script](docs/readme/project-notchscript.jpg)

![Calorie Snap: three phone screens, Today, a food sheet with the front-of-pack label, and the month calendar](docs/readme/project-calorie-snap.jpg)

![ToolRadar: the radar of developer tools by category and the ranked list](docs/readme/project-toolradar.jpg)

Below the projects, a line points to the Nebula music player on the Outside
study page. The page ends with my Lancaster degree and how to contact me.
A mistyped link shows a 404 page in the same style with links back in.

## Outside study

A second page, [`creative.html`](https://alexwang-engineering.github.io/creative.html),
holds things I make for fun, outside my degree.

![Outside study: "Things I make for fun. None of this is coursework."](docs/readme/creative-first-screen.jpg)

![Nebula music player: a galaxy of light that moves with the song, the sample track list and lyrics, with buttons to switch looks, open the real player and view the code](docs/readme/creative-nebula.jpg)

![Tonight: a Mac video player for the evening, with screenshots of its start screen and its playing screen](docs/readme/creative-tonight.jpg)

![The Sacred Tree: a 3D shrine scene in the browser, a large tree on a hilltop with a red gate](docs/readme/creative-sacred-tree.jpg)

![YT Sofa Remote: two phone screenshots of a remote control for YouTube playing on the Mac](docs/readme/creative-sofa-remote.jpg)

![Tiger I game asset: a 3D tank model in a viewer built with Three.js](docs/readme/creative-tiger.jpg)

The Sacred Tree and the Tiger I viewer are real 3D pages in this repository
(`shenmu/` and `tiger/`) that open from their buttons.

## On a phone

<img src="docs/readme/phone.jpg" width="300" alt="The first screen on a phone: the name, the introduction and the buttons in one column">

On a phone the layout becomes one column.

## How it works

- Two static pages, `index.html` and `creative.html`, with no build step.
- The Geist font is served from this repository (`fonts/`), so the two main
  pages load no third-party fonts. The two 3D pages use Google Fonts for their
  titles.
- The 3D pages bundle their own copy of three.js (`shenmu/vendor/`,
  `tiger/vendor/`) instead of loading it from a CDN.
- Screenshots of projects are in `img/`; album covers in the YT Sofa Remote
  pictures are blurred because they belong to the artists. Each one is served
  as WebP with the JPEG as a fallback, which halves what the two pages download
  (about 0.8 MB instead of 1.8 MB with every picture loaded). Phones with a
  pixel ratio up to about 2 get a 720-pixel-wide WebP (`-720.webp`, phone
  screenshots `-400.webp`) through `srcset` and `sizes`, about half the bytes
  again; sharper screens and desktops still get the full-size file.
- Each content page has share-card tags (title, description and a screenshot), and
  `sitemap.xml` lists the site's pages and the apps served under this address.
- Every screenshot has a link to its full size, both pages print black on white,
  and the address of each project can be copied from the # beside its name.
- The 404 page suggests a link when a mistyped address contains the name of
  something on the site.
- On every push to `main`, GitHub Actions runs the checks below and then deploys
  only the site itself to GitHub Pages.

### The 3D pages

- **The Sacred Tree** is in English and Chinese. It starts in the browser's
  language (`?lang=en` or `?lang=zh` chooses one). `?season=0..3&time=0..3`
  opens it in a season, from spring to winter, at a time from dawn to night;
  "Copy a link to this moment" makes such an address. Arrow keys turn the scene,
  + and − zoom, and B rings the bell.
- **Tiger I** starts with a smaller model on a phone. Buttons show each side, and
  the size check lists the difference from the published dimensions.

### Checks

```bash
npm ci --prefix tools
npx --prefix tools playwright install chromium
P="index.html 404.html creative.html shenmu/index.html tiger/index.html"
npx html-validate@9 $P
node tools/check-images.mjs $P
node tools/check-links.mjs $P
node tools/check-a11y.mjs $P
node tools/check-behaviour.mjs
```

`check-links` finds links and sections that do not exist, `check-images` missing
pictures and wrong sizes, `check-a11y` runs axe at a phone and a desktop width,
and `check-behaviour` opens the pages and uses them. Set `CHROME_PATH` to use an
installed browser instead of Playwright's.
