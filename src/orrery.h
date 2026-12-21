#pragma once
// A body and its satellites, seen from above the plane of their orbits.
// Periods keep their true ratios. Distances follow a power law so the
// innermost moon clears the planet and the outermost orbit swings a
// quarter past the canvas, leaving room for a larger body.
enum { MOONS = 8 };
typedef struct {
    const char *name;
    int count;
    // Planet radius and innermost orbit in pond units, sine of the viewing
    // elevation, roll of the orbital plane on screen, sine of the sun's
    // elevation, and the seconds one unit of period takes.
    float radius, inner, tilt, roll, sun, day;
    // The most a moon grows over the smallest size, and the radius that does.
    float grow, largest;
    // Only the ratios of distances and of periods matter. Radii share the
    // unit of largest.
    struct {
        float distance, period, radius;
    } moons[MOONS];
} System;
static const System systems[] = {
    {"saturn", 7, .1875f, .4875f, .42f, -.28f, .324f, 32, .022f, 2575, // planet radii, days, km
     {{3.08f, .942f, 198},     // Mimas
      {3.95f, 1.370f, 252},    // Enceladus
      {4.89f, 1.888f, 531},    // Tethys
      {6.26f, 2.737f, 561},    // Dione
      {8.74f, 4.518f, 764},    // Rhea
      {20.27f, 15.945f, 2575}, // Titan
      {59.09f, 79.33f, 735}}}, // Iapetus
    {"jupiter", 4, .25f, .3875f, .3f, .2f, .07f, 17, .022f, 2575,
     {{5.90f, 1.769f, 1822},    // Io
      {9.39f, 3.551f, 1561},    // Europa
      {14.97f, 7.155f, 2634},   // Ganymede
      {26.33f, 16.689f, 2410}}}, // Callisto
    {"sol", 8, .0875f, .144f, .5f, -.12f, 0, 80, .02f, 69911, // AU, years, km
     {{.387f, .241f, 2440},      // Mercury
      {.723f, .615f, 6052},      // Venus
      {1, 1, 6371},              // Earth
      {1.524f, 1.881f, 3390},    // Mars
      {5.203f, 11.86f, 69911},   // Jupiter
      {9.537f, 29.45f, 58232},   // Saturn
      {19.19f, 84.02f, 25362},   // Uranus
      {30.07f, 164.8f, 24622}}}, // Neptune
    // Rough distances from the galactic centre in kpc and radii in pc. The
    // real orbits are neither round nor in one plane. Periods grow with
    // distance, as a flat rotation curve gives.
    {"milky-way", 5, .375f, .4625f, .55f, .3f, 0, 16, .034f, 4900,
     {{20, 20, 1500},     // Sagittarius Dwarf
      {50, 50, 4900},     // Large Magellanic Cloud
      {61, 61, 2900},     // Small Magellanic Cloud
      {86, 86, 500},      // Sculptor Dwarf
      {147, 147, 900}}},  // Fornax Dwarf
};
enum { SYSTEMS = sizeof systems / sizeof systems[0] };
static const System *orrery = systems;
static float moons[MOONS][4], orbits[MOONS], phases[MOONS];

static void start_orrery(void) {
    for (int i = 0; i < MOONS; i++)
        phases[i] = between(0, 6.2831853f);
}
// Each moon is a screen position, its depth toward the viewer and a radius.
static void pose_orrery(double time) {
    const System *s = orrery;
    // The rolled ellipse would fit the canvas in both directions at 4/5 scale.
    float rise = hypotf(sinf(s->roll), s->tilt * cosf(s->roll));
    float outer = 1.25f * fmaxf(.455f, fminf(.46f + .9f * margin.x, (.46f + .9f * margin.y) / rise));
    float first = s->moons[0].distance, last = s->moons[s->count - 1].distance;
    float power = logf(outer / s->inner) / logf(last / first);
    for (int i = 0; i < s->count; i++) {
        float r = orbits[i] = s->inner * powf(s->moons[i].distance / first, power);
        float angle = phases[i] + (float)fmod(time / (s->moons[i].period * s->day), 1) * 6.2831853f;
        float x = r * cosf(angle), y = r * sinf(angle) * s->tilt;
        moons[i][0] = .5f + x * cosf(s->roll) + y * sinf(s->roll);
        moons[i][1] = .5f + x * sinf(s->roll) - y * cosf(s->roll);
        moons[i][2] = -r * sinf(angle) * sqrtf(1 - s->tilt * s->tilt);
        moons[i][3] = .011f + s->grow * sqrtf(s->moons[i].radius / s->largest);
    }
}
