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


def door(day, title, difficulty, kind, body, hint, explain=None, **params):
    attrs = "".join(f' data-{k}="{v}"' for k, v in params.items())
    widget = f'<div class="interactive" data-kind="{kind}"{attrs}></div>'
    if explain:  # plain-language explanation for people who don't program
        body = (body.strip() + '\n<details class="explain"><summary>🎄 Not a programmer? Here\'s what this '
                'means</summary>\n' + explain.strip() + "\n</details>")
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

door(3, "git bisect", 1, "bisect", """
<p>Disaster in the toy factory: the build of the toy-control software is red. Commit 1 was still fine,
and the latest commit 1000 is broken. Somewhere in between, one commit broke it, and every commit
after it stays broken.</p>
<p>You may build and test <b>10</b> commits. Then name the <b>first bad commit</b> with
<code>git blame</code>. You get one shot; if you're wrong, someone pushes a fresh batch of broken
commits and you start over.</p>
""", "Always test the commit in the middle of the range that is still possible. Every test halves it, and 2^10 = 1024.",
     max=1000, tries=10,
     explain="""<p>Think of 1000 numbered versions of a recipe, from oldest (1) to newest (1000). Version 1 still
makes good cookies, version 1000 burns them. At some version a mistake crept in, and every later
version still has it.</p>
<p>"Build &amp; test" lets you bake one version of your choice and tells you whether it works
(✅) or not (❌). Use at most 10 tests to find the <b>first</b> broken version, then type its number
into the second box.</p>""")

door(4, "Snowed In", 1, "fogmaze", """
<p>Heavy snowfall overnight. You (<b>🧝</b>) can only see the tiles right next to you. Find the door
of the workshop (<b>🚪</b>).</p>
<p>Move with the <b>arrow keys</b>, <b>WASD</b>, the buttons below or by swiping on the map.</p>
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
Segments the cocoa already reaches are highlighted. (Think of it as a spanning tree that needs
every edge to match up.)</p>
""", "Start in the corners: a segment there can only point inwards.",
     n=4)

door(7, "The Toy Encoder", 2, "blackbox", """
<p>The elves encode the four-digit serial numbers of the toys with a little machine. You can feed it
any four-digit number and see the result, <b>6</b> times. It refuses to encode the target number
itself. The machine does the same simple thing to every digit.</p>
<p><b>What does your machine output for the target number?</b> You get 3 guesses, then the machine is
rewired.</p>
""", "Encode 0000 first. Then a number with a single 1 in it.",
     mode="easy",
     explain="""<p>The machine is a secret code wheel for numbers. You type four digits, it shows four other
digits. Every digit is changed by the same rule (something like "times 3, plus 4, keep only the last
digit"). Try a few inputs, find the rule, and then work out by hand what it would show for the
target number.</p>""")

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
""", "Variables must be set before they are used, and the print belongs after the loop has finished.",
     explain="""<p>The fragments are lines of a little recipe for the computer, written in Python. The computer
reads them from top to bottom. What the lines mean:</p>
<ul>
<li><code>total = 0</code>: put the number 0 into a box called <i>total</i>.</li>
<li><code>for i in range(1, 50 + 1):</code>: repeat the indented lines below it for <i>i</i> = 1, 2, 3, ... up to 50.</li>
<li><code>if i % 5 == 0:</code>: only do the indented line below if <i>i</i> divides by 5 without remainder
(<code>%</code> means "remainder of the division", <code>==</code> means "is equal to").</li>
<li><code>total += i</code>: add <i>i</i> to the box <i>total</i>.</li>
<li><code>print(total)</code>: show what's in the box.</li>
</ul>
<p>Lines that are indented further belong to the line above them. Your numbers may differ, the
idea is the same: add up all numbers that divide evenly, then show the result.</p>""")

door(13, "Disk Defragmenter", 4, "slide", """
<p>Santa's old file server still runs a spinning hard disk, and the gift database is badly fragmented.
The disk has 15 blocks and one free sector. Click a block next to the free sector to move it there.
Defragment the disk: blocks <b>1 to 15</b> in order, row by row, with the free sector at the end.</p>
""", "Solve the top row, then the second row. Then solve the remaining 2&times;4 block column by column from the left.",
     n=4)

door(14, "Coal in the Snow", 3, "mines", """
<p>The naughty list was long this year, so somebody hid <b>10</b> lumps of coal under the snow in the
yard. Clear all the snow without digging up any coal. A cleared tile shows how many of its eight
neighbours hide coal.</p>
<p>Click to clear, right-click or long-press (or <i>Flag mode</i>) to mark coal. Your first tile is always
safe. Digging up coal refills the field.</p>
""", "A 1 next to exactly one hidden tile means that tile is coal. A number whose coal is all flagged means the rest of its neighbours are safe.",
     w=8, h=8, m=10)

door(16, "Bug Hunt", 4, "mines", """
<p>The legacy codebase of the gift-routing service is a 12&times;10 grid of modules, and <b>20</b> of them
contain a nasty bug 🐛. Code-review every bug-free module without opening a buggy one. A reviewed
module shows how many of its eight neighbouring modules contain bugs.</p>
<p>Click to review, right-click or long-press (or <i>Flag mode</i>) to mark a bug. Your first module is always
clean. Open a buggy module and production goes down: the codebase is regenerated.</p>
""", "Look at pairs of neighbouring numbers along an edge (like 1-2-1 or 1-1). The difference between their neighbourhoods often tells you exactly where the bugs are.",
     w=12, h=10, m=20, icon="🐛", name="Bugs", boom="Production is down! The codebase was regenerated. Try again.",
     explain="""<p>This is Minesweeper. Click a square to uncover it. If it shows a number, that many of its eight
