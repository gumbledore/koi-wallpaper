#pragma once
// Pond coordinates. A full unit is the width of the central square.
// margin is the available water on each side of the pond.
static Point margin = {2.16667f, 1.f};
#include "water.h"
#include "flight.h"

static float next_flick;
static unsigned pulse_count;
static Point last_source;
static float last_strength;
typedef struct {
    float wait;
    Point start, velocity, out, across;
    float time, approach, reach, glide, dash, exit, entry;
    bool active, splashed;
} Trip;
static Trip trips[FISH];

static void reset_events(void) {
    for (int i = 0; i < FISH; i++)
        trips[i] = (Trip){.wait = between(5, 36)};
    next_flick = between(1.2f, 3.2f);
    reset_water();
    pulse_count = 0;
    last_strength = 0;
    visit.pad = visit.side = -1;
    plan_flight(1.2f);
    flight(0);
}
static bool on_water(Point p) {
    return p.x > .075f && p.x < .925f && p.y > .075f && p.y < .925f;
}
static void ripple(Point p, float strength) {
    impulse(p, strength);
    last_source = p;
    last_strength = strength;
    pulse_count++;
    next_flick = between(3.1f, 5.8f);
}
static Point tail(int i) {
    return (Point){joints[i][BONES][0], joints[i][BONES][1]};
}
static Point waypoint(const Trip *trip, float distance, float lateral) {
    return add((Point){.5f, .5f}, add(mul(trip->out, .5f + distance), mul(trip->across, lateral)));
}
static void begin_trip(int i) {
    Trip *trip = &trips[i];
    Fish *f = &school[i];
    Point forward = polar(f->heading);
    const Point directions[] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    float best = -100;
    for (int face = 0; face < 4; face++) {
        Point dir = directions[face];
        float room = dir.x ? margin.x : margin.y;
        float alignment = dot(forward, dir);
        float distance = .5f - dot(sub(f->head, (Point){.5f, .5f}), dir);
        if (room < f->length + .097f || alignment < .24f || distance < .165f)
            continue;
        // Prefer an open bank, but another swimmer never blocks this timer.
        float score = alignment - .36f * distance + between(0, 1.05f);
        for (int j = 0; j < FISH; j++)
            if (j != i && trips[j].active && dot(trips[j].out, dir) > .5f)
                score -= 1.5f;
        if (score > best) {
            best = score;
            *trip = (Trip){
                .active = true, .out = dir, .start = f->head, .velocity = mul(forward, f->speed)};
        }
    }
    if (!trip->active) {
        trip->wait = between(.6f, 1.4f);
        return;
    }
    Point across = {-trip->out.y, trip->out.x};
    // Start near the approaching fish's lane and return on the opposite arc.
    float side = dot(sub(trip->start, (Point){.5f, .5f}), across);
    trip->across = mul(across, side > 0 ? -1.f : 1.f);
    trip->exit = -between(.145f, .245f);
    trip->entry = between(.15f, .24f);
    trip->approach = .68f + 3.35f * norm(sub(waypoint(trip, 0, trip->exit), trip->start));
    float room = trip->out.x ? margin.x : margin.y;
    trip->reach = fminf(room - .09f, between(.62f, 1.17f));
    trip->dash = .36f + .42f * trip->reach;
    trip->glide = between(5.05f, 9.95f) - trip->dash;
}
// Cubic Hermite arcs share velocities across joins. In particular the fish
// rounds the outer bend without stopping or flipping its heading.
static Point arc(Point a, Point b, Point va, Point vb, float t, float duration) {
    float u = fminf(1, t / duration), v = 1 - u;
    return add(add(mul(a, v * v * (1 + 2 * u)), mul(b, u * u * (1 + 2 * v))),
               mul(sub(mul(va, v), mul(vb, u)), duration * u * v));
}
static void travel(Fish *f, Trip *trip, float dt) {
    trip->time += dt;
    float t = trip->time - trip->approach;
    Point exit = waypoint(trip, 0, trip->exit), entry = waypoint(trip, 0, trip->entry);
    Point apex = waypoint(trip, trip->reach, (trip->exit + trip->entry) * .5f);
    Point outbound = mul(trip->out, fminf(.36f, 2.05f * trip->reach / trip->glide));
    Point turning = mul(trip->across, fminf(.42f, 1.68f / trip->glide));
    Point returning =
        mul(trip->out, -fminf(1.17f + .58f * trip->reach, 2.1f * trip->reach / trip->dash));
    Point finish = waypoint(trip, -.448f, trip->entry * .84f);
    Point coast = mul(unit(sub(finish, entry)), .132f);
    float brake = .96f / (norm(returning) + .132f);
    Point p;
    if (t < 0)
        p = arc(trip->start, exit, trip->velocity, outbound, trip->time, trip->approach);
    else if (t < trip->glide)
        p = arc(exit, apex, outbound, turning, t, trip->glide);
    else if (t < trip->glide + trip->dash)
        p = arc(apex, entry, turning, returning, t - trip->glide, trip->dash);
    else {
        // The dash and the coast meet where the nose crosses the bank.
        // Use the exact join, even when the crossing falls between ticks.
        if (!trip->splashed) {
            ripple(entry, 1.12f);
            trip->splashed = true;
        }
        p = arc(entry, finish, returning, coast, t - trip->glide - trip->dash, brake);
    }
    Point delta = sub(p, f->head);
    if (norm(delta) > 1e-7f) {
        float theta = atan2f(delta.y, delta.x);
        f->rate += .18f * (limit(wrap(theta - f->heading) / dt, 3) - f->rate);
        f->heading = theta;
        f->speed = norm(delta) / dt;
    }
    f->head = p;
    f->depth += (.08f - f->depth) * dt * 1.8f;
    if (t >= trip->glide + trip->dash + brake) {
        f->speed = norm(coast);
        f->goal = add(finish, mul(coast, 2.3f));
        f->goal_timer = 1.9f;
        f->cruise = .128f;
        f->speed_timer = 1.4f;
        f->drift = f->drift_target = 0;
        trip->active = false;
        trip->wait = between(22, 46);
    }
}
static void schedule(float dt) {
    flight(dt);
    if (++half_step == 2) {
        propagate();
        half_step = 0;
    }
    next_flick -= dt;
    float room = fmaxf(margin.x, margin.y);
    for (int i = 0; i < FISH; i++)
        if (!trips[i].active && room > .31f && room >= school[i].length + .097f &&
            (trips[i].wait -= dt) <= 0)
            begin_trip(i);
}
static void wake(void) {
    if (next_flick > 0)
        return;
    // Keep ordinary tail pulses clear of an imminent return. Two fish
    // arriving together still create two separate water impulses.
    for (int i = 0; i < FISH; i++) {
        const Trip *trip = &trips[i];
        if (trip->active && trip->time > trip->approach + trip->glide + trip->dash - 1.5f)
            return;
    }
    for (int i = 0; i < FISH; i++) {
        if (trips[i].active)
            continue;
        Fish *f = &school[i];
        Point p = tail(i);
        if (on_water(p) && fabsf(sinf(f->beat - 5.56f)) < .055f && f->effort > .24f) {
            ripple(p, between(.54f, .82f));
            break;
        }
    }
}
