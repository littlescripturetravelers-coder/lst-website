# Little Scripture Travelers — Master Card Maker

Makes trading cards in the website "fade" look, sized for QPMN (2.5 x 3.5 in, square corners).

## Weekly cards (automatic)
    python3 run_week.py print-week-5.pdf
Reads the 9 cards from the weekly printable and writes front + back images to `fade/`.

## Card colors (by character type)
- Blue: heroes · Teal: the four Travelers (guides) · Amber: cautionary tales / kings · Cream-white: heavenly messengers
- Gold-framed: How to Play and Virtue Ladder cards (always included)

## Picture rules
- Characters' faces and bodies are never faded or covered.
- Scenes: shown whole; white rounded corners are filled, edges grow softly outward into the card color.
- Portraits (Travelers, angels): character is cut out of its backdrop and set on the card color with a soft glow.

## Needs
Python 3, poppler-utils (pdfimages), Playwright + Chromium, Pillow, numpy, scipy, opencv, rembg.