surrounding squares hide a bug. Use the numbers to work out where the bugs are, mark them with a flag,
and uncover all the other squares.</p>""")

door(19, "Konami Code", 4, "simon", """
<p>The elves hid a cheat code in the workshop's game console. The console plays an input sequence,
one more input every round. Repeat it with the buttons. Make it to <b>10</b> inputs. One wrong
input and the console generates a new cheat code.</p>
""", "Say the directions out loud as they play, and group them in chunks of three or four.",
     len=10, speed=450, symbols="⬆️ ⬇️ ⬅️ ➡️")

door(23, "Elf Payroll", 5, "parsons", """
<p>The script that computes how many elves are needed to hand out the gifts is in pieces again, and
this time it's worse: the indentation is gone, and the intern mixed in <b>three fragments that don't
belong</b> to the program at all.</p>
<p>Build the program from the fragments, set the indentation with <b>⇤ ⇥</b>, and run it. It must print
exactly the goal value. The starting number of gifts (<b>🎁</b>) is a secret that only the program
knows. You have <b>10</b> runs, then the elves scramble everything with a new secret.</p>
""", "The loop body has a counter and an if/else that shrinks the gifts. Among similar-looking fragments only one variant leads to the goal; you can tell from the output which one you used.",
     mode="hard",
     explain="""<p>Like day 11, these are lines of a small computer recipe, but now you also decide how far each line
is indented (indented lines belong to the line above them), and three lines are fakes. In plain words,
the program should do this:</p>
<ol>
<li>Start with the secret number of gifts (<code>gifts = 🎁</code>) and zero elves (<code>elves = 0</code>).</li>
<li>As long as there are gifts left (<code>while gifts &gt; 0:</code>), repeat the next steps:</li>
<li>one more elf goes out (<code>elves += 1</code>),</li>
<li>if the number of gifts is even (<code>if gifts % 2 == 0:</code>), half of them are delivered
(<code>gifts = gifts // 2</code>, <code>//</code> means "divide"),</li>
<li>otherwise (<code>else:</code>) a few gifts are delivered (<code>gifts = gifts - ...</code>).</li>
<li>At the end, show the number of elves (<code>print(elves)</code>).</li>
</ol>
<p>Steps 3 to 5 are inside the loop, and the "half"/"a few" lines are inside the if/else. Which of the
look-alike lines is the right one? Try and compare the output with the goal.</p>""")

# Doors whose widget is already part of the text.

def raw(day, title, difficulty, kind, body, hint):
    PUZZLES.append(dict(day=day, title=title, difficulty=difficulty, interactive=kind, body=body.strip(), hint=hint))

door(12, "The Flaky Server", 3, "scale", """
<p>Twelve servers handle the wish-list API. One of them is misconfigured and answers a little
<b>slower</b> or a little <b>faster</b> than the others (it skips the cache, or it skips the
validation, nobody knows). Monitoring is down.</p>
<p>You can run <b>three</b> load tests. In each one you send traffic to a left and a right group of
servers and compare the total response time of both groups. Click a server once for the left
group, again for the right group, once more to take it out. Then name the odd server and whether
it's slower or faster. A wrong guess and ops redeploys everything with a new broken server.</p>
""", "Put four servers in each group. Whatever the result, you can narrow it down to three candidates and still know for some of them whether they would have to be slower or faster.",
     item="srv-", cmp="is slower", hl="is slower|is faster",
     explain="""<p>It's the classic "find the odd coin with a balance scale" puzzle in disguise. The twelve servers
are twelve coins, the load test is the balance: it tells you whether the left group, the right group or
neither is "heavier" (slower). One server is either slower or faster than the rest, and you have three
weighings to find it and say which.</p>""")

raw(15, 'Lost in the Blizzard', 3, 'fogmaze', """
<p>A blizzard hit the workshop yard and you can barely see your own boots. You (<b>🧝</b>) can only
see the tiles right next to you. Somewhere in this maze is the warm workshop door (<b>🚪</b>).</p>
<p>Move with the <b>arrow keys</b>, <b>WASD</b>, the buttons below or by swiping on the map. Every player gets their own maze.</p>
<div class="interactive" data-kind="fogmaze" data-size="small"></div>
""", 'Keep one hand on the wall: if you always follow the wall on your right side, you will eventually reach the door in a maze like this.')

door(17, "Data Pipeline", 4, "pipes", """
<p>The ETL pipeline that moves wish lists from the database (<b>☕</b> marks the source) to the
workshop crashed, and somebody rotated all the connectors in the diagram. Click a segment to rotate it
by 90&deg;. Get the data flowing through <b>every</b> segment with no open ends (no data leaks!).
Segments that already receive data are highlighted.</p>
""", "Start at the edges and corners: a segment there can only point in a few directions without leaking out of the grid. Straight pieces next to a border have exactly one valid orientation.")

door(18, "Commit Hash Collision", 4, "mastermind", """
<p>The release tag of Santa's sleigh firmware points to a commit, but the hash got truncated to four
hex characters and nobody remembers it. The characters are <code>a</code> to <code>f</code>, and
characters may repeat.</p>
<p>Click a slot to cycle through the characters, then try the hash. You get <b>★</b> for every
character in the right position, and <b>☆</b> for every further character that is in the hash but in
another position. After <b>10</b> wrong attempts the repository gets force-pushed and the hash changes.</p>
""", "Start with hashes made of only one or two characters, e.g. aabb, to find out which characters are in it at all.",
     symbols="a b c d e f",
     explain="""<p>A "hash" here is just a secret four-letter code, using only the letters a, b, c, d, e and f
(letters can repeat). It's the board game <i>Mastermind</i>: after each try, ★ means "right letter in the
right place", ☆ means "right letter, wrong place".</p>""")

