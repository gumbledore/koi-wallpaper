#pragma once
// Damped 2D wave equation, independent of display size. A one-cell border
// mirrors each bank, so the normal derivative is zero even at the corners.
enum { WATER = 80, STRIDE = WATER + 2 };
static float water[2][STRIDE][STRIDE];
static unsigned current, half_step;
static void reset_water(void) {
    memset(water, 0, sizeof water);
    current = half_step = 0;
}

static void impulse(Point source, float strength) {
    float cx = source.x * WATER + .5f, cy = source.y * WATER + .5f;
    for (int y = (int)cy - 6; y <= (int)cy + 6; y++) {
        if (y < 1 || y > WATER)
            continue;
        for (int x = (int)cx - 6; x <= (int)cx + 6; x++) {
            if (x < 1 || x > WATER)
                continue;
            float dx = x - cx, dy = y - cy;
            water[current][y][x] += .42f * strength * expf(-.19f * (dx * dx + dy * dy));
        }
    }
}

static void propagate(void) {
    float (*h)[STRIDE] = water[current], (*next)[STRIDE] = water[current ^ 1];
    for (int i = 1; i <= WATER; i++) {
        h[i][0] = h[i][1];
        h[i][WATER + 1] = h[i][WATER];
        h[0][i] = h[1][i];
        h[WATER + 1][i] = h[WATER][i];
    }
    // Half a cell per 60 Hz step. Damping both time levels lets even
    // overlapping reflected waves settle back to the undisturbed surface.
    const float loss = .993f;
    for (int y = 1; y <= WATER; y++)
        for (int x = 1; x <= WATER; x++) {
            float neighbors = h[y - 1][x] + h[y + 1][x] + h[y][x - 1] + h[y][x + 1];
            next[y][x] = loss * (h[y][x] + .25f * neighbors - loss * next[y][x]);
        }
    current ^= 1;
}
