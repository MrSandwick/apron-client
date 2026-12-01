import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { AhjoomahMood } from './ahjoomah';

// Her open eyes, left then right: the white's centre x, the wow iris and glints, and line work
const OPEN_EYES = [
  {
    x: 80.2,
    wowIris: 81.2,
    wowGlint: 77.6,
    wowSpark: 84.9,
    star: 'M81.4 84q1.1 4.3 4.6 5.6q-3.5 1.3-4.6 5.6q-1.1-4.3-4.6-5.6q3.5-1.3 4.6-5.6z',
    lid: 'M69.3 83.6C72.4 77.2 85.4 75 90.6 82.4',
    lashes: 'M69.8 83q-2.4-.3-4.2-2.6M69.2 85.6q-1.9 1-4 .6',
    lowerLashes: 'M72.6 96.4l-1.8 1.3M75.3 98.5l-1.1 1.8',
  },
  {
    x: 120,
    wowIris: 119,
    wowGlint: 115,
    wowSpark: 122.3,
    star: 'M118.8 84q1.1 4.3 4.6 5.6q-3.5 1.3-4.6 5.6q-1.1-4.3-4.6-5.6q3.5-1.3 4.6-5.6z',
    lid: 'M130.9 83.6C127.8 77.2 114.8 75 109.6 82.4',
    lashes: 'M130.4 83q2.4-.3 4.2-2.6M131 85.6q1.9 1 4 .6',
    lowerLashes: 'M127.6 96.4l1.8 1.3M124.9 98.5l1.1 1.8',
  },
];

// Her left hand as it cups the bowl; the right is its mirror image
const HAND =
  'M77.3 173.7C71.4 173.4 66.2 177.5 64.6 183.6C63.6 187.5 64.1 192.2 65.9 194C67.4 194.7 68.6 192.6 69.1 189.1C68.6 193.8 69.4 199.9 71.7 203.6C74.4 207.2 79.4 207.9 81.4 204C82.7 201.1 82 198.5 81.7 196.9C77.6 192.2 74.9 186.9 74.7 182.2C74.7 178.1 75.6 175.2 77.3 173.7Z';

// The two cuffs sit a little right of her middle and both lean the same way. The bowl is
// centred between them (4.5 units right) and each hand is slanted to follow its cuff, so both
// tuck into their sleeves by the same amount
const BOWL_SHIFT = 'translate(4.5 0)';
const LEFT_HAND_FIT = 'matrix(1 0 -0.13 1 29.2 0)';
const RIGHT_HAND_FIT = 'matrix(-1 0 -0.13 1 233.2 0)';