door(20, "Bit Flipper", 4, "lightsout", """
<p>The reindeer stable's controller has five 5-bit registers <code>r0</code> to <code>r4</code>, shown as a grid of
bits (lamps). A cosmic ray hit the firmware: flipping a bit now also flips its direct neighbours above,
below, left and right.</p>
<p><b>Clear all registers to 0.</b> <i>Reset</i> brings back your original state. Every player's
controller starts in a different state.</p>
""", "Light chasing: flip every bit in r1 below a set bit in r0, then do the same for r2, r3 and r4. Only r4 stays non-zero. Which flips in r0 fix a given r4 value is something you can work out once and reuse.",
     bits=1,
     explain="""<p>Forget the computer words: it's a 5&times;5 grid of lamps. Tapping a lamp switches it and its
neighbours above, below, left and right (on ↔ off). Switch all lamps off. The numbers next to the rows
are just each row read as a binary number, you can ignore them.</p>""")

door(21, "API Validator", 5, "rule", """
<p>The new wish-list API rejects some gift IDs (1 to 999) with <code>400 Bad Request</code>, and the
documentation is, of course, missing. The validation rule is either one simple property
(divisibility, a digit, size, ...) or two of them that must <b>both</b> hold. Every player's API is
deployed with a different rule.</p>
<p>Send up to <b>15</b> requests with IDs of your choice (✓ = 200 OK, ✗ = 400). Then predict for eight new
IDs whether they are accepted. All eight must be right, otherwise a new version with a new rule is deployed.</p>
""", "Test IDs that differ in only one property at a time, e.g. 120 and 121, or 300 and 700. Look at both accepted and rejected IDs.",
     test="Send request", win="All predictions correct. You wrote the missing docs!", reset="A new API version with a new rule was deployed!",
     explain="""<p>A doorman lets some numbers (1 to 999) in and turns others away, following a secret rule such as
"only numbers divisible by 4" or "only numbers containing a 7 that are bigger than 300". You may ask
about 15 numbers of your choice (✓ = let in, ✗ = turned away). Then decide for eight new numbers whether
they get in.</p>""")

door(22, "Reverse the Hash", 5, "blackbox", """
<p>The elves "hash" the four-digit PIN codes of the toy safes with a homemade function. It works digit
by digit, and it might also shuffle the digit positions. You can call the function <b>5</b> times on
inputs of your choice; it refuses to hash the target PIN itself. Every player's function uses
different parameters.</p>
<p><b>What does the function return for the target PIN?</b> You get 3 guesses. After that the elves
change the parameters.</p>
""", "Call it with very simple inputs first, like 0000 and 1000. Check whether the digits stay in place and what happens to a single digit.",
     explain="""<p>Same idea as the code wheel on day 7, but trickier: besides changing every digit by the same rule,
the machine may also shuffle the positions of the digits. Try simple inputs like 0000 and 1000 to see
where a digit ends up and how it changes.</p>""")

raw(24, 'Christmas Eve Blizzard', 5, 'fogmaze', """
<p>It's Christmas Eve and the worst blizzard of the century hits the North Pole. Three presents
(<b>🎁</b>) fell off the sleigh somewhere in the snowy maze. Find all three, then get to the sleigh
(<b>🛷</b>). The sleigh won't take off until all presents are back on board.</p>
<p>Again you can only see the tiles right next to you. Move with the <b>arrow keys</b>,
<b>WASD</b>, the buttons below or by swiping on the map. The maze is bigger this time and it has loops, so following one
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
