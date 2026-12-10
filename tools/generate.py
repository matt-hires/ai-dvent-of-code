#!/usr/bin/env python3
"""Writes docs/puzzles.js: titles, texts and hints of the 24 doors.

Every door is an interactive game (see the GAMES object in docs/app.js). Each browser gets its
own random seed, so every player has their own board, code or machine, and the solution is
checked inside the page. There is no text answer that could be pasted into an AI.

The game and its difficulty are configured with data attributes on the
<div class="interactive" data-kind="..."> element in each puzzle text.

Run:  python3 tools/generate.py
"""
import json
from pathlib import Path

PUZZLES = []


def door(day, title, difficulty, kind, body, hint, **params):
    attrs = "".join(f' data-{k}="{v}"' for k, v in params.items())
    widget = f'<div class="interactive" data-kind="{kind}"{attrs}></div>'
    PUZZLES.append(dict(day=day, title=title, difficulty=difficulty, interactive=kind,
                        body=body.strip() + "\n" + widget, hint=hint))


door(1, "Fairy Light Warm-up", 1, "lightsout", """
<p>Welcome to the North Pole! The elves are testing a tiny 3&times;3 string of fairy lights. Pressing a
bulb toggles <b>that bulb and its direct neighbours</b> above, below, left and right.</p>
<p><b>Turn all lights off.</b> <i>Reset</i> brings back your starting board.</p>
""", "Pressing the same bulb twice cancels out, so every bulb needs to be pressed at most once. The order doesn't matter.",
     n=3)

door(2, "The Little Ornament Lock", 1, "mastermind", """
<p>The cookie cupboard is locked with a small ornament lock: <b>three</b> slots, each holding one of
<b>four</b> coloured baubles. Colours may repeat.</p>
<p>Click a slot to cycle through the colours, then try the combination. The lock answers with
<b>★</b> for every bauble with the right colour in the right slot, and <b>☆</b> for every further bauble
whose colour is in the combination but in another slot. You have <b>8</b> attempts, then the lock
jams and gets a new combination.</p>
""", "Try a single colour in all three slots first. The number of stars tells you how often that colour appears.",
     slots=3, colors=4, tries=8)

door(3, "How Many Cookies?", 1, "higherlower", """
<p>Elf Pip baked a huge batch of cookies and challenges you to guess how many there are: somewhere
between 1 and 1000. After every guess Pip tells you whether the real number is higher or lower.</p>
<p>You have <b>10</b> guesses. Then Pip bakes a new batch.</p>
""", "Always guess the middle of the range that is still possible. Every guess halves it, and 2^10 = 1024.",
     max=1000, tries=10)

door(4, "Snowed In", 1, "fogmaze", """
<p>Heavy snowfall overnight. You (<b>🧝</b>) can only see the tiles right next to you. Find the door
of the workshop (<b>🚪</b>).</p>
<p>Move with the <b>arrow keys</b>, <b>WASD</b> or the buttons below.</p>
""", "Follow one wall with your hand and never let go. In a maze without loops that always leads to the exit.",
     size="tiny")

door(5, "The Heavy Present", 2, "scale", """
<p>Nine presents look exactly the same, but one of them hides a lump of lead and is a bit
<b>heavier</b> than the others.</p>
<p>You may use the balance scale only <b>twice</b>. Click a present to put it on the left pan, click
again for the right pan, once more to take it off. Then name the heavy one. A wrong guess makes the
elves reshuffle the presents.</p>
""", "Split the nine presents into three groups of three. One weighing tells you which group it is in.",
     n=9, weighings=2, mode="heavy")

door(6, "Cocoa Pipes", 2, "pipes", """
<p>The small cocoa pipeline in the kitchen fell apart. Click a pipe segment to rotate it by 90&deg;.
Get the cocoa flowing from the tap (<b>☕</b>) through <b>every</b> segment, with no open pipe ends.
Segments the cocoa already reaches are highlighted.</p>
""", "Start in the corners: a segment there can only point inwards.",
     n=4)

