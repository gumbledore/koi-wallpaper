PREFIX ?= $(HOME)/.local
BINDIR ?= $(PREFIX)/bin
PKG_CONFIG ?= pkg-config
CFLAGS ?= -O3 -Wall -Wextra -Wpedantic
PKGS := wayland-client wayland-egl egl glesv2 libpng
PROTOCOLS := $(shell $(PKG_CONFIG) --variable=pkgdatadir wayland-protocols)
SIM := src/swim.h src/excursion.h src/flight.h src/water.h src/orrery.h
GEN := build/layer build/viewporter build/fractional-scale
SOURCES := src/koi.c $(addsuffix .c,$(GEN)) build/xdg.c
.DEFAULT_GOAL := koi
.DELETE_ON_ERROR:
OMARCHY ?= $(HOME)/.config/omarchy
THEME := $(OMARCHY)/themes/solarium
.PHONY: all check test snapshots install uninstall install-theme uninstall-theme clean

all: koi

koi: $(SOURCES) $(addsuffix .h,$(GEN)) $(SIM) build/pond.inc build/planets.inc build/dots.inc Makefile
	$(PKG_CONFIG) --print-errors --exists $(PKGS)
	$(CC) -std=c11 $(CPPFLAGS) $(CFLAGS) -Ibuild $$($(PKG_CONFIG) --cflags $(PKGS)) \
	    $(SOURCES) $(LDFLAGS) $$($(PKG_CONFIG) --libs $(PKGS)) -lm $(LDLIBS) -o $@

build:
	mkdir -p $@

# Keep shaders in the executable even on compilers without C23 #embed.
build/%.inc: shaders/%.frag Makefile | build
	od -An -v -tu1 "$<" > "$@.bytes"
	awk '{ for (i=1; i<=NF; i++) printf "%s,", $$i; print "" }' "$@.bytes" > "$@"
	$(RM) "$@.bytes"

build/layer.c build/layer.h &: protocol/layer.xml | build
	wayland-scanner client-header $< build/layer.h
	wayland-scanner private-code $< build/layer.c

build/viewporter.c build/viewporter.h &: $(PROTOCOLS)/stable/viewporter/viewporter.xml | build
	wayland-scanner client-header $< build/viewporter.h
	wayland-scanner private-code $< build/viewporter.c

build/fractional-scale.c build/fractional-scale.h &: $(PROTOCOLS)/staging/fractional-scale/fractional-scale-v1.xml | build
	wayland-scanner client-header $< build/fractional-scale.h
	wayland-scanner private-code $< build/fractional-scale.c

build/xdg.c: $(PROTOCOLS)/stable/xdg-shell/xdg-shell.xml | build
	wayland-scanner private-code $< $@

build/test_swim: tests/test_swim.c $(SIM) Makefile | build
	$(CC) -std=c11 $(CPPFLAGS) $(CFLAGS) -UNDEBUG -Isrc $< $(LDFLAGS) -lm $(LDLIBS) -o $@

build/test_orrery: tests/test_orrery.c $(SIM) Makefile | build
	$(CC) -std=c11 $(CPPFLAGS) $(CFLAGS) -UNDEBUG -Isrc $< $(LDFLAGS) -lm $(LDLIBS) -o $@

test: build/test_swim build/test_orrery
	./build/test_swim
	./build/test_orrery

snapshots: koi | build
	./koi --seed 72 --size 360 --snapshot build/small.png
	./koi --seed 72 --size 1080 --seconds 15 --snapshot build/large.png
	./koi --seed 3 --size 360 --desktop 1024x720 --seconds 13 --snapshot build/outside.png
	./koi --seed 3 --size 720 --desktop 2560x1440 --seconds 17 --snapshot build/return.png
	./koi --scene saturn --seed 3 --size 720 --snapshot build/saturn.png
	./koi --scene saturn --seed 3 --size 360 --desktop 1280x720 --seconds 90 --snapshot build/moons.png
	./koi --scene jupiter --seed 3 --size 720 --snapshot build/jupiter.png
	./koi --scene sol --seed 3 --size 360 --desktop 1280x720 --seconds 40 --snapshot build/sol.png
	./koi --scene milky-way --seed 3 --size 720 --snapshot build/milky-way.png

check: test snapshots

install: koi
	install -Dm755 koi "$(DESTDIR)$(BINDIR)/koi"

uninstall:
	$(RM) "$(DESTDIR)$(BINDIR)/koi"

# An Omarchy theme whose backgrounds are stills of each scene. While it is
# the current theme, koi-theme runs the live scene of the chosen background.
install-theme: install
	install -Dm644 theme/colors.toml "$(THEME)/colors.toml"
	install -Dm755 theme/koi-theme "$(DESTDIR)$(BINDIR)/koi-theme"
	install -Dm755 theme/hook "$(OMARCHY)/hooks/theme-set.d/koi"
	install -Dm755 theme/hook "$(OMARCHY)/hooks/post-boot.d/koi"
	mkdir -p "$(THEME)/backgrounds"
	./koi --scene saturn --hour 12 --seed 9 --size 1000 --desktop 2560x1600 --seconds 300 --snapshot "$(THEME)/backgrounds/1-saturn.png"
	./koi --scene jupiter --hour 12 --seed 2 --size 1000 --desktop 2560x1600 --seconds 31 --snapshot "$(THEME)/backgrounds/2-jupiter.png"
	./koi --scene pond --hour 12 --seed 41 --size 1000 --desktop 2560x1600 --seconds 12 --snapshot "$(THEME)/backgrounds/3-pond.png"
	./koi --scene sol --hour 12 --seed 5 --size 1000 --desktop 2560x1600 --seconds 60 --snapshot "$(THEME)/backgrounds/4-sol.png"
	./koi --scene milky-way --hour 12 --seed 7 --size 1000 --desktop 2560x1600 --seconds 60 --snapshot "$(THEME)/backgrounds/5-milky-way.png"

uninstall-theme:
	$(RM) -r "$(THEME)"
	$(RM) "$(DESTDIR)$(BINDIR)/koi-theme" "$(OMARCHY)/hooks/theme-set.d/koi" "$(OMARCHY)/hooks/post-boot.d/koi"

clean:
	$(RM) -r build koi
