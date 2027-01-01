# alexwang-engineering.github.io

[![Check and deploy site](https://github.com/alexwang-engineering/alexwang-engineering.github.io/actions/workflows/pages.yml/badge.svg)](https://github.com/alexwang-engineering/alexwang-engineering.github.io/actions)

Personal website of Alex Wang: MSc Engineering with Management student at
King's College London and Mechatronics Engineering graduate (Lancaster
University) with two HS2 placements.

**Live site: https://alexwang-engineering.github.io**

Every visitor sees the site for the first time, so each part says plainly what
it is, and everything shown is real: real roles, real coursework, and real
screenshots of software I have built.

![The first screen: "From HS2 site work to project controls.", the introduction, the fact list and a Download CV button](docs/readme/first-screen.jpg)

*All pictures on this page are screenshots of this repository's pages at 1440 × 900.*

## The main page

### Who I am and where I am going

The first screen says where I come from and where I am going, with my full
name, the CV as a PDF ([`cv/Alex_Wang_CV.pdf`](cv/Alex_Wang_CV.pdf)) in the
header and a short fact list. The headline rises in when the page opens.

Below it, my programme from 2023 to 2027 as a timeline: the degree at
Lancaster, the two HS2 placements, the MSc at King's and the graduate role I am
working towards, with a line for today. The bars draw themselves in, and a
slider lets a visitor drag through time and read what I was doing in any month.

![My programme, 2023 to 2027, dragged to Sep 2025: the Lancaster degree and the Bromford Intermediate Shaft placement are highlighted and the line reads what I was doing then](docs/readme/programme.jpg)

### How I work on a project

Nine pieces of evidence, each something I have actually done and where:
planning the work, tracking progress, controlling cost, managing risk and
safety, leading a team, setting requirements, checking work against the
contract, briefing the workforce and building controls tools. A recruiter picks
the role they are hiring for (project management, project controls,
commercial / QS or site engineering); the evidence that fits comes forward and a
bar shows how much of it fits.

![How I work on a project with "Project controls" picked: five of the nine pieces of evidence come forward and the bar reads "5 of 9 pieces of evidence fit project controls"](docs/readme/how-i-work.jpg)

### Site experience and King's

The two HS2 roles with what I did on each, then the MSc: the group project I
managed, my systems-engineering coursework, and my individual project on King's
estates maintenance.

![Site experience: Junior Engineer at Bromford Intermediate Shaft and Junior Quantity Surveyor, with what each involved](docs/readme/site-experience.jpg)

![At King's: why I chose Engineering with Management, the ReLoop UK group proposal, the storage and order subsystem coursework and the individual project](docs/readme/at-kings.jpg)

My Lancaster degree follows King's, so both degrees sit together before the software.

### Software I've built

Each project is a full-width band in a colour taken from its own screenshot,
with a short explanation, the real screenshot and links to try it and to read
the code. The screenshots drift slightly as the page scrolls. The Project
Controls Dashboard comes first because it grew out of my HS2 placements.

![Project Controls Dashboard: the weekly position page with an Amber delivery-confidence rating and the evidence panel](docs/readme/project-controls-dashboard.jpg)

![Project M: a tag-based school learning platform, shown with the repository's synthetic demo data](docs/readme/project-m.jpg)

![Lecture Notes: a Mac app that records a lecture and turns it into notes sorted slide by slide](docs/readme/project-lecture-notes.jpg)

![NotchScript: a teleprompter that opens out of the MacBook notch, shown in four stages from the bare notch to three lines of the script](docs/readme/project-notchscript.jpg)

![Calorie Snap: three phone screens, Today, a food sheet with the front-of-pack label, and the month calendar](docs/readme/project-calorie-snap.jpg)

![ToolRadar: the radar of developer tools by category and the ranked list](docs/readme/project-toolradar.jpg)

Below the projects, a strip of three pictures leads to the Outside study page.

![Outside study strip: the Nebula music player, the Tonight video player and The Sacred Tree, with a button to see all five](docs/readme/outside-strip.jpg)

The page ends with how to contact me, with a Copy button for the email address.
A mistyped link shows a 404 page in the same style with links back in.

## Outside study

A second page, [`creative.html`](https://alexwang-engineering.github.io/creative.html),
holds things I make for fun, outside my degree, each in its own colour band.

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

On a phone the layout becomes one column and the section links sit in one
row under the name. After a role is picked, the evidence that does not fit
folds behind a "Show the other" button.

## How it works

- Two static pages, `index.html` and `creative.html`, with no build step.
- The footer has a Copy button for the email address, and the page prints as a
  plain black-on-white copy without the controls.
- The Today line on the programme follows the visitor's date.
- The Bricolage Grotesque and Figtree fonts are served from this repository
  (`fonts/`), so the two main pages load no third-party fonts. The two 3D pages use Google Fonts for their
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
- Motion is switched off for visitors who ask their system for reduced motion.
- On every push to `main`, GitHub Actions validates the HTML, checks that every
  image a page points at exists (`tools/check-images.mjs`), runs an
  accessibility check at phone and desktop widths (`tools/check-a11y.mjs`), and
  then deploys the site to GitHub Pages.