door(7, "The Toy Encoder", 2, "blackbox", """
<p>The elves encode the four-digit serial numbers of the toys with a little machine. You can feed it
any four-digit number and see the result, <b>6</b> times. It refuses to encode the target number
itself. The machine does the same simple thing to every digit.</p>
<p><b>What does your machine output for the target number?</b> You get 3 guesses, then the machine is
rewired.</p>
""", "Encode 0000 first. Then a number with a single 1 in it.",
     mode="easy")

door(8, "The Gift Shelf", 2, "slide", """
<p>The presents on the shelf got mixed up. There is one free spot; click a present next to it to
slide it over. Sort the presents so that they read <b>1 to 8</b> row by row, with the free spot in
the bottom right corner.</p>
""", "Solve the top row first, then the rest. For the last few tiles, rotate a small loop of three around the gap.",
     n=3)

door(9, "Jingle Bells", 2, "simon", """
<p>The elf choir needs a new bell ringer. The bells play a melody, one more note every round.
Repeat it by clicking the bells. Make it to <b>6</b> notes. One wrong bell, and the choir writes
a new melody.</p>
""", "Say the notes out loud as they play, or give them names. It is easier to remember words than colours.",
     len=6, speed=650)

door(10, "The Junior Inspector", 3, "rule", """
<p>A junior inspector checks the serial numbers (1 to 999) of the toys leaving the workshop. Some
pass, others are rejected, according to a <b>secret rule</b>: one simple property, such as
divisibility, a digit or size. Every player's inspector has a different rule.</p>
<p>Show the inspector up to <b>12</b> numbers of your choice. Then predict for six new numbers whether
they pass. All six must be right, otherwise a new inspector with a new rule arrives.</p>
""", "Test numbers that differ in only one property, e.g. 120 and 121, or 300 and 700.",
     mode="easy")

door(11, "Scrambled Script", 3, "parsons", """
<p>The elf who writes the toy-counting scripts sneezed on the printout and the lines flew all over the
workshop. Put the fragments back into the right order: click a fragment to append it to your
program, use <b>↑ ↓</b> (or drag and drop) to reorder and <b>✕</b> to put it back.</p>
<p>The indentation is already printed on the fragments. Press <b>Run</b> to execute your program. It
must print exactly the goal value. Every player's fragments contain different numbers.</p>
""", "Variables must be set before they are used, and the print belongs after the loop has finished.")

door(13, "The Big Gift Shelf", 4, "slide", """
<p>The big shelf in the warehouse has 15 presents and one free spot. Slide them back into order,
<b>1 to 15</b> row by row, with the free spot in the bottom right corner.</p>
""", "Solve the top row, then the second row. Then solve the remaining 2&times;4 block column by column from the left.",
     n=4)

door(14, "Coal in the Snow", 3, "mines", """
<p>The naughty list was long this year, so somebody hid <b>10</b> lumps of coal under the snow in the
yard. Clear all the snow without digging up any coal. A cleared tile shows how many of its eight
neighbours hide coal.</p>
<p>Left-click to clear, right-click (or <i>Flag mode</i>) to mark coal. Your first tile is always
safe. Digging up coal refills the field.</p>
""", "A 1 next to exactly one hidden tile means that tile is coal. A number whose coal is all flagged means the rest of its neighbours are safe.",
     w=8, h=8, m=10)

door(16, "The Coal Field", 4, "mines", """
<p>Behind the stables there is a much bigger field: 12&times;10 tiles with <b>20</b> lumps of coal.
Same rules as on day 14.</p>
""", "Look at pairs of neighbouring numbers along an edge (like 1-2-1 or 1-1). The difference between their neighbourhoods often tells you exactly where the coal is.",
     w=12, h=10, m=20)

