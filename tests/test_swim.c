// Check the simulation on desktop layouts with different amounts of room.
#include "swim.h"
#include <assert.h>
#include <stdio.h>

static bool inside(Point p) {
    return p.x >= 0 && p.x < 1 && p.y >= 0 && p.y < 1;
}
static void check_reflection(void) {
    // A pulse near the top-left corner must reach it, then pass back
    // through its origin before any echo from the far banks can arrive.
    reset_water();
    impulse((Point){.2f, .2f}, .7f);
    float corner = 0, echo = 0, settled = 0;
    for (int step = 1; step <= 600; step++) {
        propagate();
        float (*h)[STRIDE] = water[current];
        if (step < 60)
            corner = fmaxf(corner, fabsf(h[1][1]));
        if (step > 80 && step < 105)
            echo = fmaxf(echo, fabsf(h[17][16] - h[15][16]));
        if (step == 600)
            for (int y = 1; y <= WATER; y++)
                for (int x = 1; x <= WATER; x++) {
                    assert(isfinite(h[y][x]));
                    settled = fmaxf(settled, fabsf(h[y][x]));
                }
    }
    printf("Corner height %.4f, reflected slope %.4f, residual height %.4f.\n", corner, echo,
           settled);
    assert(corner > .1f && echo > .01f && settled < .03f);
}
// Force the rare case where all five cross back during the same tick.
static void check_simultaneous_returns(void) {
    seed = 3;
    margin = (Point){1, 1};
    spawn();
    for (int i = 0; i < FISH; i++) {
        school[i].head = (Point){.5f, .5f};
        school[i].heading = 6.2831853f * i / FISH;
        trips[i].wait = 0;
    }
    advance(1. / 120.);
    for (int i = 0; i < FISH; i++) {
        Trip *trip = &trips[i];
        assert(trip->active);
        trip->glide = 9.f - trip->approach - trip->dash;
    }
    advance(8.98);
    for (int i = 0; i < FISH; i++)
        assert(!inside(school[i].head));
    unsigned before = pulse_count;
    advance(.025);
    assert(pulse_count - before == FISH);
    for (int i = 0; i < FISH; i++)
        assert(inside(school[i].head) && trips[i].splashed);
    advance(1.);
    for (int i = 0; i < FISH; i++)
        assert(!trips[i].active && trips[i].wait > 0);
}
int main(void) {
    check_reflection();
    check_simultaneous_returns();
    unsigned sides = 0, leaves = 0, landings = 0, strokes = 0;
    double shortest = 100, longest = 0;
    unsigned minimum = 25, total_returns = 0, max_out = 0;
    unsigned returning = 0;
    Point layouts[] = {{2.16667f, 1}, {.68f, .1667f}, {.12f, .54f}, {.389f, 0}, {0, 0}};
    for (unsigned run = 0; run < 20; run++) {
        margin = layouts[run % 5];
        bool confined = margin.x == 0 && margin.y == 0;
        bool seen[FISH][25] = {0};
        seed = run;
        spawn();
        int returns = 0;
        double departed[FISH] = {0}, last_flick = -20.;
        unsigned pulses = 0, splashes = 0;
        bool over_margin = false, over_pond = false;
        for (int n = 0; n < 600 * 30; n++) {
            unsigned previous = pulse_count;
            bool was_flying = flying;
            advance(1. / 30.);
            if (flying) {
                if (inside((Point){dragon[0], dragon[1]}))
                    over_pond = true;
                else
                    over_margin = true;
            }
            if (!flying && visit.time >= 0) {
                Point pos = {dragon[0], dragon[1]};
                const float *leaf = pads[visit.pad];
                Point offset = sub(pos, (Point){leaf[0], leaf[1]});
                assert(norm(offset) < .7f * leaf[2]);
                assert(dot(polar(-dragon[2] - 1.57079633f), visit.direction) > .999f);
                if (was_flying) {
                    sides |= 1u << visit.side;
                    leaves |= 1u << visit.pad;
                    landings++;
                }
            }
            unsigned outside = 0, arrivals = 0;
            for (int i = 0; i < FISH; i++) {
                Fish *f = &school[i];
                Point p = f->head;
                assert(p.x >= -margin.x && p.x <= 1 + margin.x);
                assert(p.y >= -margin.y && p.y <= 1 + margin.y);
                assert(f->speed > 0 && f->speed < 2.5f);
                if (!inside(p)) {
                    assert(!confined && trips[i].active);
                    outside++;
                    if (!departed[i])
                        departed[i] = elapsed;
                    assert(elapsed - departed[i] <= 10.);
                } else {
                    seen[i][5 * (int)(p.y * 5) + (int)(p.x * 5)] = true;
                    if (departed[i]) {
                        double duration = elapsed - departed[i];
                        assert(duration >= 5. && f->speed > .78f);
                        shortest = fmin(shortest, duration);
                        longest = fmax(longest, duration);
                        const Trip *trip = &trips[i];
                        Point origin = waypoint(trip, 0, trip->entry);
                        assert(trip->splashed && norm(sub(origin, p)) < .07f && !inside(tail(i)));
                        if (pulse_count == previous + 1)
                            assert(norm(sub(origin, last_source)) < .00001f);
                        departed[i] = 0;
                        returning |= 1u << i;
                        arrivals++;
                        returns++;
                    }
                }
                for (int j = 1; j <= BONES; j++) {
                    float *a = joints[i][j - 1], *b = joints[i][j];
                    float step = hypotf(a[0] - b[0], a[1] - b[1]);
                    assert(fabsf(step - f->length / BONES) < .00001f);
                }
            }
            if (outside > max_out)
                max_out = outside;
            unsigned events = pulse_count - previous;
            if (arrivals) {
                assert(events == arrivals && last_strength > 1);
                splashes += events;
            } else if (events) {
                assert(events == 1 && last_strength < 1 && on_water(last_source));
                assert(elapsed - last_flick >= 3.);
                strokes++;
            }
            if (events) {
                last_flick = elapsed;
                pulses += events;
            }
        }
        assert(over_pond && over_margin);
        assert(confined ? returns == 0 : returns >= 8);
        assert(pulses >= 80 && pulses <= 230);
        assert(splashes == (unsigned)returns);
        total_returns += returns;
        for (int i = 0; i < FISH; i++) {
            unsigned count = 0;
            for (int j = 0; j < 25; j++)
                count += seen[i][j];
            if (count < minimum)
                minimum = count;
        }
    }
    printf("20 seeds, 10 minutes each, %u returns, minimum coverage %u/25 regions.\n",
           total_returns, minimum);
    printf("Peak simultaneous swimmers outside: %u.\n", max_out);
    assert(max_out >= 2 && returning == (1u << FISH) - 1);
    assert(minimum >= 20);
    printf("Trips %.2f to %.2fs, %u landings, %u tail impulses.\n", shortest, longest, landings,
           strokes);
    assert(sides == 15 && leaves == (1u << PADS) - 1);
    // Check the precise simulation tick of an ordinary in-pond stroke.
    margin = (Point){0, 0};
    seed = 18;
    spawn();
    while (!pulse_count && elapsed < 35)
        advance(1. / 120.);
    bool from_tail = false;
    for (int i = 0; i < FISH; i++)
        if (norm(sub(tail(i), last_source)) < .00001f)
            from_tail = fabsf(sinf(school[i].beat - 5.56f)) < .055f;
    assert(from_tail && last_strength > 0 && last_strength < 1);
    margin = layouts[0];
    seed = 72;
    spawn();
    advance(20.);
    Fish sample[FISH];
    memcpy(sample, school, sizeof sample);
    seed = 72;
    spawn();
    for (int n = 0; n < 600; n++)
        advance(1. / 30.);
    assert(memcmp(sample, school, sizeof sample) == 0);
    advance(20.);
    for (int i = 0; i < FISH; i++)
        assert(norm(sub(sample[i].head, school[i].head)) > .001f);
    puts("Motion, ripple timing, rapid returns, dragonfly and reproducibility checks passed.");
}
