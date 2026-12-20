#pragma once
// Pad geometry is also uploaded to the shader. Each row contains a center,
// a radius and the direction of the slit.
enum { PADS = 10 };
static const float pads[PADS][4] = {{.89f, .245f, .116f, 2.21f},  {.713f, .181f, .063f, -.87f},
                                    {.699f, .341f, .058f, 2.48f}, {.968f, .47f, .097f, 1.65f},
                                    {.779f, .391f, .089f, .36f},  {.841f, .538f, .06f, 1.34f},
                                    {.079f, .813f, .092f, .84f},  {.209f, .908f, .057f, -1.76f},
                                    {.978f, .763f, .089f, 2.68f}, {.847f, .884f, .065f, -.81f}};
static float dragon[4]; // position, world-to-body rotation, wing beat
static bool flying;
static struct {
    int pad, side;
    Point perch, direction;
    float time, inbound, outbound, duration, rest, bend;
} visit;

static void plan_flight(float delay) {
    int pad, side;
    do
        pad = random32() % PADS;
    while (pad == visit.pad);
    do
        side = random32() % 4;
    while (side == visit.side);
    visit.pad = pad;
    visit.side = side;
    const float *leaf = pads[pad];
    Point perch;
    do {
        float angle = leaf[3] + between(.44f, 5.84f);
        Point offset = mul(polar(angle), leaf[2] * between(.23f, .68f));
        perch = (Point){leaf[0] + offset.x, leaf[1] + offset.y / 1.09f};
    } while (perch.x < .06f || perch.x > .94f || perch.y > .94f ||
             norm(sub(perch, (Point){.861f, .152f})) < .085f ||
             norm(sub(perch, (Point){.638f, .313f})) < .069f ||
             norm(sub(perch, (Point){.925f, .408f})) < .063f);
    visit.perch = perch;
    float u = between(.06f, .94f);
    Point start = side < 2 ? (Point){side ? 1.14f + margin.x : -.14f - margin.x,
                                     u * (1 + 2 * margin.y) - margin.y}
                           : (Point){u * (1 + 2 * margin.x) - margin.x,
                                     side == 2 ? -.14f - margin.y : 1.14f + margin.y};
    Point dir = visit.direction = unit(sub(perch, start));
    visit.inbound = norm(sub(perch, start));
    // Continue in the landing direction until beyond the opposite bank.
    float dx = (dir.x > 0 ? 1.14f - perch.x : .14f + perch.x) + margin.x;
    float dy = (dir.y > 0 ? 1.14f - perch.y : .14f + perch.y) + margin.y;
    visit.outbound = fminf(dx / fmaxf(fabsf(dir.x), 1e-6f), dy / fmaxf(fabsf(dir.y), 1e-6f));
    visit.bend = between(-.21f, .21f);
    visit.duration = between(2.6f, 3.6f);
    visit.rest = between(2.8f, 5.2f);
    visit.time = -delay;
}
static void flight(float dt) {
    visit.time += dt;
    float departure = visit.duration + visit.rest;
    if (visit.time >= departure + 2.6f)
        plan_flight(between(9, 18));
    flying = false;
    if (visit.time < 0) {
        dragon[0] = dragon[1] = -100;
        return;
    }
    // A shallow curve straightens as the dragonfly settles. Its heading
    // follows the path tangent and stays at that angle throughout the rest.
    bool leaving = visit.time > departure;
    float u = leaving ? (visit.time - departure) / 2.6f : fmaxf(0, 1 - visit.time / visit.duration);
    flying = u > 0;
    float distance = leaving ? visit.outbound : -visit.inbound;
    float s = u * u;
    float bend = visit.bend * fminf(1, fabsf(distance));
    float arc = 6.75f * s * s * (1 - s);
    float slope = 6.75f * s * (2 - 3 * s) * bend / distance;
    Point dir = visit.direction, across = {-dir.y, dir.x};
    Point pos = add(visit.perch, add(mul(dir, s * distance), mul(across, arc * bend)));
    Point tangent = add(dir, mul(across, slope));
    dragon[0] = pos.x;
    dragon[1] = pos.y;
    dragon[2] = wrap(-atan2f(tangent.y, tangent.x) - 1.57079633f);
    dragon[3] = sinf(visit.time * 49) * fminf(1, u * 6) + .1f * sinf(visit.time * 7);
}
