// Check each moon system on canvases with different amounts of room.
#include "swim.h"
#include "orrery.h"
#include <assert.h>
#include <stdio.h>

int main(void) {
    (void)spawn, (void)advance;
    Point layouts[] = {{2.16667f, 1}, {3.08f, 1}, {0, 0}};
    for (unsigned run = 0; run < 3 * SYSTEMS; run++) {
        const System *s = orrery = &systems[run / 3];
        int last = s->count - 1;
        margin = layouts[run % 3];
        seed = run;
        start_orrery();
        pose_orrery(0);
        float home[2] = {moons[last][0], moons[last][1]}, first = moons[0][0];
        // Orbits stay in order, clear the planet and pass the canvas by a quarter at most.
        assert(orbits[0] > s->radius + moons[0][3]);
        for (int i = 1; i <= last; i++)
            assert(orbits[i] > orbits[i - 1]);
        assert(orbits[last] + moons[last][3] < 1.25f * (.5f + margin.x));
        float rise = hypotf(sinf(s->roll), s->tilt * cosf(s->roll));
        assert(orbits[last] * rise + moons[last][3] < 1.25f * (.5f + margin.y) || (margin.x == 0 && margin.y == 0));
        // A moon is nearest the viewer below the planet on screen.
        for (int i = 0; i <= last; i++)
            assert(isfinite(moons[i][0]) &&
                   (moons[i][2] > 0) == (moons[i][1] - .5f > (moons[i][0] - .5f) * tanf(s->roll)));
        // After one outer orbit, that moon is home and the inner one is elsewhere.
        pose_orrery(s->moons[last].period * s->day);
        assert(fabsf(moons[last][0] - home[0]) < 1e-3f && fabsf(moons[last][1] - home[1]) < 1e-3f);
        assert(fabsf(moons[0][0] - first) > 1e-3f);
    }
    printf("Layout and periods hold for %d systems on 3 canvases.\n", SYSTEMS);
    return 0;
}
