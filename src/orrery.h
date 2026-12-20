#pragma once
// A planet and its moons, seen from above the plane of their orbits.
// Periods keep their true ratios. Distances follow a power law so the
// innermost moon clears the planet and the outermost orbit fits the canvas.
enum { MOONS = 7 };
typedef struct {
    const char *name;
    int count;
    // Planet radius and innermost orbit in pond units, sine of the viewing
    // elevation, roll of the orbital plane on screen, sine of the sun's
    // elevation, and the seconds one day takes.
    float radius, inner, tilt, roll, sun, day;
    struct {
        float distance, period, radius; // planet radii, days, km
    } moons[MOONS];
} System;
static const System systems[] = {
    {"saturn", 7, .15f, .39f, .42f, -.28f, .324f, 32,
     {{3.08f, .942f, 198},     // Mimas
      {3.95f, 1.370f, 252},    // Enceladus
      {4.89f, 1.888f, 531},    // Tethys
      {6.26f, 2.737f, 561},    // Dione
      {8.74f, 4.518f, 764},    // Rhea
      {20.27f, 15.945f, 2575}, // Titan
      {59.09f, 79.33f, 735}}}, // Iapetus
    {"jupiter", 4, .2f, .31f, .3f, .2f, .07f, 17,
     {{5.90f, 1.769f, 1822},    // Io
      {9.39f, 3.551f, 1561},    // Europa
      {14.97f, 7.155f, 2634},   // Ganymede
      {26.33f, 16.689f, 2410}}}, // Callisto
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
    // The rolled ellipse must fit the canvas in both directions.
    float rise = hypotf(sinf(s->roll), s->tilt * cosf(s->roll));
    float outer = fmaxf(.455f, fminf(.46f + .9f * margin.x, (.46f + .9f * margin.y) / rise));
    float first = s->moons[0].distance, last = s->moons[s->count - 1].distance;
    float power = logf(outer / s->inner) / logf(last / first);
    for (int i = 0; i < s->count; i++) {
        float r = orbits[i] = s->inner * powf(s->moons[i].distance / first, power);
        float angle = phases[i] + (float)fmod(time / (s->moons[i].period * s->day), 1) * 6.2831853f;
        float x = r * cosf(angle), y = r * sinf(angle) * s->tilt;
        moons[i][0] = .5f + x * cosf(s->roll) + y * sinf(s->roll);
        moons[i][1] = .5f + x * sinf(s->roll) - y * cosf(s->roll);
        moons[i][2] = -r * sinf(angle) * sqrtf(1 - s->tilt * s->tilt);
        moons[i][3] = .011f + .022f * sqrtf(s->moons[i].radius / 2575);
    }
}