// Ahjoomah in her hanbok, offering a bowl of bibimbap: an SVG fragment drawn in 200x260 units
// with no ground shadow, so both the mascot and the brand emblem can place it. It sits on a
// <g> inside the host's svg, so every element carries the svg: prefix. It uses no ids, clips
// or filters because several copies can share one page.
@Component({
  selector: 'g[appAhjoomahFigure]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Body: red chima, white jeogori, collar and the goreum bow -->
    <svg:g data-part="body">
      <svg:g data-part="skirt">
        <!-- White toe tips peeking from under the hem -->
        <svg:path
          d="M77 245a7 4 0 0 1 14 0zM111 245a7 4 0 0 1 14 0z"
          class="fill-hanbok-white stroke-mark-ink"
          stroke-width="2"
        />
        <svg:path
          d="M81.7 144.6L133.5 144.6C140.5 162.2 148.8 181.1 158.2 196.9C166.4 211.6 172.9 226.9 175.8 236.9C176.7 240.1 174.6 241.3 169.9 242.2C135.8 246.9 75.8 246.9 40.6 242.2C35.6 241.3 33.3 240.1 34.2 236.9C37.3 226.3 42.3 210.5 50 195.8C60.6 177.5 71.1 163.4 81.7 144.6Z"
          class="fill-brand-apron stroke-mark-ink"
          stroke-width="2.5"
          stroke-linejoin="round"
        />
        <svg:path
          d="M68.8 215.2C65.3 223.4 61.7 232.8 60 242.2M140.5 215.2C144.6 223.4 147.6 232.8 149.3 242.2M105.2 211.6C106 222.2 105.2 232.8 104.5 244.6"
          class="fill-none stroke-brand-apron-deep"
          stroke-width="3"
          stroke-linecap="round"
        />
      </svg:g>

      <!-- Short white jacket -->
      <svg:path
        d="M80 117.3C75.3 121.1 70 128.1 67.4 137.3L68.8 161.1L75.8 156.6C81.7 155.8 86.4 155.4 88.8 155.3C97 156.1 105.2 153.8 114.7 153C121.7 152.3 127.6 151.5 132.1 150.8L139.1 159.3L138.8 141.1C135.8 129.3 131.1 120.5 124.6 117.3C112.3 114.6 92.3 114.6 80 117.3Z"
        class="fill-hanbok-white stroke-mark-ink"
        stroke-width="2.5"
        stroke-linejoin="round"
      />

      <!-- Neck in the V, then the crossed collar bands -->
      <svg:path d="M83.5 115.2L117.6 115.2L101.1 133.1Z" class="fill-mark-skin" />
      <svg:g class="fill-brand-apron-deep stroke-mark-ink" stroke-width="2" stroke-linejoin="round">
        <svg:path
          d="M80.8 116.6L89.7 116.6C94.1 123.4 99.4 129.9 104.7 133.8L99.6 139.7C92.3 132.3 84.7 123.4 80.8 116.6Z"
        />
        <svg:path
          d="M115.6 116.6L124.5 116.6C118.2 125.8 111.1 134 104.1 140.1L97 139.9C104.1 132.3 111.1 124.6 115.6 116.6Z"
        />
      </svg:g>

      <!-- Goreum bow: two tails, two loops and the knot -->
      <svg:g class="fill-brand-apron stroke-mark-ink" stroke-width="2" stroke-linejoin="round">
        <svg:path
          d="M78.4 143.7C76.8 152.8 75.8 162.2 75.8 173.1L85.7 171.7C85.3 162.2 86.2 152.8 87.4 144.6Z"
        />
        <svg:path d="M88.4 141.1C84.3 139.7 79.1 140.8 77.6 143.7C80 145.3 84.7 145 87.6 143.7Z" />
        <svg:path
          d="M92.5 140.8C100.5 139.9 112.3 139 119.1 139.2C122.9 139.4 123.6 140.8 123.4 144.4C123.4 148.4 122.2 150.3 118.2 150.4C109.9 150.6 100.5 149.5 93 147.9Z"
        />
        <svg:path
          d="M85.3 146.4C83.1 149.5 81.3 153.4 80.8 157.5L83.8 157.1C84.3 153.8 86.2 151.1 88.5 149.1Z"
        />
        <svg:path
          d="M87.8 141.3C90.5 140.1 93.5 141.1 94 143.7C94.4 146.4 94.1 149.8 91.1 150.6C88.3 151.4 86.7 149.5 86.7 146.4C86.7 144 86.7 142 87.8 141.3Z"
        />
      </svg:g>
    </svg:g>

    <!-- Arms: wide white sleeves, with the hands and bowl they carry -->
    <svg:g data-part="arms">
      <svg:path
        d="M80 117.3C73.7 120.9 68.8 128.1 65.3 136.1C60.6 146.4 56.4 157.5 55.1 170.1C59.4 167.5 65.9 166 74.9 169.9C75.3 158.7 75 144.6 76.1 133.1C76.8 128.1 78.2 121.7 80 117.3ZM124.6 117.3C131.4 121.1 137.6 129.9 141.9 139.3C147 150.3 151.1 160.1 152.5 171.4C148.2 169.3 144.1 169.3 139.9 170.7C137.6 161.7 133.2 155.2 131.8 148.4C130.5 141.1 130.6 136.4 130.6 133.1C129.4 127.6 127 121.1 124.6 117.3Z"
        class="fill-hanbok-white"
      />
      <svg:path
        d="M80 117.3C73.7 120.9 68.8 128.1 65.3 136.1C60.6 146.4 56.4 157.5 55.1 170.1M76.1 133.1C75.4 144.6 75 158.7 74.9 169.9M124.6 117.3C131.4 121.1 137.6 129.9 141.9 139.3C147 150.3 151.1 160.1 152.5 171.4M130.6 133.1C130.4 141.1 130.6 144.6 131.8 148.4C133.7 155.8 137.6 161.7 139.9 170.7"
        class="fill-none stroke-mark-ink"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <!-- Hanging cuffs and their folds -->
      <svg:path
        d="M55.1 169.9C59.4 167.2 67.6 166.4 75.1 170C76.6 176.4 73.5 185.8 72.6 195.2C71.1 204.6 73.7 210.5 71.7 216.9C70.6 219.6 67.6 220.5 64.1 220.1C58.2 219.3 52.9 216.9 51.4 209.9C49.7 199.9 48.8 189.9 50.2 182.2C51.4 175.8 52.9 172.2 55.1 169.9ZM139.9 170.7C144.6 168.1 151.1 169.3 153.7 172.2C156.4 179.3 157 188.7 157 198.1C157.6 207.2 156.8 209.9 153.5 212.6C148.8 216.1 143.1 218.1 139.6 216.9C137.6 214.9 136.8 210.5 137.9 204.6C139.1 196.9 141.7 190.5 141.1 186C140.5 179.3 138.8 174.6 139.9 170.7Z"
        class="fill-hanbok-white stroke-mark-ink"
        stroke-width="2.5"
        stroke-linejoin="round"
      />
      <svg:path
        d="M54.9 195.2C54.9 203.4 57.3 210.5 60.8 214.9M152.8 192.8C152.5 201.1 150.5 206.9 147.1 211"
        class="fill-none stroke-hanbok-fold"
        stroke-width="2.5"
        stroke-linecap="round"
      />
      <svg:path
        d="M54.4 183.6C56.4 178.1 60.8 173.8 65.3 172.6M61.5 184.4C62.3 178.7 65.5 174 70.6 171.7M61.5 184.4C60.1 195.2 64.1 210.5 68.6 219.9M143.1 171.2C146.4 174 149.7 178.7 151.6 182.5M147.6 181.1C147.8 192.8 145.8 207.5 139.6 216.6"
        class="fill-none stroke-mark-ink"
        stroke-width="1.8"
        stroke-linecap="round"
      />

      <!-- Inner group so offers and bonks can lift the bowl without fighting the bob on arms -->
      <svg:g data-part="hands">
        <!-- Her hands, drawn first so the bowl rests over them -->
        <svg:g class="fill-mark-skin stroke-mark-ink" stroke-width="2" stroke-linejoin="round">
          <svg:path [attr.d]="hand" [attr.transform]="leftHandFit" data-testid="hand-left" />
          <svg:path [attr.d]="hand" [attr.transform]="rightHandFit" data-testid="hand-right" />
        </svg:g>
        <!-- Bibimbap bowl seen from above, toppings in wedges -->
        <svg:g data-part="plate" [attr.transform]="bowlShift">
          <svg:ellipse
            cx="102"
            cy="183"
            rx="30"
            ry="15.5"
            class="fill-hanbok-white stroke-mark-ink"
            stroke-width="2.5"
          />
          <svg:path d="M100.5 183L119.7 173.2A27 13 0 0 1 121.4 192Z" class="fill-emblem-red" />
          <svg:path d="M100.5 183L121.4 192A27 13 0 0 1 101.5 196Z" class="fill-bap-yolk" />
          <svg:path d="M100.5 183L101.5 196A27 13 0 0 1 80.2 190.6Z" class="fill-bap-greens" />
          <svg:path d="M100.5 183L80.2 190.6A27 13 0 0 1 84.6 173Z" class="fill-bap-gochu" />
          <svg:path d="M100.5 183L84.6 173A27 13 0 0 1 119.7 173.2Z" class="fill-bap-carrot" />
          <!-- Shredded toppings spilling across the wedge edges -->
          <svg:path
            d="M88 178l9 3M93 174l6 6M104 172l-2 7"
            class="fill-none stroke-bap-carrot"
            stroke-width="1.8"
            stroke-linecap="round"
          />
          <svg:path
            d="M110 174l-3 5M117 177l-6 4"
            class="fill-none stroke-bap-gochu"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg:g>
      </svg:g>
    </svg:g>

    <!-- Head: hairpin, low bun, ears, face, parted hair and the expression -->
    <svg:g data-part="head">
      <!-- Faint light rim behind the hair, shown only by peeks so it reads on the dark skies -->
      <svg:path
        d="M57.5 83.4C54.1 78.1 52.4 72.5 52.4 66.1C52.2 53.9 55.4 45.5 62.8 36.8C71.3 27.5 84 21.7 97.7 21.7C109.4 21.7 121 25.4 129.5 31.7C138.5 38.6 145.3 49.7 146.8 61.4C147.2 67.7 146.7 73.5 145.9 78.1C144.8 79.3 143 80.4 141.1 80.9C142.2 81.5 143.2 82 142.8 83.2C141.6 83 140.3 83.4 140.1 84.6C139.8 85.9 140.9 86.2 141.1 87.2C139.8 87.6 137.9 86.2 137.6 84.1C137.5 83 137.8 82 138.1 81.5C132.6 76.2 123.1 68.8 114.7 62.2C107.2 56.5 99.8 51.3 97.2 47.6C95.6 51.3 91.4 55.8 85 61.4C76.6 68.8 68.1 75.6 62.8 80.4C61.2 81.7 59.6 83 57.5 83.4Z"
        class="invisible fill-none stroke-hanbok-white/40"
        stroke-width="5.5"
        stroke-linejoin="round"
        data-part="hair-rim"
      />
      <!-- Binyeo hairpin with a beaded tip that echoes the rolling pin -->
      <svg:g data-part="hairpin">
        <svg:path
          d="M50.1 111.3L165.5 108.1"
          class="fill-none stroke-mark-ink"
          stroke-width="2.2"
          stroke-linecap="round"
        />
        <svg:path
          d="M147 108.5q4.5-8 9 0q-4.5 8-9 0zM155.5 108.7q3.3-6 6.6 0q-3.3 6-6.6 0z"
          class="fill-mark-ink"
        />
      </svg:g>
      <svg:path
        d="M61.7 110.6C61.5 106.9 64.4 103.7 68.6 104.2C78.7 107.9 91.4 112.2 100.4 112.2C109.4 112.2 122.1 107.9 130.5 103.5C135.3 101.6 139.2 104.7 139 109.2C138.8 113.4 134.8 115.3 130.5 115.1C125.2 115.3 122.1 116.9 116.8 117.4C108.3 119 91.4 119 82.9 116.9C76.6 118 70.2 117.4 66 115.9C63 114.5 61.7 112.7 61.7 110.6Z"
        class="fill-mascot-hair"
      />
      <svg:path
        d="M58.6 84.6C54.9 84 52.8 87 53.2 90.1C53.8 95 57.5 99.2 62.4 100.7L65.1 91Z"
        class="fill-mark-skin stroke-mark-ink"
        stroke-width="2.5"
      />
      <svg:path
        d="M57.5 80.4C58 91 61.2 98.4 66 103.5C72.3 110.6 87.1 119.8 100.9 119.8C113.6 119.8 125.2 112.7 131.8 106.3C135.3 102.1 137.4 98.9 139 96.8L141.6 84.6L139 77.2L97.2 43.4L59.1 77.2Z"
        class="fill-mark-skin"
      />
      <svg:path
        d="M140.6 80.4C143.8 78.1 149 78.1 150.4 81.7C151.5 85.5 149.6 91 145.9 95.4C143.2 98.6 140.9 99 139.5 97.9L131.6 93.1L137.4 81.5Z"
        class="fill-mark-skin"
      />
      <svg:path
        d="M57.3 82.7C58.6 91 61.2 97.9 66 103.5C72.3 110.6 87.1 119.8 100.9 119.8C113.6 119.8 125.2 112.7 131.8 106.3C134.5 103.2 135.8 101 137.1 98.8M140.6 80.4C143.8 78.1 149 78.1 150.4 81.7C151.5 85.5 149.6 91 145.9 95.4C143.2 98.6 141.3 98.9 139.8 97.8C138.5 96.8 137.1 97.3 136.7 98.9"
        class="fill-none stroke-mark-ink"
        stroke-width="2.5"
        stroke-linecap="round"
      />
      <svg:path
        d="M57.5 83.4C54.1 78.1 52.4 72.5 52.4 66.1C52.2 53.9 55.4 45.5 62.8 36.8C71.3 27.5 84 21.7 97.7 21.7C109.4 21.7 121 25.4 129.5 31.7C138.5 38.6 145.3 49.7 146.8 61.4C147.2 67.7 146.7 73.5 145.9 78.1C144.8 79.3 143 80.4 141.1 80.9C142.2 81.5 143.2 82 142.8 83.2C141.6 83 140.3 83.4 140.1 84.6C139.8 85.9 140.9 86.2 141.1 87.2C139.8 87.6 137.9 86.2 137.6 84.1C137.5 83 137.8 82 138.1 81.5C132.6 76.2 123.1 68.8 114.7 62.2C107.2 56.5 99.8 51.3 97.2 47.6C95.6 51.3 91.4 55.8 85 61.4C76.6 68.8 68.1 75.6 62.8 80.4C61.2 81.7 59.6 83 57.5 83.4Z"
        class="fill-mascot-hair stroke-mark-ink"
        stroke-width="1.5"
        stroke-linejoin="round"
      />

      <svg:g data-part="eyes">
        @if (mood() !== 'calm') {
          <!-- Wide open starry eyes; each pops in around its own centre and shuts on the way out -->
          <svg:g data-testid="eyes-wow">
            @for (eye of openEyes; track eye.x) {
              <svg:g class="origin-center [transform-box:fill-box] motion-safe:animate-wow-pop">
                <!-- Eyeball: white, iris, star, glints and lower lashes, folding into the lid line -->
                <svg:g
                  class="[transform-origin:0_85.3px]"
                  [class]="leaving() ? 'motion-safe:animate-wow-shut' : ''"
                  data-part="wow-eyeball"
                >
                  <svg:circle [attr.cx]="eye.x" cy="88.7" r="10.4" class="fill-mascot-eye-white" />
                  <svg:ellipse
                    [attr.cx]="eye.wowIris"
                    cy="89.2"
                    rx="7.9"
                    ry="9.1"
                    class="fill-mark-ink"
                  />
                  <svg:path
                    [attr.d]="eye.star"
                    class="origin-center fill-mascot-star [transform-box:fill-box] motion-safe:animate-wow-twinkle"
                    data-part="eye-star"
                  />
                  <svg:circle
                    [attr.cx]="eye.wowGlint"
                    cy="85"
                    r="2.1"
                    class="fill-mascot-eye-white"
                  />
                  <svg:circle
                    [attr.cx]="eye.wowSpark"
                    cy="93.9"
                    r="1.4"
                    class="fill-mascot-eye-white"
                  />
                  <svg:path
                    [attr.d]="eye.lowerLashes"
                    class="fill-none stroke-mark-ink"
                    stroke-width="1.4"
                    stroke-linecap="round"
                  />
                </svg:g>
                <!-- Upper lid and lashes, dropping to meet it -->
                <svg:g
                  class="fill-none stroke-mark-ink"
                  [class]="leaving() ? 'motion-safe:animate-wow-lid' : ''"
                  stroke-linecap="round"
                  data-part="wow-lid"
                >
                  <svg:path [attr.d]="eye.lid" stroke-width="3.2" />
                  <svg:path [attr.d]="eye.lashes" stroke-width="1.8" />
                </svg:g>
              </svg:g>
            }
          </svg:g>
        } @else {
          <!-- Calm closed arcs with lash flicks, as in the logo -->
          <svg:g
            class="fill-none stroke-mark-ink"
            stroke-linecap="round"
            data-part="closed-eyes"
            data-testid="eyes-calm"
          >
            <svg:path
              d="M68.6 89.3C72.5 86.3 77.1 84.8 82.4 85.1C87.1 85.4 90.8 86.8 93 88.7M106.2 88.3C109.6 86 114.1 84.4 119.1 84.6C124.7 85 129.7 86.5 132.6 89.2"
              stroke-width="3.2"
            />
            <svg:path
              d="M66.6 86.2L69.1 88.7M66.2 91L69.1 89.4M134.8 86.2L132.2 88.7M134.5 90.3L132.4 89.2"
              stroke-width="2"
            />
          </svg:g>
          @if (eyesCanOpen()) {
            <!-- Idle open eyes, hidden until motion code reveals them and moves lids and irises -->
            <svg:g class="invisible" data-part="open-eyes" data-testid="eyes-open">
              @for (eye of openEyes; track eye.x) {
                <svg:g data-part="eyeball">
                  <svg:circle [attr.cx]="eye.x" cy="88.7" r="10.4" class="fill-mascot-eye-white" />
                  <!-- Smaller than the wow iris, leaving room to look around -->
                  <svg:g data-part="iris">
                    <svg:ellipse
                      [attr.cx]="eye.x"
                      cy="88.7"
                      rx="6.8"
                      ry="7.4"
                      class="fill-mark-ink"
                    />
                    <svg:circle
                      [attr.cx]="eye.x - 2.9"
                      cy="85.3"
                      r="1.9"
                      class="fill-mascot-eye-white"
                    />
                    <svg:circle
                      [attr.cx]="eye.x + 2.7"
                      cy="92.1"
                      r="1.2"
                      class="fill-mascot-eye-white"
                    />
                  </svg:g>
                  <svg:path
                    [attr.d]="eye.lowerLashes"
                    class="fill-none stroke-mark-ink"
                    stroke-width="1.4"
                    stroke-linecap="round"
                  />
                </svg:g>
                <svg:g data-part="lid" class="fill-none stroke-mark-ink" stroke-linecap="round">
                  <svg:path [attr.d]="eye.lid" stroke-width="3.2" />
                  <svg:path [attr.d]="eye.lashes" stroke-width="1.8" />
                </svg:g>
              }
              <!-- The wow face's blush, faded in and out by motion code -->
              <svg:g class="fill-mascot-blush" data-part="open-face">
                <svg:ellipse cx="76.3" cy="103" rx="4.7" ry="2.3" />
                <svg:ellipse cx="124" cy="102.6" rx="4.7" ry="2.3" />
              </svg:g>
            </svg:g>
          }
        }
      </svg:g>

      @if (mood() !== 'calm') {
        <!-- Surprised face: raised brows, nose, blush and a small round mouth -->
        <svg:g [class]="leaving() ? 'motion-safe:animate-wow-face-out' : ''" data-testid="face-wow">
          <svg:path
            d="M78.8 70.8q3.4-3.2 8.8-2.2M112.6 68.6q5.4-1 8.8 2.2"
            class="fill-none stroke-mark-ink"
            stroke-width="2.4"
            stroke-linecap="round"
          />
          <svg:path
            d="M99.3 96.4l.5 2"
            class="fill-none stroke-mark-ink"
            stroke-width="2"
            stroke-linecap="round"
          />
          <svg:g class="fill-mascot-blush">
            <svg:ellipse cx="76.3" cy="103" rx="4.7" ry="2.3" />
            <svg:ellipse cx="124" cy="102.6" rx="4.7" ry="2.3" />
          </svg:g>
          <svg:ellipse
            cx="100.4"
            cy="107.6"
            rx="3.7"
            ry="4.1"
            class="origin-center fill-mascot-mouth stroke-mark-ink [transform-box:fill-box] motion-safe:animate-wow-pop"
            stroke-width="2.2"
          />
        </svg:g>
      }
    </svg:g>

    @if (mood() !== 'calm') {
      <!-- Surprise effects, outside the head so they never move its tilt origin; first to leave -->
      <svg:g
        class="fill-none stroke-mark-ink"
        [class]="leaving() ? 'motion-safe:animate-wow-fade' : ''"
        stroke-linecap="round"
        data-testid="fx-wow"
      >
        <!-- Shake lines beside the head, then the shoulders -->
        <svg:g stroke-width="2.2">
          <svg:path
            d="M141 33.5q7 6.5 9.6 18M148.4 35.5q3.6 3.8 5.2 9.5"
            class="origin-center [transform-box:fill-box] motion-safe:animate-wow-flick"
          />
          <svg:path
            d="M48.6 82q-2.8 8.6 1.8 17M43.4 88.5q-1.4 6.8 3.2 12.5"
            class="origin-center [transform-box:fill-box] motion-safe:animate-wow-flick"
          />
          <svg:path
            d="M53.5 140.5q.2-5.4 3.8-9.8M58 143q-.2-5.6 3.6-11"
            class="origin-center [transform-box:fill-box] motion-safe:animate-wow-flick"
          />
          <svg:path
            d="M142 127.5q4 4.8 4.6 11.5M147.2 126.5q3.6 4 4.4 9.6"
            class="origin-center [transform-box:fill-box] motion-safe:animate-wow-flick"
          />
        </svg:g>
        <!-- Two little burst sparkles -->
        <svg:g stroke-width="2">
          <svg:path
            d="M158 70.5v-3M160.9 72.6l2.8-.9M159.8 75.9l1.7 2.5M156.2 75.9l-1.7 2.5M155.1 72.6l-2.8-.9"
            class="origin-center [transform-box:fill-box] motion-safe:animate-wow-burst"
          />
          <svg:path
            d="M47.5 125v-3M50.4 127.1l2.8-.9M49.3 130.4l1.7 2.5M45.7 130.4l-1.7 2.5M44.6 127.1l-2.8-.9"
            class="origin-center [transform-box:fill-box] motion-safe:animate-wow-burst"
          />
        </svg:g>
      </svg:g>
    }
  `,
})
export class AhjoomahFigure {
  readonly mood = input<AhjoomahMood>('calm');
  // Adds the hidden open eyes for motion code to reveal; the emblem and peeks leave it off
  readonly eyesCanOpen = input(false);
  protected readonly openEyes = OPEN_EYES;
  protected readonly hand = HAND;
  protected readonly bowlShift = BOWL_SHIFT;
  protected readonly leftHandFit = LEFT_HAND_FIT;
  protected readonly rightHandFit = RIGHT_HAND_FIT;
  // True while the wow face plays its closing animation
  protected readonly leaving = computed(() => this.mood() === 'wow-out');
}
