# Circuit Forge: Carrier Bot and Teleporter prompts (v9, direction you can see)

At board size (about 40–55 px a square), the old pictures lose their direction:
- **Carrier Bot:** both ends look the same, and the arrow is a thin line.
- **Teleporter pads:** the sender and receiver have the same shape, the colours are close (pink and violet), and the arrows are tiny.

These prompts make direction readable from the **outline and colour alone**, even when the picture is very small.

## How to use

Paste each prompt as it is, since the style text is already inside. Make each image **1:1 square, 1024×1024**, on a flat pure green background (#00FF00), and save it with the file name in bold. Then send me the three images.

Check each one before sending: shrink it to about the size of your thumbnail nail. You should still be able to tell which way the Carrier Bot drives and which pad sends and which receives.

---

### **carrierbot** (drives right; the game flips it to drive left)

> A single game asset for a mobile puzzle game. STRICT flat SIDE VIEW, orthographic: camera exactly level with the vehicle, no top-down angle, no three-quarter angle, no perspective. A low cargo robot vehicle on four small dark wheels, driving to the RIGHT. Its outline is clearly LOPSIDED so the direction is obvious: the back (left end) is a tall, flat, square vertical wall, and the front (right end) is a long, sharply sloped wedge nose that comes down to a point near the ground, like the front of a snowplough or a bullet train. The roof is a wide, perfectly flat, light grey cargo deck from end to end. Along the side of the body, three huge, thick, bright white chevron arrows ( > > > ) point RIGHT, filling most of the side panel's height. A bright yellow headlight on the tip of the nose glows forward, and a small red tail light is on the flat back wall. The body is glossy royal blue with dark grey details. Clean modern industrial design, rendered like a premium product photo: smooth rounded edges, soft bevels, soft even studio lighting. Realistic materials, NOT cartoon: no black outlines, no face, no eyes, no text, no logos, no numbers. The vehicle fills about 85% of the width, centred. Isolated on a flat pure green #00FF00 background, no floor, no cast shadow.

---

### **tpsend** (Teleporter Sender: takes the object ABOVE it and sends it away)

> A single game asset for a mobile puzzle game. STRICT FRONT VIEW, orthographic: camera exactly level, looking straight at the front, no top-down angle, no perspective. A round teleporter pad with a SWIRLING INTAKE VORTEX above it. Glowing hot-pink energy rings stacked above the pad get NARROWER and narrower toward the bottom, like a tornado or a funnel being sucked down into the pad, so the whole shape is a wide-top, narrow-bottom cone (a V shape). Inside the funnel, one HUGE, thick, solid white DOWNWARD-pointing chevron arrow (V shape) fills almost half of the picture's height, clearly pointing down into the pad. Small pink sparks stream DOWNWARD into the pad. The pad is a low glossy white disc with a hot-pink glowing rim and a dark centre hole. Colour scheme: hot pink and magenta ONLY, no purple, no blue. Clean modern industrial design, rendered like a premium product photo, realistic materials, NOT cartoon: no outlines, no face, no text, no logos, no numbers. The object fills about 85% of the square, centred. Isolated on a flat pure green #00FF00 background, no floor, no cast shadow.

---

### **tprecv** (Teleporter Receiver: the sent object appears in the square ABOVE it)

> A single game asset for a mobile puzzle game. STRICT FRONT VIEW, orthographic: camera exactly level, looking straight at the front, no top-down angle, no perspective. A round teleporter pad with a FOUNTAIN BEAM shooting up out of it. Glowing bright cyan energy rings stacked above the pad get WIDER and wider toward the top, like a fountain or a spotlight beam opening upward, so the whole shape is a narrow-bottom, wide-top cone. Inside the beam, one HUGE, thick, solid white UPWARD-pointing chevron arrow (^ shape) fills almost half of the picture's height, clearly pointing up out of the pad. Small cyan sparks burst UPWARD out of the top. The pad is a low glossy white disc with a cyan glowing rim and a bright glowing centre. Colour scheme: bright cyan and aqua ONLY, no pink, no purple. Clean modern industrial design, rendered like a premium product photo, realistic materials, NOT cartoon: no outlines, no face, no text, no logos, no numbers. The object fills about 85% of the square, centred. Isolated on a flat pure green #00FF00 background, no floor, no cast shadow.

---

## If the result isn't right

- **Carrier Bot still looks the same at both ends:** add *"the back is a flat vertical wall, the front is a long pointed slope; the two ends must look completely different"*.
- **Arrows too thin:** add *"the arrows are as thick as a thumb, bold and solid, readable from far away"*.
- **The pads look alike:** the sender must be a **down-pointing funnel**, and the receiver an **up-opening fountain**. Check the outline first, then the arrow.
- **Tilted camera** (you can see the top of the pad as a big ellipse): add *"perfectly level camera, the pad's top surface is only a thin line"*.

## Game side

Done in 1.0.9: the new pictures are in `game-src/art/`. The receiver glow is cyan (#3ee8ff), and teleport effects are pink where the object leaves and cyan where it arrives (`COL.tp`, `COL.tpIn` in `paint.js`).