door(19, "Carol Concert", 4, "simon", """
<p>The big Christmas carol concert! The bells play faster now, and the melody grows to <b>10</b>
notes. One wrong bell, and the choir writes a new melody.</p>
""", "Group the notes in chunks of three or four, like a phone number.",
     len=10, speed=450)

door(23, "Elf Payroll", 5, "parsons", """
<p>The script that computes how many elves are needed to hand out the gifts is in pieces again, and
this time it's worse: the indentation is gone, and the intern mixed in <b>three fragments that don't
belong</b> to the program at all.</p>
<p>Build the program from the fragments, set the indentation with <b>⇤ ⇥</b>, and run it. It must print
exactly the goal value. The starting number of gifts (<b>🎁</b>) is a secret that only the program
knows. You have <b>10</b> runs, then the elves scramble everything with a new secret.</p>
""", "The loop body has a counter and an if/else that shrinks the gifts. Among similar-looking fragments only one variant leads to the goal; you can tell from the output which one you used.",
     mode="hard")

# Doors whose widget is already part of the text.

def raw(day, title, difficulty, kind, body, hint):
    PUZZLES.append(dict(day=day, title=title, difficulty=difficulty, interactive=kind, body=body.strip(), hint=hint))

raw(12, 'The Fake Present', 3, 'scale', """
<p>Twelve presents look exactly the same, but one of them is a fake: it is either a bit
<b>heavier</b> or a bit <b>lighter</b> than the others. Nobody knows which.</p>
<p>You may use the old balance scale <b>three times</b>. Click a present to put it on the left pan,
click again for the right pan, once more to take it off. Then name the fake and say whether it is
heavier or lighter. Every player's fake is different, and a wrong accusation makes the elves
reshuffle the presents.</p>
<div class="interactive" data-kind="scale"></div>
""", 'Start with four presents on each side. Whatever the scale says, you can then narrow it down to at most three candidates, and you still know whether the fake must be heavier or lighter for some of them.')

raw(15, 'Lost in the Blizzard', 3, 'fogmaze', """
<p>A blizzard hit the workshop yard and you can barely see your own boots. You (<b>🧝</b>) can only
see the tiles right next to you. Somewhere in this maze is the warm workshop door (<b>🚪</b>).</p>
<p>Move with the <b>arrow keys</b>, <b>WASD</b> or the buttons below. Every player gets their own maze.</p>
<div class="interactive" data-kind="fogmaze" data-size="small"></div>
""", 'Keep one hand on the wall: if you always follow the wall on your right side, you will eventually reach the door in a maze like this.')

raw(17, 'Frozen Pipes', 4, 'pipes', """
<p>The hot cocoa pipeline froze overnight and the elves took it apart. Click a pipe segment to
rotate it by 90&deg;. Get the cocoa flowing from the tap (<b>☕</b>) through <b>every</b> segment,
with no open pipe ends anywhere. Segments that cocoa already reaches are highlighted.</p>
<p>Every player's pipeline is different.</p>
<div class="interactive" data-kind="pipes"></div>
""", 'Start at the edges and corners: a segment there can only point in a few directions without leaking out of the grid. Straight pieces next to a border have exactly one valid orientation.')

raw(18, 'The Ornament Lock', 4, 'mastermind', """
<p>The door to the gift vault is secured with an ornament lock: four slots, each holding one of six
coloured baubles. Colours may repeat. Every player's lock has its own secret combination.</p>
<p>Click a slot to cycle through the colours, then try the combination. The lock answers with
<b>★</b> for every bauble that has the right colour in the right slot, and <b>☆</b> for every
further bauble whose colour appears in the combination but in another slot. The symbols are sorted,
so they don't tell you which slot they belong to.</p>
<p>After <b>10</b> wrong attempts the lock jams and the elves set a new combination.</p>
<div class="interactive" data-kind="mastermind"></div>
""", 'Start with guesses that use only one or two colours, e.g. two reds and two greens, to find out which colours are in the code at all.')

raw(20, 'Tangled Fairy Lights', 4, 'lightsout', """
<p>The fairy lights on the big window are wired in a 5&times;5 grid, and the wiring is a mess:
pressing a bulb toggles <b>that bulb and its direct neighbours</b> above, below, left and right
(on becomes off, off becomes on).</p>
<p>Turn <b>all</b> lights off. Your board is scrambled just for you. <i>Reset</i> brings back
your original board.</p>
<div class="interactive" data-kind="lightsout"></div>
""", 'Light chasing: press every bulb in row 2 that sits below a lit bulb in row 1, then do the same for rows 3, 4 and 5. Only the bottom row stays lit. Which top-row presses fix a given bottom-row pattern is something you can work out once and then reuse.')

raw(21, 'The Quality Inspector', 5, 'rule', """
<p>Inspector Elf checks the serial numbers (1 to 999) of all toys leaving the workshop. Some
numbers pass, others are rejected, according to a <b>secret rule</b>. Every player's inspector uses
a different rule. It is either one simple property (divisibility, a digit, size, ...) or two of them that must <b>both</b> hold.</p>
<p>You may show the inspector up to <b>15</b> serial numbers of your choice. Then you get eight new
numbers and must predict for each one whether it passes. All eight must be right. If not, the
inspector is replaced by a new one with a new rule.</p>
<div class="interactive" data-kind="rule"></div>
""", 'Test numbers that differ in only one property at a time, e.g. 120 and 121, or 300 and 700. Look at both the numbers that pass and the ones that fail.')

raw(22, 'The Elf Encoder', 5, 'blackbox', """
<p>The elves encrypt the four-digit PIN codes of the toy safes with a little machine. You can feed it
any four-digit number and it shows the encoded result, but it only has power for <b>5</b> runs.
It refuses to encode the target number itself.</p>
<p>The machine works digit by digit and does the same simple thing to every number, but every
player's machine is configured differently.</p>
<p><b>What does your machine output for the target number shown below?</b> You get 3 guesses.
After that, or when the power runs out without a correct answer, the elves rewire the machine.</p>
<div class="interactive" data-kind="blackbox"></div>
""", 'Feed it very simple numbers first, like 0000 and 1000. Check whether the digits stay in place and what happens to a single digit.')

raw(24, 'Christmas Eve Blizzard', 5, 'fogmaze', """
<p>It's Christmas Eve and the worst blizzard of the century hits the North Pole. Three presents
(<b>🎁</b>) fell off the sleigh somewhere in the snowy maze. Find all three, then get to the sleigh
(<b>🛷</b>). The sleigh won't take off until all presents are back on board.</p>
<p>Again you can only see the tiles right next to you. Move with the <b>arrow keys</b>,
<b>WASD</b> or the buttons below. The maze is bigger this time and it has loops, so following one
wall won't always get you everywhere. Every player gets their own maze. Merry Christmas! 🎄</p>
<div class="interactive" data-kind="fogmaze" data-size="large"></div>
""", 'Explore systematically: at every junction, remember which ways you have already tried. The tiles you have seen stay visible, so the map you uncover is your notebook.')

PUZZLES.sort(key=lambda p: p["day"])
assert [p["day"] for p in PUZZLES] == list(range(1, 25)), [p["day"] for p in PUZZLES]

root = Path(__file__).resolve().parent.parent
js = ("// Generated by tools/generate.py. Do not edit by hand.\n"
      f"window.MVOC_SALT = {json.dumps('matt-vent-of-code-2026')};\n"
      f"window.MVOC_PUZZLES = {json.dumps(PUZZLES, indent=1, ensure_ascii=False)};\n")
(root / "docs" / "puzzles.js").write_text(js, encoding="utf-8")
print(f"wrote {len(PUZZLES)} puzzles")
